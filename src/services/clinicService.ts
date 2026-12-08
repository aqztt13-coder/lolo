import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  DEFAULT_CLINIC_SETTINGS,
  DEFAULT_FAQS,
  DEFAULT_OFFERS,
  DEFAULT_SERVICES,
  DOCTORS,
} from '../data/clinicData';
import type {
  Appointment,
  AppointmentStatus,
  AuditEntityType,
  ClinicFaq,
  ClinicOffer,
  ClinicSettings,
  DentalService,
  Doctor,
  DoctorReview,
  MedicalRecord,
  NotificationItem,
  NotificationType,
  ReceptionRequest,
  ReceptionRequestType,
  SlotLock,
  UserProfile,
  UserRole,
  WaitlistEntry,
  WaitlistStatus,
} from '../types/clinic';
import {
  buildSlotLockId,
  computeRealTimeSlots,
  formatMinutesToArabicTime,
  getAtomicBlocks,
  type BookedInterval,
  type ComputedSlot,
} from '../utils/schedulingEngine';
import { APPOINTMENT_STATUS_META } from '../utils/doctorCalendarLogic';
import { generateBookingReference } from '../utils/bookingLogic';

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function timestampToISO(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function formatRelativeArabicTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'الآن';
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMin < 1) return 'الآن';
  if (diffMin < 60) return `منذ ${diffMin} دقيقة`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `منذ ${diffHours} ساعة`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'أمس';
  return `منذ ${diffDays} أيام`;
}

// ==================== Backend Scheduling API ====================

export async function fetchAvailableSlotsFromServer(params: {
  doctorId: string;
  dateISO: string;
  durationMinutes: number;
  config: ClinicSettings;
  doctorWorkingDays?: number[];
  existingBookings: BookedInterval[];
  lockedBlockMinutes: number[];
  excludeAppointmentId?: string;
}): Promise<{ closed: boolean; closedReason?: 'holiday' | 'day_off'; slots: ComputedSlot[] }> {
  try {
    const res = await fetch('/api/schedule/available-slots', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (res.ok) {
      const data = await res.json();
      return {
        closed: Boolean(data.closed),
        closedReason: data.closedReason,
        slots: Array.isArray(data.slots) ? data.slots : [],
      };
    }
  } catch {
    // Graceful offline / dev fallback to identical pure scheduling engine
  }
  return computeRealTimeSlots({
    ...params,
    now: new Date(),
  });
}

async function validateBookingOnServer(params: {
  doctorId: string;
  dateISO: string;
  startMinute: number;
  durationMinutes: number;
  config: ClinicSettings;
  doctorWorkingDays?: number[];
  existingBookings: BookedInterval[];
  lockedBlockMinutes: number[];
  excludeAppointmentId?: string;
}): Promise<{ valid: boolean; error?: string; lockKeys?: string[] }> {
  try {
    const res = await fetch('/api/schedule/validate-booking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (!res.ok) {
      return { valid: false, error: data.error || 'تعارض في الموعد المختار.' };
    }
    return { valid: true, lockKeys: data.lockKeys || [] };
  } catch {
    // If offline, Firestore transaction + local validation will still enforce safety
    return { valid: true, lockKeys: [] };
  }
}

async function releaseServerLocks(lockKeys?: string[]): Promise<void> {
  if (!lockKeys || lockKeys.length === 0) return;
  try {
    await fetch('/api/schedule/release-lock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lockKeys }),
    });
  } catch {
    // Auto-expires on server in 10s
  }
}

// ==================== One-Time Guarded Catalog Seed ====================

