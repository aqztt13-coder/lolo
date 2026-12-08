import {
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  Phone,
  Stethoscope,
  X,
  XCircle,
} from 'lucide-react';
import { CLINIC_INFO } from '../data/clinicData';
import type { Appointment, ClinicSettings, Doctor } from '../types/clinic';
import { AvatarImage } from './AvatarImage';
import { ToothEmblem } from './ToothIllustration';

interface BookingConfirmationModalProps {
  appointment: Appointment;
  isRescheduled: boolean;
  onGoToAppointments: () => void;
  onGoHome: () => void;
}

export function BookingConfirmationModal({
  appointment,
  isRescheduled,
  onGoToAppointments,
  onGoHome,
}: BookingConfirmationModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      className="fixed inset-0 z-50 max-w-md mx-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-5"
    >
      <div className="w-full rounded-3xl bg-white p-6 shadow-2xl text-center">
        <div className="w-16 h-16 rounded-full bg-[#EAF7FA] text-[#25A4C0] flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-9 h-9" aria-hidden="true" />
        </div>

        <h2
          id="confirm-modal-title"
          className="text-xl font-extrabold text-[#1E293B] mb-1.5"
        >
          {isRescheduled ? 'تم تعديل موعدك بنجاح!' : 'تم تأكيد حجزك بنجاح!'}
        </h2>
        <p className="text-xs text-slate-500 mb-5">
          يسعدنا استقبالك في {CLINIC_INFO.shortName}. سيصلك تذكير تلقائي قبل 24 ساعة وقبل ساعتين من الموعد.
        </p>

        <div className="rounded-2xl bg-[#F0FAFC] border border-[#25A4C0]/20 py-3 px-4 mb-4">
          <p className="text-[11px] font-semibold text-slate-500 mb-0.5">
            رقم الحجز المرجعي
          </p>
          <p
            data-testid="booking-reference-number"
            className="text-lg font-extrabold text-[#1A7F96] tabular-nums"
          >
            {appointment.referenceNumber}
          </p>
        </div>

        <div className="rounded-2xl bg-[#F7FAFC] p-4 text-right space-y-2.5 text-xs mb-6">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">الطبيب</span>
            <span className="font-bold text-[#1E293B]">
              {appointment.doctorName}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">الخدمة</span>
            <span className="font-bold text-[#1E293B]">
              {appointment.service}
              {appointment.durationMinutes ? ` (${appointment.durationMinutes} د)` : ''}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">التاريخ</span>
            <span className="font-bold text-[#1E293B]">
              {appointment.dateLabel}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">الوقت</span>
            <span className="font-bold text-[#1A7F96] tabular-nums">
              {appointment.timeSlot}
            </span>
          </div>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onGoToAppointments}
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-l from-[#1A7F96] to-[#25A4C0] hover:from-[#166E82] hover:to-[#1E92AC] text-white text-sm font-bold shadow-md shadow-[#25A4C0]/25 transition-all cursor-pointer"
          >
            عرض في مواعيدي
          </button>
          <button
            type="button"
            onClick={onGoHome}
            className="w-full min-h-[44px] rounded-2xl bg-[#F7FAFC] hover:bg-slate-100 text-[#1E293B] text-sm font-bold transition-colors cursor-pointer"
          >
            العودة للرئيسية
          </button>
        </div>
      </div>
    </div>
  );
}

interface AppointmentTicketModalProps {
  appointment: Appointment;
  clinicSettings?: ClinicSettings;
  onClose: () => void;
  onReschedule: (appointment: Appointment) => void;
  onCancelAppointment: (appointment: Appointment) => void;
}

