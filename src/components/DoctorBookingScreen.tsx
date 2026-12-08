import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BellPlus,
  BriefcaseMedical,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Heart,
  Loader2,
  MapPin,
  MessageSquareQuote,
  Star,
  Tag,
  Users,
} from 'lucide-react';
import type {
  Appointment,
  ClinicSettings,
  DentalService,
  Doctor,
  DoctorReview,
  SlotLock,
} from '../types/clinic';
import { generateUpcomingDays } from '../utils/bookingLogic';
import {
  computeRealTimeSlots,
  type BookedInterval,
  type ComputedSlot,
} from '../utils/schedulingEngine';
import { fetchAvailableSlotsFromServer } from '../services/clinicService';
import { AvatarImage } from './AvatarImage';

interface DoctorBookingScreenProps {
  doctor: Doctor;
  services: DentalService[];
  clinicSettings: ClinicSettings;
  existingAppointments: Appointment[];
  slotLocks: SlotLock[];
  doctorReviews: DoctorReview[];
  reschedulingAppointment: Appointment | null;
  initialServiceName?: string;
  initialPromoCode?: string;
  isFavorite: boolean;
  onToggleFavorite: (doctorId: string) => void;
  onBack: () => void;
  onConfirmBooking: (payload: {
    doctor: Doctor;
    service: DentalService;
    dateISO: string;
    dateLabel: string;
    startMinute: number;
    timeSlot: string;
    notes: string;
    promoCode: string;
    reschedulingId?: string;
  }) => Promise<void>;
  onJoinWaitlist: (payload: {
    doctor: Doctor;
    serviceName: string;
    dateISO: string;
    dateLabel: string;
  }) => Promise<void>;
}

