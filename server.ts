import crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  buildSlotLockId,
  computeRealTimeSlots,
  validateSlotAvailability,
  type BookedInterval,
  type ScheduleConfig,
} from './src/utils/schedulingEngine';
import {
  validateDoctorStatusTransition,
  type ClinicalAppointmentStatus,
} from './src/utils/doctorCalendarLogic';

const PORT = 3000;
const FIREBASE_PROJECT_ID = 'chrome-avenue-c6tvw';
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  if (cachedCerts && cachedCerts.expiresAt > Date.now()) {
    return cachedCerts.certs;
  }
  const response = await fetch(GOOGLE_CERTS_URL);
  if (!response.ok) {
    throw new Error('Failed to fetch Google public certificates');
  }
  const certs = (await response.json()) as Record<string, string>;
  const cacheControl = response.headers.get('cache-control') || '';
  const match = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeMs = match ? Number(match[1]) * 1000 : 3600 * 1000;
  cachedCerts = { certs, expiresAt: Date.now() + Math.max(60_000, maxAgeMs) };
  return certs;
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseBearerToken(
  authHeader: string | undefined
): Promise<VerifiedFirebaseUser | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const certs = await getGooglePublicCerts();
    const certPem = certs[header.kid];
    if (!certPem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const signature = Buffer.from(sigB64, 'base64url');
    if (!verifier.verify(certPem, signature)) return null;

    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    if (!payload.sub || typeof payload.sub !== 'string') return null;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (payload.email_verified !== true) return null;

    return {
      uid: payload.sub,
      email: payload.email || '',
      emailVerified: true,
    };
  } catch {
    return null;
  }
}

// In-memory short-lived atomic reservation guard to prevent simultaneous race conditions
// alongside Firestore transaction locks.
const inflightSlotLocks = new Map<string, { expiresAt: number; appointmentId: string }>();

function purgeExpiredLocks(): void {
  const now = Date.now();
  for (const [key, entry] of inflightSlotLocks.entries()) {
    if (entry.expiresAt <= now) {
      inflightSlotLocks.delete(key);
    }
  }
}

function isValidId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length >= 1 &&
    value.length <= 128 &&
    /^[a-zA-Z0-9_-]+$/.test(value)
  );
}