export function AppointmentTicketModal({
  appointment,
  clinicSettings,
  onClose,
  onReschedule,
  onCancelAppointment,
}: AppointmentTicketModalProps) {
  const statusMap = {
    pending: {
      label: 'بانتظار الاعتماد',
      icon: Clock,
      textClass: 'text-amber-700',
      bgClass: 'bg-amber-50',
    },
    confirmed: {
      label: 'موعد مؤكد',
      icon: CheckCircle2,
      textClass: 'text-emerald-700',
      bgClass: 'bg-emerald-50',
    },
    checked_in: {
      label: 'وصل المريض للعيادة',
      icon: CheckCircle2,
      textClass: 'text-sky-700',
      bgClass: 'bg-sky-50',
    },
    in_progress: {
      label: 'قيد الفحص والعلاج',
      icon: Stethoscope,
      textClass: 'text-[#1A7F96]',
      bgClass: 'bg-teal-50',
    },
    completed: {
      label: 'زيارة مكتملة',
      icon: CheckCircle2,
      textClass: 'text-[#1A7F96]',
      bgClass: 'bg-[#EAF7FA]',
    },
    cancelled: {
      label: 'موعد ملغى',
      icon: XCircle,
      textClass: 'text-rose-700',
      bgClass: 'bg-rose-50',
    },
    no_show: {
      label: 'لم يحضر للموعد',
      icon: XCircle,
      textClass: 'text-slate-600',
      bgClass: 'bg-slate-100',
    },
  } as const;

  const statusInfo = statusMap[appointment.status] || statusMap.confirmed;
  const StatusIcon = statusInfo.icon;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ticket-modal-title"
      className="fixed inset-0 z-50 max-w-md mx-auto bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
    >
      <div className="w-full rounded-3xl bg-white overflow-hidden shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="bg-gradient-to-l from-[#1A7F96] to-[#35B8D4] px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-white/18 flex items-center justify-center">
              <ToothEmblem className="w-5 h-5" variant="white" />
            </span>
            <div>
              <h2 id="ticket-modal-title" className="text-sm font-extrabold">
                تذكرة الموعد الطبي
              </h2>
              <p className="text-[11px] text-white/85">
                {clinicSettings?.clinicName || CLINIC_INFO.shortName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق تفاصيل التذكرة"
            className="min-w-[40px] min-h-[40px] rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-dashed border-slate-200">
            <div>
              <p className="text-[11px] text-slate-400">رقم الحجز</p>
              <p className="text-base font-extrabold text-[#1E293B] tabular-nums">
                {appointment.referenceNumber}
              </p>
            </div>
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold ${statusInfo.bgClass} ${statusInfo.textClass}`}
            >
              <StatusIcon className="w-4 h-4" aria-hidden="true" />
              <span>{statusInfo.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <AvatarImage
              src={appointment.doctorAvatar}
              alt={appointment.doctorName}
              className="w-16 h-16 rounded-2xl"
              fallbackText="د"
            />
            <div className="min-w-0">
              <h3 className="text-base font-extrabold text-[#1E293B] truncate">
                {appointment.doctorName}
              </h3>
              <p className="text-xs text-[#25A4C0] font-semibold mt-0.5">
                {appointment.doctorSpecialty}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#F7FAFC] p-4 space-y-3 text-xs">
            <div className="flex items-center gap-2.5 text-[#1E293B]">
              <Stethoscope className="w-4 h-4 text-[#25A4C0] shrink-0" aria-hidden="true" />
              <span className="text-slate-500">الخدمة:</span>
              <span className="font-bold">
                {appointment.service}
                {appointment.durationMinutes ? ` (${appointment.durationMinutes} دقيقة)` : ''}
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-[#1E293B]">
              <Calendar className="w-4 h-4 text-[#25A4C0] shrink-0" aria-hidden="true" />
              <span className="text-slate-500">التاريخ:</span>
              <span className="font-bold">{appointment.dateLabel}</span>
            </div>
            <div className="flex items-center gap-2.5 text-[#1E293B]">
              <Clock className="w-4 h-4 text-[#25A4C0] shrink-0" aria-hidden="true" />
              <span className="text-slate-500">الوقت:</span>
              <span className="font-bold tabular-nums">{appointment.timeSlot}</span>
            </div>
            {appointment.notes && (
              <div className="flex items-start gap-2.5 text-[#1E293B] pt-1 border-t border-slate-200/70">
                <FileText className="w-4 h-4 text-[#25A4C0] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="text-slate-500">ملاحظاتك: </span>
                  <span className="font-semibold leading-relaxed">
                    {appointment.notes}
                  </span>
                </div>
              </div>
            )}
            {appointment.visitNotes && (
              <div className="flex items-start gap-2.5 text-[#1E293B] pt-1 border-t border-slate-200/70">
                <FileText className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="text-slate-500">ملاحظات الطبيب: </span>
                  <span className="font-semibold leading-relaxed">
                    {appointment.visitNotes}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2 text-xs text-slate-600 px-1">
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#25A4C0] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{clinicSettings?.address || CLINIC_INFO.address}</span>
            </div>
            <div className="flex items-center gap-2 tabular-nums">
              <Phone className="w-4 h-4 text-[#25A4C0] shrink-0" aria-hidden="true" />
              <span dir="ltr">{clinicSettings?.phone || CLINIC_INFO.phone}</span>
            </div>
          </div>

          {appointment.status === 'confirmed' || appointment.status === 'pending' ? (
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onReschedule(appointment);
                }}
                className="min-h-[46px] rounded-xl bg-[#25A4C0] hover:bg-[#1A7F96] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                إعادة جدولة
              </button>
              <button
                type="button"
                onClick={() => {
                  onCancelAppointment(appointment);
                  onClose();
                }}
                className="min-h-[46px] rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors cursor-pointer"
              >
                إلغاء الموعد
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[46px] rounded-xl bg-[#F7FAFC] hover:bg-slate-100 text-[#1E293B] text-xs font-bold transition-colors cursor-pointer"
            >
              إغلاق
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface QuickBookSheetProps {
  doctors: Doctor[];
  onSelectDoctor: (doctor: Doctor) => void;
  onClose: () => void;
}

export function QuickBookSheet({
  doctors,
  onSelectDoctor,
  onClose,
}: QuickBookSheetProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-book-title"
      className="fixed inset-0 z-50 max-w-md mx-auto bg-slate-900/45 backdrop-blur-xs flex items-end justify-center"
    >
      <div className="w-full rounded-t-3xl bg-white px-5 pt-3 pb-6 shadow-2xl max-h-[82vh] overflow-y-auto">
        <div
          className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto mb-4"
          aria-hidden="true"
        />

        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 id="quick-book-title" className="text-base font-extrabold text-[#1E293B]">
              حجز موعد سريع
            </h2>
            <p className="text-xs text-slate-500">
              اختر الطبيب للانتقال فوراً إلى جدول المواعيد المتاحة
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الحجز السريع"
            className="min-w-[40px] min-h-[40px] rounded-xl bg-[#F7FAFC] text-slate-500 hover:text-[#1E293B] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-2.5">
          {doctors
            .filter((d) => d.active !== false)
            .map((doctor) => (
              <button
                key={doctor.id}
                type="button"
                onClick={() => onSelectDoctor(doctor)}
                className="w-full text-right rounded-2xl bg-[#F7FAFC] hover:bg-[#EAF7FA] p-3 flex items-center gap-3.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25A4C0] cursor-pointer"
              >
                <AvatarImage
                  src={doctor.avatar}
                  alt={doctor.name}
                  className="w-14 h-14 rounded-2xl"
                  fallbackText="د"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold text-[#1E293B] truncate">
                    {doctor.name}
                  </p>
                  <p className="text-xs text-[#1A7F96] font-semibold truncate">
                    {doctor.specialty}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                    {doctor.services.join(' · ')}
                  </p>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-white text-[#1A7F96] text-xs font-bold shadow-2xs shrink-0">
                  اختر
                </span>
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}