export function DoctorBookingScreen({
  doctor,
  services,
  clinicSettings,
  existingAppointments,
  slotLocks,
  doctorReviews,
  reschedulingAppointment,
  initialServiceName,
  initialPromoCode,
  isFavorite,
  onToggleFavorite,
  onBack,
  onConfirmBooking,
  onJoinWaitlist,
}: DoctorBookingScreenProps) {
  const upcomingDays = useMemo(() => generateUpcomingDays(new Date(), 10), []);

  const doctorServices = useMemo(() => {
    const matched = services.filter(
      (s) => s.active && doctor.services.includes(s.name)
    );
    if (matched.length > 0) return matched;
    return doctor.services.map((name, i) => ({
      id: `srv-fallback-${i}`,
      name,
      durationMinutes: 45,
      priceDisplay: doctor.consultationFee,
      priceValue: 50000,
      active: true,
    }));
  }, [services, doctor]);

  const initialDateISO = useMemo(() => {
    if (
      reschedulingAppointment &&
      upcomingDays.some((d) => d.dateISO === reschedulingAppointment.dateISO)
    ) {
      return reschedulingAppointment.dateISO;
    }
    // Prefer tomorrow or first working day so slots are available immediately
    const workingDay = upcomingDays.find((d) => {
      const [y, m, dayNum] = d.dateISO.split('-').map(Number);
      const dow = new Date(y, m - 1, dayNum).getDay();
      const clinicOpen =
        clinicSettings.workingDays.includes(dow) &&
        !clinicSettings.holidays.includes(d.dateISO);
      const docOpen =
        !doctor.workingDays ||
        doctor.workingDays.length === 0 ||
        doctor.workingDays.includes(dow);
      return clinicOpen && docOpen && !d.isToday;
    });
    return workingDay?.dateISO ?? upcomingDays[0].dateISO;
  }, [reschedulingAppointment, upcomingDays, clinicSettings, doctor.workingDays]);

  const [selectedDateISO, setSelectedDateISO] = useState<string>(initialDateISO);
  const [selectedServiceName, setSelectedServiceName] = useState<string>(() => {
    if (
      reschedulingAppointment?.service &&
      doctorServices.some((s) => s.name === reschedulingAppointment.service)
    ) {
      return reschedulingAppointment.service;
    }
    if (
      initialServiceName &&
      doctorServices.some((s) => s.name === initialServiceName)
    ) {
      return initialServiceName;
    }
    return doctorServices[0]?.name ?? doctor.services[0];
  });

  const selectedService =
    doctorServices.find((s) => s.name === selectedServiceName) ??
    doctorServices[0];

  const [slots, setSlots] = useState<ComputedSlot[]>([]);
  const [closedInfo, setClosedInfo] = useState<{
    closed: boolean;
    reason?: 'holiday' | 'day_off';
  }>({ closed: false });
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [selectedStartMinute, setSelectedStartMinute] = useState<number | null>(
    reschedulingAppointment?.startMinute ?? null
  );
  const [notes, setNotes] = useState<string>(reschedulingAppointment?.notes ?? '');
  const [promoCode, setPromoCode] = useState<string>(
    initialPromoCode || reschedulingAppointment?.promoCode || ''
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [joiningWaitlist, setJoiningWaitlist] = useState(false);
  const [waitlistJoined, setWaitlistJoined] = useState(false);

  const selectedDay =
    upcomingDays.find((d) => d.dateISO === selectedDateISO) ?? upcomingDays[0];

  const existingBookings: BookedInterval[] = useMemo(() => {
    return existingAppointments
      .filter((a) => a.doctorId === doctor.id && a.dateISO === selectedDateISO)
      .map((a) => ({
        appointmentId: a.id,
        doctorId: a.doctorId,
        dateISO: a.dateISO,
        startMinute: a.startMinute ?? 960,
        endMinute: a.endMinute ?? (a.startMinute ?? 960) + (a.durationMinutes ?? 30),
        status: a.status,
      }));
  }, [existingAppointments, doctor.id, selectedDateISO]);

  const lockedBlockMinutes = useMemo(() => {
    return slotLocks
      .filter(
        (l) =>
          l.doctorId === doctor.id &&
          l.dateISO === selectedDateISO &&
          l.appointmentId !== reschedulingAppointment?.id
      )
      .map((l) => l.blockMinute);
  }, [slotLocks, doctor.id, selectedDateISO, reschedulingAppointment?.id]);

  // Fetch real-time duration-aware slots from backend scheduler
  useEffect(() => {
    let active = true;
    const durationMinutes = selectedService?.durationMinutes || 30;

    // Immediate optimistic local compute for instant zero-lag UI
    const localResult = computeRealTimeSlots({
      doctorId: doctor.id,
      dateISO: selectedDateISO,
      durationMinutes,
      config: clinicSettings,
      doctorWorkingDays: doctor.workingDays,
      existingBookings,
      lockedBlockMinutes,
      excludeAppointmentId: reschedulingAppointment?.id,
      now: new Date(),
    });
    setSlots(localResult.slots);
    setClosedInfo({ closed: localResult.closed, reason: localResult.closedReason });
    setLoadingSlots(true);

    void fetchAvailableSlotsFromServer({
      doctorId: doctor.id,
      dateISO: selectedDateISO,
      durationMinutes,
      config: clinicSettings,
      doctorWorkingDays: doctor.workingDays,
      existingBookings,
      lockedBlockMinutes,
      excludeAppointmentId: reschedulingAppointment?.id,
    }).then((serverResult) => {
      if (!active) return;
      setSlots(serverResult.slots);
      setClosedInfo({
        closed: serverResult.closed,
        reason: serverResult.closedReason,
      });
      setLoadingSlots(false);
    });

    return () => {
      active = false;
    };
  }, [
    doctor.id,
    doctor.workingDays,
    selectedDateISO,
    selectedService?.durationMinutes,
    clinicSettings,
    existingBookings,
    lockedBlockMinutes,
    reschedulingAppointment?.id,
  ]);

  // Clear selected time if it becomes unavailable when service duration or date changes
  useEffect(() => {
    if (selectedStartMinute === null) return;
    const found = slots.find(
      (s) => s.startMinute === selectedStartMinute && s.available
    );
    if (!found) {
      setSelectedStartMinute(null);
    }
  }, [slots, selectedStartMinute]);

  const availableSlotsCount = slots.filter((s) => s.available).length;
  const selectedSlotObj = slots.find((s) => s.startMinute === selectedStartMinute);

  const handleSubmit = async () => {
    if (!selectedService) {
      setValidationError('يرجى اختيار الخدمة المطلوبة.');
      return;
    }
    if (selectedStartMinute === null || !selectedSlotObj) {
      setValidationError('يرجى اختيار وقت متاح للموعد قبل التأكيد.');
      return;
    }

    setValidationError(null);
    setSubmitting(true);
    try {
      await onConfirmBooking({
        doctor,
        service: selectedService,
        dateISO: selectedDay.dateISO,
        dateLabel: selectedDay.fullLabel,
        startMinute: selectedStartMinute,
        timeSlot: selectedSlotObj.label,
        notes: notes.trim(),
        promoCode: promoCode.trim().toUpperCase(),
        reschedulingId: reschedulingAppointment?.id,
      });
    } catch (err) {
      setValidationError(
        err instanceof Error
          ? err.message
          : 'تعذر تأكيد الحجز حالياً. يرجى اختيار وقت آخر والمحاولة مجدداً.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleWaitlistClick = async () => {
    if (!selectedService) return;
    setJoiningWaitlist(true);
    setValidationError(null);
    try {
      await onJoinWaitlist({
        doctor,
        serviceName: selectedService.name,
        dateISO: selectedDay.dateISO,
        dateLabel: selectedDay.fullLabel,
      });
      setWaitlistJoined(true);
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'تعذر الانضمام لقائمة الانتظار.'
      );
    } finally {
      setJoiningWaitlist(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7FAFC] pb-28">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/92 backdrop-blur-md border-b border-slate-100 px-4 h-15 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="العودة"
          className="min-w-[44px] min-h-[44px] rounded-2xl bg-[#F7FAFC] hover:bg-[#EAF7FA] text-[#1E293B] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25A4C0] cursor-pointer"
        >
          <ArrowRight className="w-5 h-5" aria-hidden="true" />
        </button>

        <h1 className="text-base font-extrabold text-[#1E293B] truncate">
          {reschedulingAppointment ? 'إعادة جدولة الموعد' : 'تفاصيل الطبيب والحجز الذكي'}
        </h1>

        <button
          type="button"
          onClick={() => onToggleFavorite(doctor.id)}
          aria-label={
            isFavorite
              ? `إزالة ${doctor.name} من المفضلة`
              : `إضافة ${doctor.name} إلى المفضلة`
          }
          aria-pressed={isFavorite}
          className={`min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25A4C0] cursor-pointer ${
            isFavorite
              ? 'bg-rose-50 text-rose-500'
              : 'bg-[#F7FAFC] text-slate-500 hover:text-rose-500'
          }`}
        >
          <Heart
            className="w-5 h-5"
            fill={isFavorite ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
        </button>
      </header>

      <div className="px-4 pt-4 space-y-5">
        {reschedulingAppointment && (
          <div className="rounded-2xl bg-[#EAF7FA] border border-[#25A4C0]/25 px-4 py-3 text-xs text-[#1A7F96] font-semibold">
            أنت تقوم بتعديل الموعد رقم{' '}
            <span className="font-extrabold">
              {reschedulingAppointment.referenceNumber}
            </span>{' '}
            ({reschedulingAppointment.dateLabel} — {reschedulingAppointment.timeSlot})
          </div>
        )}

        {/* Doctor Profile Card */}
        <section className="rounded-2xl bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.05)] border border-slate-100">
          <div className="flex items-center gap-4">
            <AvatarImage
              src={doctor.avatar}
              alt={doctor.name}
              className="w-22 h-22 rounded-2xl"
              fallbackText="د"
            />
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-extrabold text-[#1E293B] truncate">
                {doctor.name}
              </h2>
              <p className="text-xs font-bold text-[#25A4C0] mt-0.5 leading-snug">
                {doctor.specialty}
              </p>
              <p className="text-xs text-slate-500 mt-1">{doctor.degree}</p>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#25A4C0] shrink-0" aria-hidden="true" />
                <span className="truncate">{doctor.clinicRoom}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 mt-4 pt-4 border-t border-slate-100">
            <div className="rounded-xl bg-[#F7FAFC] p-3 text-center">
              <Award className="w-4.5 h-4.5 text-[#25A4C0] mx-auto mb-1" aria-hidden="true" />
              <p className="text-sm font-extrabold text-[#1E293B] tabular-nums">
                {doctor.experienceLabel}
              </p>
              <p className="text-[11px] text-slate-500">الخبرة</p>
            </div>

            <div className="rounded-xl bg-[#F7FAFC] p-3 text-center">
              <Users className="w-4.5 h-4.5 text-[#25A4C0] mx-auto mb-1" aria-hidden="true" />
              <p className="text-sm font-extrabold text-[#1E293B] tabular-nums">
                {doctor.patientsLabel}
              </p>
              <p className="text-[11px] text-slate-500">المراجعون</p>
            </div>

            <div className="rounded-xl bg-[#F7FAFC] p-3 text-center">
              <Star
                className="w-4.5 h-4.5 text-amber-400 fill-amber-400 mx-auto mb-1"
                aria-hidden="true"
              />
              <p className="text-sm font-extrabold text-[#1E293B] tabular-nums">
                {doctor.rating.toFixed(1)}
              </p>
              <p className="text-[11px] text-slate-500">
                ({doctor.reviewCount} تقييم)
              </p>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100">
            <h3 className="text-xs font-extrabold text-[#1E293B] mb-1.5">
              نبذة عن الطبيب
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">{doctor.bio}</p>
          </div>
        </section>

        {/* Service Selector with Auto-Calculated Duration */}
        <section className="rounded-2xl bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.05)] border border-slate-100 space-y-3">
          <label
            htmlFor="booking-service-select"
            className="flex items-center justify-between text-sm font-extrabold text-[#1E293B]"
          >
            <span className="flex items-center gap-2">
              <BriefcaseMedical className="w-4 h-4 text-[#25A4C0]" aria-hidden="true" />
              <span>اختر الخدمة المطلوبة</span>
            </span>
            <span className="text-xs font-semibold text-[#1A7F96]">
              {selectedService?.priceDisplay}
            </span>
          </label>

          <div className="relative">
            <select
              id="booking-service-select"
              value={selectedServiceName}
              onChange={(e) => {
                setSelectedServiceName(e.target.value);
                setValidationError(null);
                setWaitlistJoined(false);
              }}
              className="w-full h-12 pr-4 pl-10 rounded-xl bg-[#F7FAFC] border border-slate-200 text-sm font-semibold text-[#1E293B] appearance-none focus:outline-none focus:ring-2 focus:ring-[#25A4C0] focus:border-[#25A4C0]"
            >
              {doctorServices.map((srv) => (
                <option key={srv.id} value={srv.name}>
                  {srv.name} ({srv.durationMinutes} دقيقة)
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-4.5 h-4.5 text-[#1A7F96] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
          </div>

          <div className="rounded-xl bg-[#F0FAFC] border border-[#25A4C0]/20 px-3.5 py-2.5 flex items-center justify-between text-xs">
            <span className="text-slate-600 font-semibold flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#25A4C0]" />
              <span>مدة الجلسة المحسوبة تلقائياً:</span>
            </span>
            <span
              data-testid="auto-service-duration"
              className="font-extrabold text-[#1A7F96] tabular-nums"
            >
              {selectedService?.durationMinutes || 30} دقيقة
            </span>
          </div>
        </section>

        {/* Horizontal Date Selector */}
        <section className="rounded-2xl bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.05)] border border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-extrabold text-[#1E293B] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#25A4C0]" aria-hidden="true" />
              <span>اختر اليوم</span>
            </h3>
            <span className="text-xs font-semibold text-slate-500">
              {selectedDay.monthName}
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label="اختيار تاريخ الموعد"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
          >
            {upcomingDays.map((day) => {
              const isSelected = day.dateISO === selectedDateISO;
              const isHoliday = clinicSettings.holidays.includes(day.dateISO);
              return (
                <button
                  key={day.dateISO}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={day.fullLabel}
                  onClick={() => {
                    setSelectedDateISO(day.dateISO);
                    setValidationError(null);
                    setWaitlistJoined(false);
                  }}
                  className={`min-w-[60px] py-2.5 px-1.5 rounded-2xl flex flex-col items-center justify-center gap-1 shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25A4C0] cursor-pointer ${
                    isSelected
                      ? 'bg-[#25A4C0] text-white shadow-md shadow-[#25A4C0]/25'
                      : isHoliday
                      ? 'bg-rose-50 text-rose-500'
                      : 'bg-[#F7FAFC] text-[#1E293B] hover:bg-[#EAF7FA]'
                  }`}
                >
                  <span
                    className={`text-[11px] font-semibold ${
                      isSelected ? 'text-white/90' : 'text-slate-500'
                    }`}
                  >
                    {day.isToday ? 'اليوم' : day.dayName}
                  </span>
                  <span className="text-lg font-extrabold tabular-nums leading-none">
                    {day.dayNumber}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Real-Time Duration-Aware Time Slot Grid */}
        <section className="rounded-2xl bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.05)] border border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-extrabold text-[#1E293B] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#25A4C0]" aria-hidden="true" />
              <span>الأوقات المتاحة لحظياً</span>
            </h3>
            <span className="text-[11px] font-bold text-[#1A7F96] tabular-nums">
              {loadingSlots
                ? 'جارٍ التحديث...'
                : closedInfo.closed
                ? 'مغلق'
                : `${availableSlotsCount} متاح`}
            </span>
          </div>

          {closedInfo.closed ? (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-center space-y-1">
              <p className="text-xs font-extrabold text-amber-900">
                {closedInfo.reason === 'holiday'
                  ? 'العيادة في عطلة رسمية بهذا التاريخ'
                  : 'الطبيب غير متاح في هذا اليوم حسب جدول الدوام'}
              </p>
              <p className="text-[11px] text-amber-700">
                يرجى اختيار يوم آخر من الأيام المتاحة بالأعلى ({doctor.availableDaysLabel}).
              </p>
            </div>
          ) : slots.length === 0 ? (
            <div className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-600">
              لا توجد أوقات متبقية لهذا اليوم، يرجى اختيار يوم آخر أو الانضمام لقائمة الانتظار.
            </div>
          ) : (
            <div
              role="radiogroup"
              aria-label="اختيار وقت الموعد"
              className="grid grid-cols-3 gap-2.5"
              data-testid="realtime-slots-grid"
            >
              {slots.map((slot) => {
                const isSelected =
                  selectedStartMinute === slot.startMinute && slot.available;
                return (
                  <button
                    key={slot.startMinute}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={!slot.available}
                    onClick={() => {
                      setSelectedStartMinute(slot.startMinute);
                      setValidationError(null);
                    }}
                    className={`min-h-[54px] px-2 py-2 rounded-xl text-xs font-bold tabular-nums flex flex-col items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25A4C0] ${
                      !slot.available
                        ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        : isSelected
                        ? 'bg-[#25A4C0] text-white shadow-md shadow-[#25A4C0]/25 cursor-pointer'
                        : 'bg-[#F7FAFC] text-[#1E293B] border border-slate-200/80 hover:border-[#25A4C0] hover:text-[#1A7F96] cursor-pointer'
                    }`}
                  >
                    <span className={!slot.available ? 'line-through' : ''}>
                      {slot.label}
                    </span>
                    <span
                      className={`text-[10px] font-medium mt-0.5 ${
                        !slot.available
                          ? 'text-slate-400'
                          : isSelected
                          ? 'text-white/85'
                          : 'text-slate-400'
                      }`}
                    >
                      {!slot.available
                        ? slot.reason === 'past'
                          ? 'منتهي'
                          : 'محجوز'
                        : `حتى ${slot.endLabel}`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Waiting List Option */}
          {!closedInfo.closed && !reschedulingAppointment && (
            <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#1E293B]">
                  {availableSlotsCount === 0
                    ? 'جميع الأوقات ممتلئة؟ انضم لقائمة الانتظار'
                    : 'تبحث عن وقت آخر تم حجزه؟'}
                </p>
                <p className="text-[11px] text-slate-500">
                  سننبهك فورياً عند إلغاء أي موعد في هذا اليوم.
                </p>
              </div>
              {waitlistJoined ? (
                <span className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-2 rounded-xl">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تمت الإضافة</span>
                </span>
              ) : (
                <button
                  type="button"
                  disabled={joiningWaitlist}
                  onClick={handleWaitlistClick}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EAF7FA] hover:bg-[#25A4C0] text-[#1A7F96] hover:text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {joiningWaitlist ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <BellPlus className="w-3.5 h-3.5" />
                  )}
                  <span>قائمة الانتظار</span>
                </button>
              )}
            </div>
          )}
        </section>

        {/* Promo Code & Notes */}
        <section className="rounded-2xl bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.05)] border border-slate-100 space-y-3.5">
          <div>
            <label
              htmlFor="booking-promo"
              className="flex items-center gap-1.5 text-xs font-extrabold text-[#1E293B] mb-1.5"
            >
              <Tag className="w-3.5 h-3.5 text-[#25A4C0]" />
              <span>كود الخصم (اختياري)</span>
            </label>
            <input
              id="booking-promo"
              type="text"
              dir="ltr"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
              placeholder="مثال: PEARL25"
              className="w-full h-11 px-3.5 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-bold text-[#1E293B] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#25A4C0]"
            />
          </div>

          <div>
            <label
              htmlFor="booking-notes"
              className="block text-sm font-extrabold text-[#1E293B] mb-1.5"
            >
              ملاحظات للطبيب{' '}
              <span className="text-xs font-normal text-slate-400">(اختياري)</span>
            </label>
            <textarea
              id="booking-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: لدي حساسية من بعض الأدوية أو أشعر بألم عند شرب الماء البارد..."
              className="w-full p-3.5 rounded-xl bg-[#F7FAFC] border border-slate-200 text-sm text-[#1E293B] placeholder:text-slate-400 resize-none focus:outline-none focus:ring-2 focus:ring-[#25A4C0]"
            />
          </div>
        </section>

        {/* Doctor Reviews */}
        {doctorReviews.length > 0 && (
          <section className="rounded-2xl bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.05)] border border-slate-100 space-y-3">
            <h3 className="text-sm font-extrabold text-[#1E293B] flex items-center gap-2">
              <MessageSquareQuote className="w-4 h-4 text-[#25A4C0]" />
              <span>آراء وتقييمات المراجعين ({doctorReviews.length})</span>
            </h3>
            <div className="space-y-2.5">
              {doctorReviews.slice(0, 4).map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-xl bg-[#F7FAFC] p-3 border border-slate-100 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#1E293B]">
                      {rev.patientName}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-xs font-bold text-amber-500 tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {rev.rating.toFixed(1)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {rev.comment}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Inline Validation Error */}
        {validationError && (
          <div
            role="alert"
            className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 flex items-center gap-2.5 text-xs font-bold text-rose-700"
          >
            <AlertCircle className="w-4.5 h-4.5 shrink-0" aria-hidden="true" />
            <span>{validationError}</span>
          </div>
        )}
      </div>

      {/* Fixed Bottom Confirm Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 max-w-md mx-auto bg-white/95 backdrop-blur-md border-t border-slate-100 px-4 py-3.5 shadow-[0_-8px_24px_rgba(15,23,42,0.06)]">
        <button
          type="button"
          disabled={submitting || closedInfo.closed}
          onClick={handleSubmit}
          className="w-full min-h-[52px] rounded-2xl bg-gradient-to-l from-[#1A7F96] to-[#25A4C0] hover:from-[#166E82] hover:to-[#1E92AC] disabled:opacity-55 text-white font-extrabold text-sm shadow-lg shadow-[#25A4C0]/25 active:scale-[0.98] transition-all flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25A4C0] focus-visible:ring-offset-2 cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4.5 h-4.5 animate-spin" />
              <span>جارٍ التحقق وتأكيد الموعد...</span>
            </>
          ) : (
            <span>
              {reschedulingAppointment
                ? 'تأكيد إعادة الجدولة'
                : selectedSlotObj
                ? `تأكيد الحجز (${selectedSlotObj.label} · ${selectedService?.durationMinutes || 30} د)`
                : 'تأكيد الحجز'}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