export async function seedClinicCatalogIfEmpty(): Promise<void> {
  try {
    const sentinelRef = doc(db, 'clinicSettings', 'main');
    const sentinelSnap = await getDoc(sentinelRef);
    if (sentinelSnap.exists()) return;

    const batch = writeBatch(db);

    batch.set(sentinelRef, {
      ...DEFAULT_CLINIC_SETTINGS,
      updatedAt: serverTimestamp(),
    });

    for (const doctor of DOCTORS) {
      batch.set(doc(db, 'doctors', doctor.id), {
        id: doctor.id,
        name: doctor.name,
        specialty: doctor.specialty,
        degree: doctor.degree,
        experienceYears: doctor.experienceYears,
        experienceLabel: doctor.experienceLabel,
        patientsLabel: doctor.patientsLabel,
        rating: doctor.rating,
        reviewCount: doctor.reviewCount,
        services: doctor.services,
        avatar: doctor.avatar,
        bio: doctor.bio,
        clinicRoom: doctor.clinicRoom,
        consultationFee: doctor.consultationFee,
        availableDaysLabel: doctor.availableDaysLabel,
        workingDays: doctor.workingDays ?? [0, 1, 2, 3, 4, 6],
        active: true,
        doctorUserUid: '',
        updatedAt: serverTimestamp(),
      });
    }

    for (const service of DEFAULT_SERVICES) {
      batch.set(doc(db, 'services', service.id), {
        id: service.id,
        name: service.name,
        durationMinutes: service.durationMinutes,
        priceDisplay: service.priceDisplay,
        priceValue: service.priceValue,
        description: service.description ?? '',
        active: service.active,
        updatedAt: serverTimestamp(),
      });
    }

    for (const offer of DEFAULT_OFFERS) {
      batch.set(doc(db, 'offers', offer.id), {
        id: offer.id,
        title: offer.title,
        description: offer.description,
        discountPercent: offer.discountPercent,
        promoCode: offer.promoCode,
        serviceName: offer.serviceName,
        validUntil: offer.validUntil,
        active: offer.active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const faq of DEFAULT_FAQS) {
      batch.set(doc(db, 'faqs', faq.id), {
        id: faq.id,
        question: faq.question,
        answer: faq.answer,
        category: faq.category ?? 'عام',
        order: faq.order,
        active: faq.active,
      });
    }

    await batch.commit();
  } catch (error) {
    console.warn('Catalog seed skipped or already initialized:', error);
  }
}

// ==================== Atomic Smart Booking, Reschedule & Cancel ====================

export async function bookAppointmentAtomically(params: {
  patientUid: string;
  patientName: string;
  patientPhone: string;
  patientFileNumber?: string;
  doctor: Doctor;
  service: DentalService;
  dateISO: string;
  dateLabel: string;
  startMinute: number;
  notes: string;
  promoCode?: string;
  settings: ClinicSettings;
  existingBookings: BookedInterval[];
  slotLocks: SlotLock[];
  waitlistEntryId?: string;
}): Promise<Appointment> {
  const durationMinutes = params.service.durationMinutes || 30;
  const endMinute = params.startMinute + durationMinutes;
  const lockedBlockMinutes = params.slotLocks
    .filter((l) => l.doctorId === params.doctor.id && l.dateISO === params.dateISO)
    .map((l) => l.blockMinute);

  // 1. Authoritative backend validation + in-flight mutex
  const validation = await validateBookingOnServer({
    doctorId: params.doctor.id,
    dateISO: params.dateISO,
    startMinute: params.startMinute,
    durationMinutes,
    config: params.settings,
    doctorWorkingDays: params.doctor.workingDays,
    existingBookings: params.existingBookings,
    lockedBlockMinutes,
  });

  if (!validation.valid) {
    throw new Error(validation.error || 'هذا الموعد غير متاح حالياً.');
  }

  const appointmentId = makeSafeId('appt');
  const referenceNumber = generateBookingReference();
  const timeSlot = formatMinutesToArabicTime(params.startMinute);
  const blocks = getAtomicBlocks(params.startMinute, durationMinutes);

  try {
    // 2. Atomic Firestore transaction acquiring all 15-min slot locks + creating appointment + audit trail
    await runTransaction(db, async (tx) => {
      const lockRefs = blocks.map((blockMin) =>
        doc(db, 'slotLocks', buildSlotLockId(params.doctor.id, params.dateISO, blockMin))
      );

      for (const lockRef of lockRefs) {
        const snap = await tx.get(lockRef);
        if (snap.exists()) {
          throw new Error(
            'عذراً، تم حجز هذا الوقت للتو من قبل مراجع آخر. يرجى اختيار وقت آخر متاح.'
          );
        }
      }

      const apptRef = doc(db, 'appointments', appointmentId);
      tx.set(apptRef, {
        id: appointmentId,
        referenceNumber,
        patientUid: params.patientUid,
        patientName: params.patientName,
        patientPhone: params.patientPhone || '',
        patientFileNumber: params.patientFileNumber || '',
        doctorId: params.doctor.id,
        doctorName: params.doctor.name,
        doctorSpecialty: params.doctor.specialty,
        doctorAvatar: params.doctor.avatar,
        serviceId: params.service.id,
        serviceName: params.service.name,
        durationMinutes,
        dateISO: params.dateISO,
        dateLabel: params.dateLabel,
        startMinute: params.startMinute,
        endMinute,
        timeSlot,
        notes: params.notes.trim(),
        promoCode: (params.promoCode || '').trim(),
        status: 'confirmed',
        visitNotes: '',
        treatmentPlan: '',
        reviewed: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      blocks.forEach((blockMin, idx) => {
        tx.set(lockRefs[idx], {
          doctorId: params.doctor.id,
          dateISO: params.dateISO,
          blockMinute: blockMin,
          appointmentId,
          patientUid: params.patientUid,
          createdAt: serverTimestamp(),
        });
      });

      const notifId = makeSafeId('notif');
      tx.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: params.patientUid,
        title: 'تم تأكيد حجز موعدك بنجاح',
        body: `موعدك مع ${params.doctor.name} لخدمة ${params.service.name} (${durationMinutes} دقيقة) يوم ${params.dateLabel} الساعة ${timeSlot}. رقم الحجز: ${referenceNumber}`,
        type: 'confirmation',
        appointmentId,
        read: false,
        createdAt: serverTimestamp(),
      });

      // Notify assigned doctor in real time if linked to a doctor account
      if (params.doctor.doctorUserUid && params.doctor.doctorUserUid !== params.patientUid) {
        const docNotifId = makeSafeId('notif');
        tx.set(doc(db, 'notifications', docNotifId), {
          id: docNotifId,
          userId: params.doctor.doctorUserUid,
          title: 'حجز جديد في جدولك',
          body: `قام المراجع ${params.patientName} بحجز موعد ${params.service.name} يوم ${params.dateLabel} الساعة ${timeSlot}.`,
          type: 'new_booking',
          appointmentId,
          read: false,
          createdAt: serverTimestamp(),
        });
      }

      // Append immutable audit trail entry
      const auditId = makeSafeId('audit');
      tx.set(doc(db, 'auditLogs', auditId), {
        id: auditId,
        entityType: 'appointment',
        entityId: appointmentId,
        doctorId: params.doctor.id,
        patientUid: params.patientUid,
        actorUid: params.patientUid,
        actorName: params.patientName,
        actorRole: 'patient',
        action: 'appointment_booked',
        previousValue: '',
        newValue: 'confirmed',
        details: `حجز ${params.service.name} يوم ${params.dateLabel} الساعة ${timeSlot}`,
        createdAt: serverTimestamp(),
      });

      if (params.waitlistEntryId) {
        tx.update(doc(db, 'waitlist', params.waitlistEntryId), {
          status: 'booked',
          updatedAt: serverTimestamp(),
        });
      }
    });

    return {
      id: appointmentId,
      referenceNumber,
      patientUid: params.patientUid,
      patientName: params.patientName,
      patientPhone: params.patientPhone,
      patientFileNumber: params.patientFileNumber,
      doctorId: params.doctor.id,
      doctorName: params.doctor.name,
      doctorSpecialty: params.doctor.specialty,
      doctorAvatar: params.doctor.avatar,
      serviceId: params.service.id,
      service: params.service.name,
      serviceName: params.service.name,
      durationMinutes,
      dateISO: params.dateISO,
      dateLabel: params.dateLabel,
      startMinute: params.startMinute,
      endMinute,
      timeSlot,
      notes: params.notes.trim(),
      promoCode: params.promoCode,
      status: 'confirmed',
      reviewed: false,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('عذراً')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `appointments/${appointmentId}`);
  } finally {
    await releaseServerLocks(validation.lockKeys);
  }
}

export async function rescheduleAppointmentAtomically(params: {
  appointment: Appointment;
  newService: DentalService;
  newDateISO: string;
  newDateLabel: string;
  newStartMinute: number;
  newNotes: string;
  settings: ClinicSettings;
  doctorWorkingDays?: number[];
  doctorUserUid?: string;
  actorUid?: string;
  actorName?: string;
  actorRole?: UserRole;
  existingBookings: BookedInterval[];
  slotLocks: SlotLock[];
}): Promise<Appointment> {
  const appt = params.appointment;
  const durationMinutes = params.newService.durationMinutes || appt.durationMinutes || 30;
  const endMinute = params.newStartMinute + durationMinutes;
  const newTimeSlot = formatMinutesToArabicTime(params.newStartMinute);

  const lockedBlockMinutes = params.slotLocks
    .filter(
      (l) =>
        l.doctorId === appt.doctorId &&
        l.dateISO === params.newDateISO &&
        l.appointmentId !== appt.id
    )
    .map((l) => l.blockMinute);

  const validation = await validateBookingOnServer({
    doctorId: appt.doctorId,
    dateISO: params.newDateISO,
    startMinute: params.newStartMinute,
    durationMinutes,
    config: params.settings,
    doctorWorkingDays: params.doctorWorkingDays,
    existingBookings: params.existingBookings,
    lockedBlockMinutes,
    excludeAppointmentId: appt.id,
  });

  if (!validation.valid) {
    throw new Error(validation.error || 'الوقت الجديد غير متاح لهذا الطبيب.');
  }

  const oldBlocks = getAtomicBlocks(appt.startMinute ?? 960, appt.durationMinutes ?? 30);
  const newBlocks = getAtomicBlocks(params.newStartMinute, durationMinutes);
  const oldLockIds = new Set(
    oldBlocks.map((b) => buildSlotLockId(appt.doctorId, appt.dateISO, b))
  );
  const newLockIds = new Set(
    newBlocks.map((b) => buildSlotLockId(appt.doctorId, params.newDateISO, b))
  );

  try {
    await runTransaction(db, async (tx) => {
      // Check newly required locks that aren't already owned by this appointment
      for (const blockMin of newBlocks) {
        const lockId = buildSlotLockId(appt.doctorId, params.newDateISO, blockMin);
        if (!oldLockIds.has(lockId)) {
          const snap = await tx.get(doc(db, 'slotLocks', lockId));
          if (snap.exists() && snap.data()?.appointmentId !== appt.id) {
            throw new Error('عذراً، هذا الوقت محجوز مسبقاً. اختر وقتاً آخر.');
          }
        }
      }

      // Release obsolete locks
      for (const oldId of oldLockIds) {
        if (!newLockIds.has(oldId)) {
          tx.delete(doc(db, 'slotLocks', oldId));
        }
      }

      // Update appointment
      tx.update(doc(db, 'appointments', appt.id), {
        dateISO: params.newDateISO,
        dateLabel: params.newDateLabel,
        startMinute: params.newStartMinute,
        endMinute,
        timeSlot: newTimeSlot,
        serviceId: params.newService.id,
        serviceName: params.newService.name,
        durationMinutes,
        notes: params.newNotes.trim(),
        status: 'confirmed',
        updatedAt: serverTimestamp(),
      });

      // Create newly acquired locks
      for (const blockMin of newBlocks) {
        const lockId = buildSlotLockId(appt.doctorId, params.newDateISO, blockMin);
        if (!oldLockIds.has(lockId)) {
          tx.set(doc(db, 'slotLocks', lockId), {
            doctorId: appt.doctorId,
            dateISO: params.newDateISO,
            blockMinute: blockMin,
            appointmentId: appt.id,
            patientUid: appt.patientUid || '',
            createdAt: serverTimestamp(),
          });
        }
      }

      if (appt.patientUid) {
        const notifId = makeSafeId('notif');
        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: appt.patientUid,
          title: 'تم تعديل موعدك بنجاح',
          body: `تم تحديث موعدك مع ${appt.doctorName} إلى ${params.newDateLabel} الساعة ${newTimeSlot}.`,
          type: 'reschedule',
          appointmentId: appt.id,
          read: false,
          createdAt: serverTimestamp(),
        });
      }

      const resolvedActorUid = params.actorUid || auth.currentUser?.uid || appt.patientUid || '';
      if (params.doctorUserUid && params.doctorUserUid !== resolvedActorUid) {
        const docNotifId = makeSafeId('notif');
        tx.set(doc(db, 'notifications', docNotifId), {
          id: docNotifId,
          userId: params.doctorUserUid,
          title: 'تغيير في موعد جدولك',
          body: `تم تعديل موعد المراجع ${appt.patientName || 'مراجع'} من ${appt.dateLabel} (${appt.timeSlot}) إلى ${params.newDateLabel} (${newTimeSlot}).`,
          type: 'reschedule',
          appointmentId: appt.id,
          read: false,
          createdAt: serverTimestamp(),
        });
      }

      if (resolvedActorUid) {
        const auditId = makeSafeId('audit');
        tx.set(doc(db, 'auditLogs', auditId), {
          id: auditId,
          entityType: 'appointment',
          entityId: appt.id,
          doctorId: appt.doctorId,
          patientUid: appt.patientUid || '',
          actorUid: resolvedActorUid,
          actorName: params.actorName || appt.patientName || 'مستخدم',
          actorRole: params.actorRole || 'patient',
          action: 'appointment_rescheduled',
          previousValue: `${appt.dateISO} ${appt.timeSlot}`,
          newValue: `${params.newDateISO} ${newTimeSlot}`,
          details: `تعديل موعد ${appt.patientName || 'مراجع'} إلى ${params.newDateLabel} الساعة ${newTimeSlot}`,
          createdAt: serverTimestamp(),
        });
      }
    });

    return {
      ...appt,
      dateISO: params.newDateISO,
      dateLabel: params.newDateLabel,
      startMinute: params.newStartMinute,
      endMinute,
      timeSlot: newTimeSlot,
      serviceId: params.newService.id,
      service: params.newService.name,
      serviceName: params.newService.name,
      durationMinutes,
      notes: params.newNotes.trim(),
      status: 'confirmed',
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('عذراً')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `appointments/${appt.id}`);
  } finally {
    await releaseServerLocks(validation.lockKeys);
  }
}

