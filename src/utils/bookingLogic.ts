import { CLINIC_INFO, DOCTORS, TIME_SLOTS } from '../data/clinicData';
import type {
  Appointment,
  ClinicService,
  DayOption,
  Doctor,
  ServiceName,
} from '../types/clinic';

const ARABIC_WEEKDAYS = [
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

const ARABIC_MONTHS = [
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

export function formatDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatArabicDateLabel(date: Date): string {
  const weekday = ARABIC_WEEKDAYS[date.getDay()];
  const day = date.getDate();
  const month = ARABIC_MONTHS[date.getMonth()];
  return `${weekday}، ${day} ${month}`;
}

export function generateUpcomingDays(
  baseDate: Date = new Date(),
  count = 7
): DayOption[] {
  const start = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate()
  );

  const days: DayOption[] = [];
  for (let offset = 0; offset < count; offset += 1) {
    const current = new Date(start);
    current.setDate(start.getDate() + offset);
    const dayName = ARABIC_WEEKDAYS[current.getDay()];
    const dayNumber = current.getDate();
    const monthName = ARABIC_MONTHS[current.getMonth()];

    days.push({
      dateISO: formatDateISO(current),
      dayName,
      dayNumber,
      monthName,
      fullLabel: `${dayName}، ${dayNumber} ${monthName}`,
      isToday: offset === 0,
    });
  }
  return days;
}

export function normalizeArabic(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '');
}

export function filterDoctors(
  doctors: Doctor[],
  selectedService: ServiceName,
  searchQuery: string
): Doctor[] {
  const normalizedQuery = normalizeArabic(searchQuery);

  return doctors.filter((doctor) => {
    const matchesService =
      selectedService === 'الكل' || doctor.services.includes(selectedService);

    if (!matchesService) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    const searchableFields = [
      doctor.name,
      doctor.specialty,
      doctor.degree,
      ...doctor.services,
    ].map(normalizeArabic);

    return searchableFields.some((field) => field.includes(normalizedQuery));
  });
}

/**
 * Deterministic clinic busy slots so each doctor/day realistically shows 1-2
 * already-booked times in addition to the user's own confirmed appointments.
 */
export function getBookedSlotsForDoctorAndDate(
  doctorId: string,
  dateISO: string,
  appointments: Appointment[],
  excludeAppointmentId?: string
): string[] {
  const busySet = new Set<string>();

  // Deterministic clinic schedule seed based on doctorId + dateISO
  let hash = 0;
  const seedKey = `${doctorId}:${dateISO}`;
  for (let i = 0; i < seedKey.length; i += 1) {
    hash = (hash * 31 + seedKey.charCodeAt(i)) % 997;
  }

  const firstBusyIdx = hash % TIME_SLOTS.length;
  busySet.add(TIME_SLOTS[firstBusyIdx]);

  // Add a second busy slot on alternating days so at least 3 slots always remain free
  if (hash % 2 === 0) {
    const secondBusyIdx = (firstBusyIdx + 2) % TIME_SLOTS.length;
    busySet.add(TIME_SLOTS[secondBusyIdx]);
  }

  // Include user's confirmed appointments for this doctor and date
  for (const appt of appointments) {
    if (
      appt.status === 'confirmed' &&
      appt.doctorId === doctorId &&
      appt.dateISO === dateISO &&
      appt.id !== excludeAppointmentId
    ) {
      busySet.add(appt.timeSlot);
    }
  }

  return Array.from(busySet);
}

export function getTimeSlotOrder(timeSlot: string): number {
  const index = TIME_SLOTS.indexOf(timeSlot);
  return index === -1 ? 99 : index;
}

export function sortAppointmentsChronologically(
  appointments: Appointment[]
): Appointment[] {
  return [...appointments].sort((a, b) => {
    if (a.dateISO !== b.dateISO) {
      return a.dateISO.localeCompare(b.dateISO);
    }
    return getTimeSlotOrder(a.timeSlot) - getTimeSlotOrder(b.timeSlot);
  });
}

export function getNearestUpcomingAppointment(
  appointments: Appointment[],
  todayISO: string = formatDateISO(new Date())
): Appointment | null {
  const upcoming = appointments.filter(
    (appt) => appt.status === 'confirmed' && appt.dateISO >= todayISO
  );
  if (upcoming.length === 0) {
    return null;
  }
  return sortAppointmentsChronologically(upcoming)[0];
}

export interface BookingValidationInput {
  doctorId: string;
  dateISO: string;
  timeSlot: string;
  service: ClinicService | '';
  bookedSlots: string[];
}

export interface BookingValidationResult {
  valid: boolean;
  error?: string;
}

export function validateBookingInput(
  input: BookingValidationInput
): BookingValidationResult {
  if (!input.doctorId) {
    return { valid: false, error: 'يرجى اختيار الطبيب أولاً.' };
  }
  if (!input.service) {
    return { valid: false, error: 'يرجى اختيار نوع الخدمة المطلوبة.' };
  }
  if (!input.dateISO) {
    return { valid: false, error: 'يرجى اختيار تاريخ الموعد.' };
  }
  if (!input.timeSlot) {
    return { valid: false, error: 'يرجى اختيار الوقت المناسب للموعد.' };
  }
  if (input.bookedSlots.includes(input.timeSlot)) {
    return {
      valid: false,
      error: 'هذا الوقت محجوز مسبقاً، يرجى اختيار وقت آخر متاح.',
    };
  }
  return { valid: true };
}

