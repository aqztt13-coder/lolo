export const ATOMIC_BLOCK_MINUTES = 15;

export interface ScheduleConfig {
  workStartMinutes: number; // e.g., 16 * 60 = 960 (04:00 PM)
  workEndMinutes: number;   // e.g., 21 * 60 = 1260 (09:00 PM)
  slotIntervalMinutes: number; // e.g., 30
  workingDays: number[];    // 0=Sun..6=Sat
  holidays: string[];       // YYYY-MM-DD
}

export interface BookedInterval {
  appointmentId?: string;
  doctorId: string;
  dateISO: string;
  startMinute: number;
  endMinute: number;
  status:
    | 'pending'
    | 'confirmed'
    | 'checked_in'
    | 'in_progress'
    | 'completed'
    | 'cancelled'
    | 'no_show';
}

export interface ComputedSlot {
  startMinute: number;
  endMinute: number;
  label: string;
  endLabel: string;
  available: boolean;
  reason?: 'booked' | 'holiday' | 'day_off' | 'past' | 'exceeds_hours';
}

export interface ReminderDue {
  appointmentId: string;
  type: 'reminder_24h' | 'reminder_2h';
  notifId: string;
  title: string;
  body: string;
}

export function formatMinutesToArabicTime(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const rawHours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  const period = rawHours >= 12 ? 'م' : 'ص';
  const displayHour = rawHours % 12 || 12;
  return `${String(displayHour).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`;
}

export function getAtomicBlocks(startMinute: number, durationMinutes: number): number[] {
  const blockCount = Math.max(1, Math.ceil(durationMinutes / ATOMIC_BLOCK_MINUTES));
  const blocks: number[] = [];
  for (let i = 0; i < blockCount; i += 1) {
    blocks.push(startMinute + i * ATOMIC_BLOCK_MINUTES);
  }
  return blocks;
}

export function buildSlotLockId(doctorId: string, dateISO: string, blockMinute: number): string {
  return `${doctorId}_${dateISO}_${blockMinute}`;
}