export async function cancelAppointmentAtomically(params: {
  appointment: Appointment;
  actorRole: UserRole;
  actorUid?: string;
  actorName?: string;
  doctorUserUid?: string;
  waitlistEntries?: WaitlistEntry[];
}): Promise<{ notifiedWaitlistPatient?: string }> {
  const { appointment, actorRole, waitlistEntries = [] } = params;
  const blocks = getAtomicBlocks(
    appointment.startMinute ?? 960,
    appointment.durationMinutes ?? 30
  );

  try {
    const batch = writeBatch(db);

    batch.update(doc(db, 'appointments', appointment.id), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });

    for (const blockMin of blocks) {
      const lockId = buildSlotLockId(appointment.doctorId, appointment.dateISO, blockMin);
      batch.delete(doc(db, 'slotLocks', lockId));
    }

    if (appointment.patientUid) {
      const notifId = makeSafeId('notif');
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: appointment.patientUid,
        title: 'تم إلغاء الموعد',
        body: `تم إلغاء موعدك مع ${appointment.doctorName} يوم ${appointment.dateLabel} الساعة ${appointment.timeSlot}.`,
        type: 'cancellation',
        appointmentId: appointment.id,
        read: false,
        createdAt: serverTimestamp(),
      });
    }

    const resolvedActorUid = params.actorUid || auth.currentUser?.uid || appointment.patientUid || '';
    if (params.doctorUserUid && params.doctorUserUid !== resolvedActorUid) {
      const docNotifId = makeSafeId('notif');
      batch.set(doc(db, 'notifications', docNotifId), {
        id: docNotifId,
        userId: params.doctorUserUid,
        title: 'تم إلغاء موعد من جدولك',
        body: `تم إلغاء موعد المراجع ${appointment.patientName || 'مراجع'} يوم ${appointment.dateLabel} الساعة ${appointment.timeSlot}.`,
        type: 'cancellation',
        appointmentId: appointment.id,
        read: false,
        createdAt: serverTimestamp(),
      });
    }

    if (resolvedActorUid) {
      const auditId = makeSafeId('audit');
      batch.set(doc(db, 'auditLogs', auditId), {
        id: auditId,
        entityType: 'appointment',
        entityId: appointment.id,
        doctorId: appointment.doctorId,
        patientUid: appointment.patientUid || '',
        actorUid: resolvedActorUid,
        actorName: params.actorName || appointment.patientName || 'مستخدم',
        actorRole,
        action: 'appointment_cancelled',
        previousValue: appointment.status,
        newValue: 'cancelled',
        details: `إلغاء موعد ${appointment.patientName || 'مراجع'} (${appointment.dateLabel} ${appointment.timeSlot})`,
        createdAt: serverTimestamp(),
      });
    }

    // If Admin or Doctor cancels, directly notify the first waiting patient for this doctor+date
    let notifiedWaitlistPatient: string | undefined;
    if (actorRole === 'admin' || actorRole === 'doctor') {
      const matchingWaiter = waitlistEntries.find(
        (w) =>
          w.status === 'waiting' &&
          w.doctorId === appointment.doctorId &&
          w.dateISO === appointment.dateISO
      );
      if (matchingWaiter) {
        batch.update(doc(db, 'waitlist', matchingWaiter.id), {
          status: 'notified',
          updatedAt: serverTimestamp(),
        });
        const wNotifId = makeSafeId('notif');
        batch.set(doc(db, 'notifications', wNotifId), {
          id: wNotifId,
          userId: matchingWaiter.patientUid,
          title: 'توفّر موعد متاح من قائمة الانتظار!',
          body: `تم إلغاء حجز مع ${appointment.doctorName} يوم ${appointment.dateLabel} الساعة ${appointment.timeSlot}. بادر بحجزه الآن قبل نفاده.`,
          type: 'waitlist',
          appointmentId: appointment.id,
          read: false,
          createdAt: serverTimestamp(),
        });
        notifiedWaitlistPatient = matchingWaiter.patientName;
      }
    }

    await batch.commit();
    return { notifiedWaitlistPatient };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `appointments/${appointment.id}`);
  }
}

