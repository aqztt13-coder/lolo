export type ClinicalAppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'checked_in'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export interface CalendarAppointmentItem {
  id: string;
  doctorId: string;
  patientName: string;
  serviceName: string;
  dateISO: string; // YYYY-MM-DD
  startMinute: number;
  endMinute: number;
  timeSlot: string;
  status: ClinicalAppointmentStatus;
}

export interface DoctorStatusMeta {
  status: ClinicalAppointmentStatus;
  labelAr: string;
  badgeClass: string;
  dotClass: string;
}

export const APPOINTMENT_STATUS_META: Record<
  ClinicalAppointmentStatus,
  DoctorStatusMeta
> = {
  pending: {
    status: 'pending',
    labelAr: 'قيد الاعتماد',
    badgeClass: 'bg-amber-50 text-amber-800 border border-amber-200/80',
    dotClass: 'bg-amber-500',
  },
  confirmed: {
    status: 'confirmed',
    labelAr: 'مؤكد',
    badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
    dotClass: 'bg-emerald-500',
  },
  checked_in: {
    status: 'checked_in',
    labelAr: 'وصل المريض',
    badgeClass: 'bg-sky-50 text-sky-800 border border-sky-200/80',
    dotClass: 'bg-sky-500',
  },
  in_progress: {
    status: 'in_progress',
    labelAr: 'قيد الفحص والعلاج',
    badgeClass: 'bg-teal-50 text-[#1A7F96] border border-[#25A4C0]/30',
    dotClass: 'bg-[#25A4C0]',
  },
  completed: {
    status: 'completed',
    labelAr: 'مكتمل',
    badgeClass: 'bg-[#EAF7FA] text-[#1A7F96] border border-[#25A4C0]/25',
    dotClass: 'bg-[#1A7F96]',
  },
  cancelled: {
    status: 'cancelled',
    labelAr: 'ملغى',
    badgeClass: 'bg-rose-50 text-rose-700 border border-rose-200/80',
    dotClass: 'bg-rose-500',
  },
  no_show: {
    status: 'no_show',
    labelAr: 'لم يحضر',
    badgeClass: 'bg-slate-100 text-slate-600 border border-slate-200',
    dotClass: 'bg-slate-400',
  },
};

export const DOCTOR_ALLOWED_TARGET_STATUSES: ClinicalAppointmentStatus[] = [
  'confirmed',
  'checked_in',
  'in_progress',
  'completed',
  'no_show',
];

const VALID_DOCTOR_TRANSITIONS: Record<
  ClinicalAppointmentStatus,
  ClinicalAppointmentStatus[]
> = {
  pending: ['confirmed', 'checked_in', 'no_show'],
  confirmed: ['checked_in', 'in_progress', 'completed', 'no_show'],
  checked_in: ['in_progress', 'completed', 'no_show'],
  in_progress: ['completed'],
  completed: [],
  cancelled: [],
  no_show: [],
};

export function validateDoctorStatusTransition(
  currentStatus: ClinicalAppointmentStatus,
  nextStatus: ClinicalAppointmentStatus,
  actorRole: 'doctor' | 'admin' = 'doctor'
): { valid: boolean; error?: string } {
  if (currentStatus === nextStatus) {
    return { valid: true };
  }

  if (actorRole === 'admin') {
    return { valid: true };
  }

  if (nextStatus === 'cancelled') {
    return {
      valid: false,
      error:
        'لإلغاء موعد، يرجى إرسال طلب إلغاء إلى الاستقبال لضمان إبلاغ المريض وإدارة قائمة الانتظار.',
    };
  }

  if (!DOCTOR_ALLOWED_TARGET_STATUSES.includes(nextStatus)) {
    return {
      valid: false,
      error: 'الحالة المختارة غير مسموح بها من لوحة الطبيب.',
    };
  }

  const allowed = VALID_DOCTOR_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(nextStatus)) {
    return {
      valid: false,
      error: `لا يمكن تغيير حالة الموعد من "${APPOINTMENT_STATUS_META[currentStatus].labelAr}" إلى "${APPOINTMENT_STATUS_META[nextStatus].labelAr}".`,
    };
  }

  return { valid: true };
}

export function getNextDoctorStatusActions(
  currentStatus: ClinicalAppointmentStatus
): ClinicalAppointmentStatus[] {
  return VALID_DOCTOR_TRANSITIONS[currentStatus] || [];
}

export interface CategorizedDoctorAppointments<T extends { dateISO: string; status: string }> {
  today: T[];
  upcoming: T[];
  pending: T[];
  completed: T[];
  cancelled: T[];
}

export function categorizeDoctorAppointments<
  T extends { dateISO: string; startMinute?: number; status: string }
>(appointments: T[], todayISO: string): CategorizedDoctorAppointments<T> {
  const sorted = [...appointments].sort((a, b) => {
    if (a.dateISO !== b.dateISO) return a.dateISO.localeCompare(b.dateISO);
    return (a.startMinute ?? 960) - (b.startMinute ?? 960);
  });

  const activeStatuses = new Set(['pending', 'confirmed', 'checked_in', 'in_progress']);

  return {
    today: sorted.filter(
      (a) => a.dateISO === todayISO && a.status !== 'cancelled'
    ),
    upcoming: sorted.filter(
      (a) => a.dateISO >= todayISO && activeStatuses.has(a.status)
    ),
    pending: sorted.filter((a) => a.status === 'pending'),
    completed: sorted.filter((a) => a.status === 'completed').reverse(),
    cancelled: sorted
      .filter((a) => a.status === 'cancelled' || a.status === 'no_show')
      .reverse(),
  };
}