export function intervalsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function getDayOfWeekFromISO(dateISO: string): number {
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

export function isClinicHolidayOrClosed(
  dateISO: string,
  config: ScheduleConfig,
  doctorWorkingDays?: number[]
): { closed: boolean; reason?: 'holiday' | 'day_off' } {
  if (config.holidays.includes(dateISO)) {
    return { closed: true, reason: 'holiday' };
  }
  const dayOfWeek = getDayOfWeekFromISO(dateISO);
  if (!config.workingDays.includes(dayOfWeek)) {
    return { closed: true, reason: 'day_off' };
  }
  if (doctorWorkingDays && doctorWorkingDays.length > 0 && !doctorWorkingDays.includes(dayOfWeek)) {
    return { closed: true, reason: 'day_off' };
  }
  return { closed: false };
}

/**
 * Computes real-time available slots for a doctor, date, and service duration
 * checking working hours, holidays, locked blocks, and overlapping bookings.
 */
export function computeRealTimeSlots(params: {
  doctorId: string;
  dateISO: string;
  durationMinutes: number;
  config: ScheduleConfig;
  doctorWorkingDays?: number[];
  existingBookings: BookedInterval[];
  lockedBlockMinutes?: number[];
  excludeAppointmentId?: string;
  now?: Date;
}): { closed: boolean; closedReason?: 'holiday' | 'day_off'; slots: ComputedSlot[] } {
  const {
    doctorId,
    dateISO,
    durationMinutes,
    config,
    doctorWorkingDays,
    existingBookings,
    lockedBlockMinutes = [],
    excludeAppointmentId,
    now,
  } = params;

  const closedCheck = isClinicHolidayOrClosed(dateISO, config, doctorWorkingDays);
  if (closedCheck.closed) {
    return { closed: true, closedReason: closedCheck.reason, slots: [] };
  }

  const lockedSet = new Set(lockedBlockMinutes);
  const activeBookings = existingBookings.filter(
    (b) =>
      b.doctorId === doctorId &&
      b.dateISO === dateISO &&
      (b.status === 'confirmed' ||
        b.status === 'pending' ||
        b.status === 'checked_in' ||
        b.status === 'in_progress') &&
      (!excludeAppointmentId || b.appointmentId !== excludeAppointmentId)
  );

  // Check if dateISO is today to prevent booking past hours
  let minAllowedMinute = -1;
  if (now) {
    const todayISO = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    if (dateISO === todayISO) {
      minAllowedMinute = now.getHours() * 60 + now.getMinutes() + 15;
    } else if (dateISO < todayISO) {
      return { closed: false, slots: [] };
    }
  }

  const slots: ComputedSlot[] = [];
  const step = Math.max(15, config.slotIntervalMinutes || 30);

  for (
    let start = config.workStartMinutes;
    start + durationMinutes <= config.workEndMinutes;
    start += step
  ) {
    const end = start + durationMinutes;
    const blocks = getAtomicBlocks(start, durationMinutes);

    let available = true;
    let reason: ComputedSlot['reason'];

    if (minAllowedMinute >= 0 && start < minAllowedMinute) {
      available = false;
      reason = 'past';
    } else if (blocks.some((b) => lockedSet.has(b))) {
      available = false;
      reason = 'booked';
    } else if (
      activeBookings.some((booking) =>
        intervalsOverlap(start, end, booking.startMinute, booking.endMinute)
      )
    ) {
      available = false;
      reason = 'booked';
    }

    slots.push({
      startMinute: start,
      endMinute: end,
      label: formatMinutesToArabicTime(start),
      endLabel: formatMinutesToArabicTime(end),
      available,
      reason,
    });
  }

  return { closed: false, slots };
}

/**
 * Authoritative conflict validation run on both server and client before booking.
 */
export function validateSlotAvailability(params: {
  doctorId: string;
  dateISO: string;
  startMinute: number;
  durationMinutes: number;
  config: ScheduleConfig;
  doctorWorkingDays?: number[];
  existingBookings: BookedInterval[];
  lockedBlockMinutes?: number[];
  excludeAppointmentId?: string;
}): { valid: boolean; error?: string; endMinute: number; requiredBlocks: number[] } {
  const {
    doctorId,
    dateISO,
    startMinute,
    durationMinutes,
    config,
    doctorWorkingDays,
    existingBookings,
    lockedBlockMinutes = [],
    excludeAppointmentId,
  } = params;

  const endMinute = startMinute + durationMinutes;
  const requiredBlocks = getAtomicBlocks(startMinute, durationMinutes);

  if (durationMinutes < 15 || durationMinutes > 180) {
    return {
      valid: false,
      error: 'مدة الخدمة غير صالحة.',
      endMinute,
      requiredBlocks,
    };
  }

  const closedCheck = isClinicHolidayOrClosed(dateISO, config, doctorWorkingDays);
  if (closedCheck.closed) {
    return {
      valid: false,
      error:
        closedCheck.reason === 'holiday'
          ? 'العيادة في عطلة رسمية بهذا التاريخ، يرجى اختيار يوم آخر.'
          : 'الطبيب غير متاح في هذا اليوم حسب جدول الدوام.',
      endMinute,
      requiredBlocks,
    };
  }

  if (startMinute < config.workStartMinutes || endMinute > config.workEndMinutes) {
    return {
      valid: false,
      error: 'الوقت المختار يتجاوز ساعات عمل العيادة للمدة المطلوبة لهذه الخدمة.',
      endMinute,
      requiredBlocks,
    };
  }

  const lockedSet = new Set(lockedBlockMinutes);
  if (requiredBlocks.some((b) => lockedSet.has(b))) {
    return {
      valid: false,
      error: 'تعارض في الموعد: هذا الوقت محجوز مسبقاً لنفس الطبيب.',
      endMinute,
      requiredBlocks,
    };
  }

  const overlapping = existingBookings.find(
    (b) =>
      b.doctorId === doctorId &&
      b.dateISO === dateISO &&
      (b.status === 'confirmed' ||
        b.status === 'pending' ||
        b.status === 'checked_in' ||
        b.status === 'in_progress') &&
      (!excludeAppointmentId || b.appointmentId !== excludeAppointmentId) &&
      intervalsOverlap(startMinute, endMinute, b.startMinute, b.endMinute)
  );

  if (overlapping) {
    return {
      valid: false,
      error: 'يوجد تداخل مع موعد آخر مؤكد لنفس الطبيب في هذا الوقت.',
      endMinute,
      requiredBlocks,
    };
  }

  return { valid: true, endMinute, requiredBlocks };
}

/**
 * Computes automated 24-hour and 2-hour reminders due for confirmed appointments.
 */
export function evaluateDueReminders(
  appointments: Array<{
    id: string;
    doctorName: string;
    serviceName: string;
    dateISO: string;
    startMinute: number;
    timeSlot: string;
    status: string;
  }>,
  existingNotificationIds: Set<string>,
  now: Date = new Date()
): ReminderDue[] {
  const due: ReminderDue[] = [];

  for (const appt of appointments) {
    if (appt.status !== 'confirmed') continue;
    const [y, m, d] = appt.dateISO.split('-').map(Number);
    const apptDate = new Date(
      y,
      m - 1,
      d,
      Math.floor(appt.startMinute / 60),
      appt.startMinute % 60
    );
    const diffHours = (apptDate.getTime() - now.getTime()) / (1000 * 60 * 60);

    // 24-hour reminder window (between 2h and 24h before appointment)
    if (diffHours > 2 && diffHours <= 24) {
      const notifId = `rem24_${appt.id}`;
      if (!existingNotificationIds.has(notifId)) {
        due.push({
          appointmentId: appt.id,
          type: 'reminder_24h',
          notifId,
          title: 'تذكير قبل 24 ساعة من موعدك',
          body: `تذكير بموعدك القادم مع ${appt.doctorName} لخدمة ${appt.serviceName} غداً الساعة ${appt.timeSlot}.`,
        });
      }
    }

    // 2-hour reminder window (between 0h and 2h before appointment)
    if (diffHours > 0 && diffHours <= 2) {
      const notifId = `rem2_${appt.id}`;
      if (!existingNotificationIds.has(notifId)) {
        due.push({
          appointmentId: appt.id,
          type: 'reminder_2h',
          notifId,
          title: 'تذكير عاجل: موعدك بعد ساعتين',
          body: `موعدك مع ${appt.doctorName} (${appt.serviceName}) يبدأ الساعة ${appt.timeSlot}. يرجى الحضور قبل الموعد بـ 10 دقائق.`,
        });
      }
    }
  }

  return due;
}