export async function transitionDoctorAppointmentStatus(params: {
  appointment: Appointment;
  nextStatus: AppointmentStatus;
  visitNotes?: string;
  treatmentPlan?: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
}): Promise<void> {
  const { appointment, nextStatus, visitNotes, treatmentPlan, actorUid, actorName, actorRole } =
    params;

  // 1. Server-side cryptographic Bearer verification + clinical transition state machine validation
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('يرجى تسجيل الدخول بحساب طبيب موثق لإتمام العملية.');
  }

  const res = await fetch('/api/doctor/validate-status-transition', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      appointmentId: appointment.id,
      doctorId: appointment.doctorId,
      currentStatus: appointment.status,
      nextStatus,
      actorRole,
    }),
  });

  if (!res.ok) {
    const errPayload = await res.json().catch(() => ({}));
    throw new Error(errPayload.error || 'لا يمكن تنفيذ تغيير الحالة السريرية المطلوب.');
  }

  // 2. Atomic Firestore write: update status/notes + release locks on no_show + notify patient + append immutable audit log
  try {
    const batch = writeBatch(db);
    const prevStatus = appointment.status;
    const isStatusChanged = prevStatus !== nextStatus;

    batch.update(doc(db, 'appointments', appointment.id), {
      status: nextStatus,
      visitNotes: visitNotes ?? appointment.visitNotes ?? '',
      treatmentPlan: treatmentPlan ?? appointment.treatmentPlan ?? '',
      updatedAt: serverTimestamp(),
    });

    // Release 15-min slot locks if marked No-Show so the slot opens up cleanly
    if (nextStatus === 'no_show') {
      const blocks = getAtomicBlocks(
        appointment.startMinute ?? 960,
        appointment.durationMinutes ?? 30
      );
      for (const blockMin of blocks) {
        batch.delete(
          doc(db, 'slotLocks', buildSlotLockId(appointment.doctorId, appointment.dateISO, blockMin))
        );
      }
    }

    if (isStatusChanged && appointment.patientUid) {
      const statusLabel = APPOINTMENT_STATUS_META[nextStatus]?.labelAr || nextStatus;
      const notifId = makeSafeId('notif');
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: appointment.patientUid,
        title: `تحديث حالة موعدك: ${statusLabel}`,
        body: `قام ${appointment.doctorName} بتحديث حالة موعدك يوم ${appointment.dateLabel} الساعة ${appointment.timeSlot} إلى «${statusLabel}».`,
        type: nextStatus === 'confirmed' ? 'confirmation' : 'schedule_change',
        appointmentId: appointment.id,
        read: false,
        createdAt: serverTimestamp(),
      });
    }

    const auditId = makeSafeId('audit');
    batch.set(doc(db, 'auditLogs', auditId), {
      id: auditId,
      entityType: 'appointment' as AuditEntityType,
      entityId: appointment.id,
      doctorId: appointment.doctorId,
      patientUid: appointment.patientUid || '',
      actorUid,
      actorName,
      actorRole,
      action: isStatusChanged ? 'status_change' : 'clinical_notes_updated',
      previousValue: prevStatus,
      newValue: nextStatus,
      details: isStatusChanged
        ? `تغيير حالة موعد ${appointment.patientName || 'مراجع'} من «${APPOINTMENT_STATUS_META[prevStatus]?.labelAr || prevStatus}» إلى «${APPOINTMENT_STATUS_META[nextStatus]?.labelAr || nextStatus}»`
        : `تحديث الملاحظات السريرية وخطة العلاج لموعد ${appointment.patientName || 'مراجع'}`,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `appointments/${appointment.id}`);
  }
}