export function generateBookingReference(randomDigits?: number): string {
  const digits =
    typeof randomDigits === 'number'
      ? Math.abs(Math.floor(randomDigits)) % 9000 + 1000
      : Math.floor(1000 + Math.random() * 9000);
  return `لؤلؤة-${digits}`;
}

export function createInitialSeedAppointments(
  baseDate: Date = new Date()
): Appointment[] {
  const days = generateUpcomingDays(baseDate, 7);
  const targetUpcomingDay = days[1] ?? days[0];

  const omar = DOCTORS.find((d) => d.id === 'dr-omar') ?? DOCTORS[1];
  const sara = DOCTORS.find((d) => d.id === 'dr-sara') ?? DOCTORS[0];

  // Choose an available slot for the pre-seeded appointment so it never collides with seeded busy slots
  const busyForOmar = getBookedSlotsForDoctorAndDate(
    omar.id,
    targetUpcomingDay.dateISO,
    []
  );
  const omarSlot =
    TIME_SLOTS.find((slot) => !busyForOmar.includes(slot)) ?? TIME_SLOTS[1];

  const pastDate = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() - 12
  );

  return [
    {
      id: 'appt-seed-omar',
      referenceNumber: 'لؤلؤة-4821',
      doctorId: omar.id,
      doctorName: omar.name,
      doctorSpecialty: omar.specialty,
      doctorAvatar: omar.avatar,
      service: 'تقويم الأسنان',
      dateISO: targetUpcomingDay.dateISO,
      dateLabel: targetUpcomingDay.fullLabel,
      timeSlot: omarSlot,
      notes: 'متابعة دورية وتعديل سلك التقويم الشفاف.',
      status: 'confirmed',
      createdAt: baseDate.toISOString(),
    },
    {
      id: 'appt-seed-sara-past',
      referenceNumber: 'لؤلؤة-3194',
      doctorId: sara.id,
      doctorName: sara.name,
      doctorSpecialty: sara.specialty,
      doctorAvatar: sara.avatar,
      service: 'تبييض وتنظيف الأسنان',
      dateISO: formatDateISO(pastDate),
      dateLabel: formatArabicDateLabel(pastDate),
      timeSlot: '06:00 م',
      notes: 'جلسة تنظيف جير وتلميع وتبييض بالليزر.',
      status: 'completed',
      createdAt: pastDate.toISOString(),
    },
  ];
}

export function formatCurrentArabicTime(date: Date = new Date()): string {
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const period = hours >= 12 ? 'م' : 'ص';
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, '0')}:${minutes} ${period}`;
}

export function createClinicAutoReply(userMessage: string): string {
  const normalized = normalizeArabic(userMessage);

  if (
    normalized.includes('ساعات') ||
    normalized.includes('دوام') ||
    normalized.includes('وقت') ||
    normalized.includes('مفتوح')
  ) {
    return `ساعات العمل في ${CLINIC_INFO.shortName} هي: ${CLINIC_INFO.hours}. يسعدنا استقبالك في أي وقت خلال أوقات الدوام!`;
  }

  if (
    normalized.includes('عنوان') ||
    normalized.includes('موقع') ||
    normalized.includes('مكان') ||
    normalized.includes('اين')
  ) {
    return `عنوان العيادة: ${CLINIC_INFO.address}. يتوفر موقف سيارات مجاني للمراجعين أمام المجمع.`;
  }

  if (
    normalized.includes('سعر') ||
    normalized.includes('اسعار') ||
    normalized.includes('تكلفه') ||
    normalized.includes('تبييض')
  ) {
    return 'تبدأ جلسة تبييض وتنظيف الأسنان من 120,000 د.ع، والحشوات التجميلية من 75,000 د.ع، مع استشارة مجانية لحالات تقويم الأسنان. يمكنك حجز موعدك مباشرة من التطبيق.';
  }

  if (
    normalized.includes('الم') ||
    normalized.includes('طارئ') ||
    normalized.includes('طوارئ') ||
    normalized.includes('وجع')
  ) {
    return `نأسف لشعورك بالألم! نوفر أولوية للحالات الطارئة اليوم مع د. مصطفى الجبوري. يمكنك الحجز الفوري من زر (+) بالأسفل أو الاتصال على ${CLINIC_INFO.phone}.`;
  }

  if (
    normalized.includes('تقويم') ||
    normalized.includes('زراعه') ||
    normalized.includes('عصب')
  ) {
    return 'لدينا أخصائيون معتمدون في التقويم والزراعة وعلاج العصب بأحدث الأجهزة الرقمية. اختر الخدمة من الصفحة الرئيسية لعرض الطبيب المختص والمواعيد المتاحة.';
  }

  return `شكراً لتواصلك مع استقبال ${CLINIC_INFO.shortName}! تم استلام رسالتك وسيتابع معك فريقنا فوراً. لحجز أو تعديل موعد يمكنك أيضاً استخدام قسم "مواعيدي" أو الاتصال على ${CLINIC_INFO.phone}.`;
}