export function formatISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISODate(dateISO: string): Date {
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDaysISO(dateISO: string, deltaDays: number): string {
  const dt = parseISODate(dateISO);
  dt.setDate(dt.getDate() + deltaDays);
  return formatISODate(dt);
}

export function addMonthsISO(dateISO: string, deltaMonths: number): string {
  const dt = parseISODate(dateISO);
  dt.setDate(1);
  dt.setMonth(dt.getMonth() + deltaMonths);
  return formatISODate(dt);
}

const ARABIC_DAYS_FULL = [
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

const ARABIC_MONTHS_FULL = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

export function formatArabicMonthYear(dateISO: string): string {
  const dt = parseISODate(dateISO);
  return `${ARABIC_MONTHS_FULL[dt.getMonth()]} ${dt.getFullYear()}`;
}

export function formatArabicFullDate(dateISO: string): string {
  const dt = parseISODate(dateISO);
  return `${ARABIC_DAYS_FULL[dt.getDay()]}، ${dt.getDate()} ${ARABIC_MONTHS_FULL[dt.getMonth()]} ${dt.getFullYear()}`;
}

export interface WeekDayColumn<T> {
  dateISO: string;
  dayName: string;
  dayNumber: number;
  dayOfWeek: number;
  isToday: boolean;
  isHoliday: boolean;
  isWorkingDay: boolean;
  appointments: T[];
}

/**
 * Generates an Arabic Saturday-to-Friday 7-day week starting from the Saturday on or before anchorDateISO.
 */
export function buildDoctorWeekGrid<T extends { dateISO: string; startMinute?: number }>(params: {
  anchorDateISO: string;
  todayISO: string;
  appointments: T[];
  clinicWorkingDays: number[];
  doctorWorkingDays?: number[];
  holidays: string[];
}): WeekDayColumn<T>[] {
  const anchor = parseISODate(params.anchorDateISO);
  // Saturday = 6. Offset back to Saturday: (day + 1) % 7
  const offsetToSaturday = (anchor.getDay() + 1) % 7;
  const saturday = new Date(anchor);
  saturday.setDate(anchor.getDate() - offsetToSaturday);

  const columns: WeekDayColumn<T>[] = [];
  for (let i = 0; i < 7; i += 1) {
    const dt = new Date(saturday);
    dt.setDate(saturday.getDate() + i);
    const iso = formatISODate(dt);
    const dow = dt.getDay();
    const isHoliday = params.holidays.includes(iso);
    const clinicOpen = params.clinicWorkingDays.includes(dow);
    const docOpen =
      !params.doctorWorkingDays ||
      params.doctorWorkingDays.length === 0 ||
      params.doctorWorkingDays.includes(dow);

    const dayAppts = params.appointments
      .filter((a) => a.dateISO === iso)
      .sort((a, b) => (a.startMinute ?? 960) - (b.startMinute ?? 960));

    columns.push({
      dateISO: iso,
      dayName: ARABIC_DAYS_FULL[dow],
      dayNumber: dt.getDate(),
      dayOfWeek: dow,
      isToday: iso === params.todayISO,
      isHoliday,
      isWorkingDay: clinicOpen && docOpen && !isHoliday,
      appointments: dayAppts,
    });
  }
  return columns;
}

export interface MonthDayCell<T> {
  dateISO: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  isHoliday: boolean;
  isWorkingDay: boolean;
  appointments: T[];
}

/**
 * Builds a complete Saturday-first 42-cell (or 35-cell) monthly calendar grid for Arabic RTL calendars.
 */
export function buildDoctorMonthGrid<T extends { dateISO: string; startMinute?: number }>(params: {
  anchorDateISO: string;
  todayISO: string;
  appointments: T[];
  clinicWorkingDays: number[];
  doctorWorkingDays?: number[];
  holidays: string[];
}): MonthDayCell<T>[] {
  const anchor = parseISODate(params.anchorDateISO);
  const year = anchor.getFullYear();
  const month = anchor.getMonth();

  const firstOfMonth = new Date(year, month, 1);
  const leadingEmpty = (firstOfMonth.getDay() + 1) % 7; // Saturday = 0 offset
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = Math.ceil((leadingEmpty + daysInMonth) / 7) * 7;

  const gridStart = new Date(year, month, 1 - leadingEmpty);
  const cells: MonthDayCell<T>[] = [];

  for (let i = 0; i < totalCells; i += 1) {
    const dt = new Date(gridStart);
    dt.setDate(gridStart.getDate() + i);
    const iso = formatISODate(dt);
    const dow = dt.getDay();
    const isHoliday = params.holidays.includes(iso);
    const clinicOpen = params.clinicWorkingDays.includes(dow);
    const docOpen =
      !params.doctorWorkingDays ||
      params.doctorWorkingDays.length === 0 ||
      params.doctorWorkingDays.includes(dow);

    cells.push({
      dateISO: iso,
      dayNumber: dt.getDate(),
      inCurrentMonth: dt.getMonth() === month,
      isToday: iso === params.todayISO,
      isHoliday,
      isWorkingDay: clinicOpen && docOpen && !isHoliday,
      appointments: params.appointments
        .filter((a) => a.dateISO === iso)
        .sort((a, b) => (a.startMinute ?? 960) - (b.startMinute ?? 960)),
    });
  }

  return cells;
}

export function buildDailyHourRows(workStartMinutes: number, workEndMinutes: number): number[] {
  const startHour = Math.floor(workStartMinutes / 60);
  const endHour = Math.ceil(workEndMinutes / 60);
  const hours: number[] = [];
  for (let h = startHour; h <= endHour; h += 1) {
    hours.push(h * 60);
  }
  return hours;
}