export async function updateAppointmentStatusAndNotes(params: {
  appointment: Appointment;
  status: AppointmentStatus;
  visitNotes?: string;
  treatmentPlan?: string;
  actorUid?: string;
  actorName?: string;
  actorRole?: UserRole;
  doctorUserUid?: string;
}): Promise<void> {
  const { appointment, status, visitNotes, treatmentPlan } = params;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'appointments', appointment.id), {
      status,
      visitNotes: visitNotes ?? appointment.visitNotes ?? '',
      treatmentPlan: treatmentPlan ?? appointment.treatmentPlan ?? '',
      updatedAt: serverTimestamp(),
    });

    if (status === 'no_show') {
      const blocks = getAtomicBlocks(
        appointment.startMinute ?? 960,
        appointment.durationMinutes ?? 30
      );
      for (const blockMin of blocks) {
        batch.delete(
          doc(db, 'slotLocks', buildSlotLockId(appointment.doctorId, appointment.dateISO, blockMin))
        );
      }
    }

    if (status === 'confirmed' && appointment.patientUid) {
      const notifId = makeSafeId('notif');
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: appointment.patientUid,
        title: 'تمت الموافقة وتأكيد موعدك',
        body: `اعتمدت العيادة موعدك مع ${appointment.doctorName} يوم ${appointment.dateLabel} الساعة ${appointment.timeSlot}.`,
        type: 'confirmation',
        appointmentId: appointment.id,
        read: false,
        createdAt: serverTimestamp(),
      });
    }

    const resolvedActorUid = params.actorUid || auth.currentUser?.uid;
    if (params.doctorUserUid && params.doctorUserUid !== resolvedActorUid) {
      const docNotifId = makeSafeId('notif');
      batch.set(doc(db, 'notifications', docNotifId), {
        id: docNotifId,
        userId: params.doctorUserUid,
        title: 'تحديث من الاستقبال على موعدك',
        body: `حدّثت الإدارة حالة موعد ${appointment.patientName || 'مراجع'} (${appointment.dateLabel} ${appointment.timeSlot}) إلى «${APPOINTMENT_STATUS_META[status]?.labelAr || status}».`,
        type: 'schedule_change',
        appointmentId: appointment.id,
        read: false,
        createdAt: serverTimestamp(),
      });
    }

    if (resolvedActorUid) {
      const auditId = makeSafeId('audit');
      batch.set(doc(db, 'auditLogs', auditId), {
        id: auditId,
        entityType: 'appointment',
        entityId: appointment.id,
        doctorId: appointment.doctorId,
        patientUid: appointment.patientUid || '',
        actorUid: resolvedActorUid,
        actorName: params.actorName || 'فريق الاستقبال',
        actorRole: params.actorRole || 'admin',
        action: 'status_change',
        previousValue: appointment.status,
        newValue: status,
        details: `تحديث حالة موعد ${appointment.patientName || 'مراجع'} إلى «${APPOINTMENT_STATUS_META[status]?.labelAr || status}»`,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `appointments/${appointment.id}`);
  }
}

// ==================== Doctor-to-Reception Requests ====================