function isValidDateISO(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function parseScheduleConfig(raw: unknown): ScheduleConfig {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<ScheduleConfig>;
  return {
    workStartMinutes:
      typeof obj.workStartMinutes === 'number' && obj.workStartMinutes >= 360
        ? obj.workStartMinutes
        : 16 * 60,
    workEndMinutes:
      typeof obj.workEndMinutes === 'number' && obj.workEndMinutes <= 1410
        ? obj.workEndMinutes
        : 21 * 60,
    slotIntervalMinutes:
      typeof obj.slotIntervalMinutes === 'number' &&
      [15, 30, 45, 60].includes(obj.slotIntervalMinutes)
        ? obj.slotIntervalMinutes
        : 30,
    workingDays: Array.isArray(obj.workingDays)
      ? obj.workingDays.filter((d): d is number => typeof d === 'number' && d >= 0 && d <= 6)
      : [0, 1, 2, 3, 4, 6],
    holidays: Array.isArray(obj.holidays)
      ? obj.holidays.filter((h): h is string => isValidDateISO(h)).slice(0, 60)
      : [],
  };
}

function parseBookedIntervals(raw: unknown): BookedInterval[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 200)
    .filter((item): item is BookedInterval => {
      if (!item || typeof item !== 'object') return false;
      const b = item as Partial<BookedInterval>;
      return (
        isValidId(b.doctorId) &&
        isValidDateISO(b.dateISO) &&
        typeof b.startMinute === 'number' &&
        typeof b.endMinute === 'number' &&
        (b.status === 'pending' ||
          b.status === 'confirmed' ||
          b.status === 'checked_in' ||
          b.status === 'in_progress' ||
          b.status === 'completed' ||
          b.status === 'cancelled' ||
          b.status === 'no_show')
      );
    });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'pearl-smile-scheduler', timestamp: new Date().toISOString() });
  });

  // Authoritative server-side real-time slot computation
  app.post('/api/schedule/available-slots', (req, res) => {
    purgeExpiredLocks();
    const {
      doctorId,
      dateISO,
      durationMinutes,
      config,
      doctorWorkingDays,
      existingBookings,
      lockedBlockMinutes,
      excludeAppointmentId,
    } = req.body ?? {};

    if (!isValidId(doctorId) || !isValidDateISO(dateISO)) {
      res.status(400).json({ error: 'بيانات الطبيب أو التاريخ غير صالحة.' });
      return;
    }

    const duration = Number(durationMinutes);
    if (!Number.isFinite(duration) || duration < 15 || duration > 180) {
      res.status(400).json({ error: 'مدة الخدمة غير صالحة.' });
      return;
    }

    const parsedConfig = parseScheduleConfig(config);
    const parsedBookings = parseBookedIntervals(existingBookings);
    const safeDoctorDays = Array.isArray(doctorWorkingDays)
      ? doctorWorkingDays.filter((d: unknown): d is number => typeof d === 'number' && d >= 0 && d <= 6)
      : undefined;

    const mergedLocked = new Set<number>(
      Array.isArray(lockedBlockMinutes)
        ? lockedBlockMinutes.filter((n: unknown): n is number => typeof n === 'number')
        : []
    );

    // Include any active in-flight server reservation blocks
    for (const [lockId, entry] of inflightSlotLocks.entries()) {
      if (
        lockId.startsWith(`${doctorId}_${dateISO}_`) &&
        entry.appointmentId !== excludeAppointmentId
      ) {
        const blockMin = Number(lockId.split('_').pop());
        if (Number.isFinite(blockMin)) {
          mergedLocked.add(blockMin);
        }
      }
    }

    const computed = computeRealTimeSlots({
      doctorId,
      dateISO,
      durationMinutes: duration,
      config: parsedConfig,
      doctorWorkingDays: safeDoctorDays,
      existingBookings: parsedBookings,
      lockedBlockMinutes: Array.from(mergedLocked),
      excludeAppointmentId: isValidId(excludeAppointmentId)
        ? excludeAppointmentId
        : undefined,
      now: new Date(),
    });

    res.json(computed);
  });

  // Authoritative server-side atomic conflict validation before Firestore commit
  app.post('/api/schedule/validate-booking', (req, res) => {
    purgeExpiredLocks();
    const {
      appointmentId,
      doctorId,
      dateISO,
      startMinute,
      durationMinutes,
      config,
      doctorWorkingDays,
      existingBookings,
      lockedBlockMinutes,
      excludeAppointmentId,
    } = req.body ?? {};

    if (
      !isValidId(doctorId) ||
      !isValidDateISO(dateISO) ||
      typeof startMinute !== 'number' ||
      !Number.isFinite(startMinute)
    ) {
      res.status(400).json({ valid: false, error: 'بيانات الحجز غير مكتملة أو غير صالحة.' });
      return;
    }

    const duration = Number(durationMinutes);
    const parsedConfig = parseScheduleConfig(config);
    const parsedBookings = parseBookedIntervals(existingBookings);
    const safeDoctorDays = Array.isArray(doctorWorkingDays)
      ? doctorWorkingDays.filter((d: unknown): d is number => typeof d === 'number' && d >= 0 && d <= 6)
      : undefined;

    const mergedLocked = new Set<number>(
      Array.isArray(lockedBlockMinutes)
        ? lockedBlockMinutes.filter((n: unknown): n is number => typeof n === 'number')
        : []
    );

    const safeApptId = isValidId(appointmentId) ? appointmentId : `temp-${Date.now()}`;

    for (const [lockId, entry] of inflightSlotLocks.entries()) {
      if (
        lockId.startsWith(`${doctorId}_${dateISO}_`) &&
        entry.appointmentId !== excludeAppointmentId &&
        entry.appointmentId !== safeApptId
      ) {
        const blockMin = Number(lockId.split('_').pop());
        if (Number.isFinite(blockMin)) {
          mergedLocked.add(blockMin);
        }
      }
    }

    const validation = validateSlotAvailability({
      doctorId,
      dateISO,
      startMinute,
      durationMinutes: duration,
      config: parsedConfig,
      doctorWorkingDays: safeDoctorDays,
      existingBookings: parsedBookings,
      lockedBlockMinutes: Array.from(mergedLocked),
      excludeAppointmentId: isValidId(excludeAppointmentId)
        ? excludeAppointmentId
        : undefined,
    });

    if (!validation.valid) {
      res.status(409).json(validation);
      return;
    }

    // Atomically acquire short 10-second in-flight reservation lock while Firestore transaction completes
    const expiresAt = Date.now() + 10_000;
    const lockKeys: string[] = [];
    for (const block of validation.requiredBlocks) {
      const lockId = buildSlotLockId(doctorId, dateISO, block);
      inflightSlotLocks.set(lockId, { expiresAt, appointmentId: safeApptId });
      lockKeys.push(lockId);
    }

    res.json({
      valid: true,
      endMinute: validation.endMinute,
      requiredBlocks: validation.requiredBlocks,
      lockKeys,
      serverVerifiedAt: new Date().toISOString(),
    });
  });

  // Release temporary in-flight lock if client transaction aborted or slot cancelled
  app.post('/api/schedule/release-lock', (req, res) => {
    const { appointmentId, lockKeys } = req.body ?? {};
    if (Array.isArray(lockKeys)) {
      for (const key of lockKeys) {
        if (typeof key === 'string') {
          inflightSlotLocks.delete(key);
        }
      }
    }
    if (isValidId(appointmentId)) {
      for (const [key, val] of inflightSlotLocks.entries()) {
        if (val.appointmentId === appointmentId) {
          inflightSlotLocks.delete(key);
        }
      }
    }
    res.json({ released: true });
  });

  // Authoritative server-side Doctor Clinical Status Transition validator
  // Verifies cryptographic Firebase ID token + enforces clinical state machine rules
  app.post('/api/doctor/validate-status-transition', async (req, res) => {
    const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
    if (!verifiedUser) {
      res.status(401).json({
        valid: false,
        error: 'يلزم تسجيل الدخول بحساب طبيب موثق لإجراء هذا التحديث.',
      });
      return;
    }

    const { appointmentId, doctorId, currentStatus, nextStatus, actorRole } = req.body ?? {};
    const validStatuses: ClinicalAppointmentStatus[] = [
      'pending',
      'confirmed',
      'checked_in',
      'in_progress',
      'completed',
      'cancelled',
      'no_show',
    ];

    if (
      !isValidId(appointmentId) ||
      !isValidId(doctorId) ||
      !validStatuses.includes(currentStatus) ||
      !validStatuses.includes(nextStatus)
    ) {
      res.status(400).json({
        valid: false,
        error: 'بيانات تحديث حالة الموعد غير مكتملة أو غير صالحة.',
      });
      return;
    }

    if (actorRole !== 'doctor' && actorRole !== 'admin') {
      res.status(403).json({
        valid: false,
        error: 'غير مصرح لك بتعديل الحالة السريرية للمواعيد.',
      });
      return;
    }

    if (actorRole === 'doctor') {
      const check = validateDoctorStatusTransition(currentStatus, nextStatus, 'doctor');
      if (!check.valid) {
        res.status(422).json({
          valid: false,
          error: check.error || 'انتقال الحالة غير مسموح به.',
        });
        return;
      }
    }

    res.json({
      valid: true,
      verifiedActorUid: verifiedUser.uid,
      appointmentId,
      doctorId,
      fromStatus: currentStatus,
      toStatus: nextStatus,
      serverVerifiedAt: new Date().toISOString(),
    });
  });

  const httpServer = http.createServer(app);

  // Mount Vite middleware in development or static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        ...(process.env.DISABLE_HMR === 'true' ? { hmr: false } : {}),
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Pearl Smile Dental Clinic server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