export async function submitDoctorReceptionRequest(params: {
  appointment: Appointment;
  requestType: ReceptionRequestType;
  reason: string;
  proposedDateISO?: string;
  proposedTimeSlot?: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
}): Promise<string> {
  const id = makeSafeId('req');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'receptionRequests', id), {
      id,
      appointmentId: params.appointment.id,
      doctorId: params.appointment.doctorId,
      doctorName: params.appointment.doctorName,
      patientUid: params.appointment.patientUid || 'unknown',
      patientName: params.appointment.patientName || 'مراجع',
      requestType: params.requestType,
      reason: params.reason.trim(),
      proposedDateISO: params.proposedDateISO || '',
      proposedTimeSlot: params.proposedTimeSlot || '',
      status: 'pending',
      adminResponse: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const auditId = makeSafeId('audit');
    batch.set(doc(db, 'auditLogs', auditId), {
      id: auditId,
      entityType: 'reception_request',
      entityId: id,
      doctorId: params.appointment.doctorId,
      patientUid: params.appointment.patientUid || '',
      actorUid: params.actorUid,
      actorName: params.actorName,
      actorRole: params.actorRole,
      action:
        params.requestType === 'cancel'
          ? 'reception_cancel_requested'
          : 'reception_reschedule_requested',
      previousValue: params.appointment.status,
      newValue: 'pending',
      details: `${params.requestType === 'cancel' ? 'طلب إلغاء' : 'طلب إعادة جدولة'} لموعد ${params.appointment.patientName || 'مراجع'} — السبب: ${params.reason.trim().slice(0, 180)}`,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `receptionRequests/${id}`);
  }
}

export async function resolveReceptionRequestAdmin(params: {
  request: ReceptionRequest;
  decision: 'approved' | 'rejected';
  adminResponse: string;
  actorUid: string;
  actorName: string;
  doctorUserUid?: string;
  linkedAppointment?: Appointment;
  waitlistEntries?: WaitlistEntry[];
}): Promise<void> {
  const { request, decision, adminResponse, actorUid, actorName, doctorUserUid, linkedAppointment } =
    params;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'receptionRequests', request.id), {
      status: decision,
      adminResponse: adminResponse.trim(),
      updatedAt: serverTimestamp(),
    });

    if (doctorUserUid) {
      const notifId = makeSafeId('notif');
      const reqTypeLabel = request.requestType === 'cancel' ? 'إلغاء الموعد' : 'إعادة الجدولة';
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: doctorUserUid,
        title:
          decision === 'approved'
            ? `تمت الموافقة على طلب ${reqTypeLabel}`
            : `تم رفض طلب ${reqTypeLabel}`,
        body: `بخصوص موعد المراجع ${request.patientName}: ${
          adminResponse.trim() ||
          (decision === 'approved'
            ? 'تمت الموافقة والتنسيق من قبل فريق الاستقبال.'
            : 'يرجى الإبقاء على الموعد الحالي أو التواصل مع الاستقبال.')
        }`,
        type: 'reception_request',
        appointmentId: request.appointmentId,
        read: false,
        createdAt: serverTimestamp(),
      });
    }

    const auditId = makeSafeId('audit');
    batch.set(doc(db, 'auditLogs', auditId), {
      id: auditId,
      entityType: 'reception_request',
      entityId: request.id,
      doctorId: request.doctorId,
      patientUid: request.patientUid || '',
      actorUid,
      actorName,
      actorRole: 'admin',
      action:
        decision === 'approved' ? 'reception_request_approved' : 'reception_request_rejected',
      previousValue: request.status,
      newValue: decision,
      details: `${decision === 'approved' ? 'موافقة' : 'رفض'} الاستقبال لطلب ${request.doctorName} بخصوص ${request.patientName}${adminResponse.trim() ? ` — ${adminResponse.trim()}` : ''}`,
      createdAt: serverTimestamp(),
    });

    await batch.commit();

    // If Admin approved a cancellation request, atomically cancel the linked appointment & notify waitlist
    if (
      decision === 'approved' &&
      request.requestType === 'cancel' &&
      linkedAppointment &&
      linkedAppointment.status !== 'cancelled' &&
      linkedAppointment.status !== 'completed'
    ) {
      await cancelAppointmentAtomically({
        appointment: linkedAppointment,
        actorRole: 'admin',
        actorUid,
        actorName,
        doctorUserUid,
        waitlistEntries: params.waitlistEntries,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `receptionRequests/${request.id}`);
  }
}

// ==================== Waitlist ====================

export async function joinWaitlist(params: {
  patientUid: string;
  patientName: string;
  patientPhone?: string;
  doctorId: string;
  doctorName: string;
  serviceName: string;
  dateISO: string;
  dateLabel: string;
}): Promise<string> {
  const id = makeSafeId('wl');
  try {
    await setDoc(doc(db, 'waitlist', id), {
      id,
      patientUid: params.patientUid,
      patientName: params.patientName,
      patientPhone: params.patientPhone || '',
      doctorId: params.doctorId,
      doctorName: params.doctorName,
      serviceName: params.serviceName,
      dateISO: params.dateISO,
      dateLabel: params.dateLabel,
      status: 'waiting',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `waitlist/${id}`);
  }
}

export async function updateWaitlistStatus(
  waitlistId: string,
  status: WaitlistStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'waitlist', waitlistId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `waitlist/${waitlistId}`);
  }
}

// ==================== Verified Doctor Reviews ====================

export async function submitDoctorReview(params: {
  appointmentId: string;
  doctorId: string;
  patientUid: string;
  patientName: string;
  rating: number;
  comment: string;
}): Promise<void> {
  const reviewId = makeSafeId('rev');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'reviews', reviewId), {
      id: reviewId,
      appointmentId: params.appointmentId,
      doctorId: params.doctorId,
      patientUid: params.patientUid,
      patientName: params.patientName,
      rating: params.rating,
      comment: params.comment.trim(),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'appointments', params.appointmentId), {
      reviewed: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reviews/${reviewId}`);
  }
}

// ==================== Notifications ====================

export async function createNotificationRecord(params: {
  id?: string;
  userId: string;
  title: string;
  body: string;
  type: Exclude<NotificationType, 'reminder'>;
  appointmentId?: string;
}): Promise<void> {
  const id = params.id ? params.id.replace(/[^a-zA-Z0-9_-]/g, '_') : makeSafeId('notif');
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      userId: params.userId,
      title: params.title,
      body: params.body,
      type: params.type,
      appointmentId: params.appointmentId || '',
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notifications/${id}`);
  }
}

export async function markNotificationRead(notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notifId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notifId}`);
  }
}

export async function markAllNotificationsRead(notifications: NotificationItem[]): Promise<void> {
  const unread = notifications.filter((n) => !n.read);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    unread.slice(0, 50).forEach((n) => {
      batch.update(doc(db, 'notifications', n.id), { read: true });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

// ==================== Live Reception Chat ====================

export async function sendChatMessage(params: {
  threadId: string; // patientUid
  patientName: string;
  senderUid: string;
  senderRole: 'patient' | 'admin' | 'clinic';
  text: string;
}): Promise<void> {
  const msgId = makeSafeId('msg');
  const trimmed = params.text.trim();
  if (!trimmed) return;

  try {
    const threadRef = doc(db, 'chatThreads', params.threadId);
    const threadSnap = await getDoc(threadRef);
    const prev = threadSnap.exists() ? threadSnap.data() : null;

    await setDoc(threadRef, {
      patientUid: params.threadId,
      patientName: params.patientName || prev?.patientName || 'مراجع',
      lastMessage: trimmed.slice(0, 590),
      unreadByAdmin:
        params.senderRole === 'patient' ? Number(prev?.unreadByAdmin || 0) + 1 : 0,
      unreadByPatient:
        params.senderRole !== 'patient' ? Number(prev?.unreadByPatient || 0) + 1 : 0,
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'chatThreads', params.threadId, 'messages', msgId), {
      id: msgId,
      senderRole: params.senderRole,
      senderUid: params.senderUid,
      text: trimmed.slice(0, 990),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `chatThreads/${params.threadId}/messages/${msgId}`
    );
  }
}

export async function markChatThreadRead(
  threadId: string,
  readerRole: 'patient' | 'admin'
): Promise<void> {
  try {
    const threadRef = doc(db, 'chatThreads', threadId);
    const snap = await getDoc(threadRef);
    if (!snap.exists()) return;
    await updateDoc(threadRef, {
      ...(readerRole === 'admin' ? { unreadByAdmin: 0 } : { unreadByPatient: 0 }),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `chatThreads/${threadId}`);
  }
}

// ==================== Medical Records (Doctor / Admin) ====================

export async function saveMedicalRecord(params: {
  id?: string;
  patientUid: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  appointmentId?: string;
  diagnosis: string;
  treatment: string;
  prescription?: string;
  notes?: string;
  actorUid?: string;
  actorName?: string;
  actorRole?: UserRole;
}): Promise<void> {
  const id = params.id || makeSafeId('med');
  try {
    const batch = writeBatch(db);
    const ref = doc(db, 'medicalRecords', id);
    if (params.id) {
      batch.update(ref, {
        diagnosis: params.diagnosis.trim(),
        treatment: params.treatment.trim(),
        prescription: (params.prescription || '').trim(),
        notes: (params.notes || '').trim(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(ref, {
        id,
        patientUid: params.patientUid,
        patientName: params.patientName,
        doctorId: params.doctorId,
        doctorName: params.doctorName,
        appointmentId: params.appointmentId || '',
        diagnosis: params.diagnosis.trim(),
        treatment: params.treatment.trim(),
        prescription: (params.prescription || '').trim(),
        notes: (params.notes || '').trim(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const resolvedActorUid = params.actorUid || auth.currentUser?.uid;
    if (resolvedActorUid) {
      const auditId = makeSafeId('audit');
      batch.set(doc(db, 'auditLogs', auditId), {
        id: auditId,
        entityType: 'medical_record',
        entityId: id,
        doctorId: params.doctorId,
        patientUid: params.patientUid,
        actorUid: resolvedActorUid,
        actorName: params.actorName || params.doctorName,
        actorRole: params.actorRole || 'doctor',
        action: params.id ? 'medical_record_updated' : 'medical_record_created',
        previousValue: '',
        newValue: params.diagnosis.trim().slice(0, 110),
        details: `${params.id ? 'تحديث' : 'إضافة'} سجل طبي للمراجع ${params.patientName}: ${params.diagnosis.trim().slice(0, 140)}`,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `medicalRecords/${id}`);
  }
}

// ==================== User Preferences & Profile ====================

export async function updateUserProfileFields(
  uid: string,
  fields: Partial<
    Pick<
      UserProfile,
      'displayName' | 'phone' | 'favoriteDoctorIds' | 'language' | 'pushEnabled'
    >
  >
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...fields,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

// ==================== Admin CRUD (Doctors, Services, Offers, FAQs, Settings, Roles) ====================

export async function saveDoctorAdmin(doctor: Doctor): Promise<void> {
  const id = doctor.id || makeSafeId('dr');
  try {
    await setDoc(doc(db, 'doctors', id), {
      id,
      name: doctor.name.trim(),
      specialty: doctor.specialty.trim(),
      degree: doctor.degree.trim(),
      experienceYears: Number(doctor.experienceYears) || 1,
      experienceLabel: doctor.experienceLabel || `${doctor.experienceYears} سنوات`,
      patientsLabel: doctor.patientsLabel || '+500',
      rating: Number(doctor.rating) || 4.8,
      reviewCount: Number(doctor.reviewCount) || 0,
      services: doctor.services.length > 0 ? doctor.services : ['الحشوات التجميلية'],
      avatar: doctor.avatar || DOCTORS[0].avatar,
      bio: doctor.bio || '',
      clinicRoom: doctor.clinicRoom || 'عيادة 1',
      consultationFee: doctor.consultationFee || '25,000 د.ع',
      availableDaysLabel: doctor.availableDaysLabel || 'السبت إلى الخميس',
      workingDays: doctor.workingDays ?? [0, 1, 2, 3, 4, 6],
      active: doctor.active ?? true,
      doctorUserUid: doctor.doctorUserUid || '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `doctors/${id}`);
  }
}

export async function deleteDoctorAdmin(doctorId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'doctors', doctorId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `doctors/${doctorId}`);
  }
}

export async function saveServiceAdmin(service: DentalService): Promise<void> {
  const id = service.id || makeSafeId('srv');
  try {
    await setDoc(doc(db, 'services', id), {
      id,
      name: service.name.trim(),
      durationMinutes: Math.max(15, Math.min(180, Number(service.durationMinutes) || 30)),
      priceDisplay: service.priceDisplay.trim(),
      priceValue: Math.max(0, Number(service.priceValue) || 0),
      description: service.description || '',
      active: service.active ?? true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `services/${id}`);
  }
}

export async function deleteServiceAdmin(serviceId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'services', serviceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `services/${serviceId}`);
  }
}

export async function saveOfferAdmin(offer: ClinicOffer, isNew: boolean): Promise<void> {
  const id = offer.id || makeSafeId('offer');
  try {
    const ref = doc(db, 'offers', id);
    if (isNew) {
      await setDoc(ref, {
        id,
        title: offer.title.trim(),
        description: offer.description.trim(),
        discountPercent: Math.max(1, Math.min(95, Number(offer.discountPercent) || 10)),
        promoCode: offer.promoCode.trim().toUpperCase(),
        serviceName: offer.serviceName,
        validUntil: offer.validUntil || '2026-12-31',
        active: offer.active ?? true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: offer.title.trim(),
        description: offer.description.trim(),
        discountPercent: Math.max(1, Math.min(95, Number(offer.discountPercent) || 10)),
        promoCode: offer.promoCode.trim().toUpperCase(),
        serviceName: offer.serviceName,
        validUntil: offer.validUntil || '2026-12-31',
        active: offer.active ?? true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `offers/${id}`);
  }
}

export async function deleteOfferAdmin(offerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'offers', offerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `offers/${offerId}`);
  }
}

export async function saveFaqAdmin(faq: ClinicFaq): Promise<void> {
  const id = faq.id || makeSafeId('faq');
  try {
    await setDoc(doc(db, 'faqs', id), {
      id,
      question: faq.question.trim(),
      answer: faq.answer.trim(),
      category: faq.category || 'عام',
      order: Number(faq.order) || 1,
      active: faq.active ?? true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `faqs/${id}`);
  }
}

export async function saveClinicSettingsAdmin(settings: ClinicSettings): Promise<void> {
  try {
    await setDoc(doc(db, 'clinicSettings', 'main'), {
      clinicName: settings.clinicName.trim(),
      address: settings.address.trim(),
      phone: settings.phone.trim(),
      workStartMinutes: Number(settings.workStartMinutes),
      workEndMinutes: Number(settings.workEndMinutes),
      slotIntervalMinutes: Number(settings.slotIntervalMinutes),
      workingDays: settings.workingDays,
      holidays: settings.holidays,
      lat: Number(settings.lat),
      lng: Number(settings.lng),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'clinicSettings/main');
  }
}

export async function updateUserRoleAdmin(params: {
  uid: string;
  email: string;
  role: UserRole;
  linkedDoctorId: string;
  previousDoctorId?: string;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', params.uid), {
      role: params.role,
      linkedDoctorId: params.role === 'doctor' ? params.linkedDoctorId : '',
      updatedAt: serverTimestamp(),
    });
    if (params.role === 'admin') {
      batch.set(doc(db, 'admins', params.uid), {
        uid: params.uid,
        email: params.email,
        grantedAt: serverTimestamp(),
      });
    } else {
      batch.delete(doc(db, 'admins', params.uid));
    }

    // Keep /doctors/{doctorId}.doctorUserUid synchronized for live doctor notifications
    if (
      params.previousDoctorId &&
      params.previousDoctorId !== params.linkedDoctorId
    ) {
      const prevDocRef = doc(db, 'doctors', params.previousDoctorId);
      const prevSnap = await getDoc(prevDocRef);
      if (prevSnap.exists() && prevSnap.data()?.doctorUserUid === params.uid) {
        batch.update(prevDocRef, {
          doctorUserUid: '',
          updatedAt: serverTimestamp(),
        });
      }
    }

    if (params.role === 'doctor' && params.linkedDoctorId) {
      const targetDocRef = doc(db, 'doctors', params.linkedDoctorId);
      const targetSnap = await getDoc(targetDocRef);
      if (targetSnap.exists()) {
        batch.update(targetDocRef, {
          doctorUserUid: params.uid,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${params.uid}`);
  }
}

export async function exportClinicBackupJson(snapshotData: {
  settings: ClinicSettings;
  doctors: Doctor[];
  services: DentalService[];
  offers: ClinicOffer[];
  faqs: ClinicFaq[];
  appointments: Appointment[];
  waitlist: WaitlistEntry[];
  reviews: DoctorReview[];
  patients: UserProfile[];
  medicalRecords: MedicalRecord[];
}): Promise<void> {
  const payload = {
    exportedAt: new Date().toISOString(),
    clinic: snapshotData.settings.clinicName,
    version: '2.0',
    ...snapshotData,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pearl-smile-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function fetchPatientAppointmentsForDoctor(
  doctorId: string,
  patientUid: string
): Promise<Appointment[]> {
  try {
    const q = query(
      collection(db, 'appointments'),
      where('doctorId', '==', doctorId),
      where('patientUid', '==', patientUid),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ...data,
        id: d.id,
        service: data.serviceName || data.service || '',
        createdAt: timestampToISO(data.createdAt),
      } as Appointment;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'appointments');
  }
}
