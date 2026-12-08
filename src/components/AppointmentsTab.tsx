import { useState } from 'react';
import {
  BellRing,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  RefreshCw,
  Star,
  XCircle,
} from 'lucide-react';
import type { Appointment, Doctor, WaitlistEntry } from '../types/clinic';
import {
  formatDateISO,
  sortAppointmentsChronologically,
} from '../utils/bookingLogic';
import { APPOINTMENT_STATUS_META } from '../utils/doctorCalendarLogic';
import { AvatarImage } from './AvatarImage';

interface AppointmentsTabProps {
  appointments: Appointment[];
  waitlist: WaitlistEntry[];
  doctors: Doctor[];
  onViewDetails: (appointment: Appointment) => void;
  onReschedule: (appointment: Appointment) => void;
  onCancelAppointment: (appointment: Appointment) => void;
  onRateAppointment: (appointment: Appointment) => void;
  onBookFromWaitlist: (entry: WaitlistEntry) => void;
  onCancelWaitlist: (waitlistId: string) => void;
  onQuickBook: () => void;
  onBookDoctorAgain: (doctor: Doctor) => void;
}

export function AppointmentsTab({
  appointments,
  waitlist,
  doctors,
  onViewDetails,
  onReschedule,
  onCancelAppointment,
  onRateAppointment,
  onBookFromWaitlist,
  onCancelWaitlist,
  onQuickBook,
  onBookDoctorAgain,
}: AppointmentsTabProps) {
  const [activeSubTab, setActiveSubTab] = useState<'upcoming' | 'past' | 'waitlist'>(
    'upcoming'
  );
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);

  const todayISO = formatDateISO(new Date());

  const upcomingAppointments = sortAppointmentsChronologically(
    appointments.filter(
      (a) =>
        (a.status === 'confirmed' ||
          a.status === 'pending' ||
          a.status === 'checked_in' ||
          a.status === 'in_progress') &&
        a.dateISO >= todayISO
    )
  );

  const pastAppointments = sortAppointmentsChronologically(
    appointments.filter(
      (a) =>
        a.status === 'completed' ||
        a.status === 'cancelled' ||
        a.status === 'no_show' ||
        a.dateISO < todayISO
    )
  ).reverse();

  const activeWaitlist = waitlist.filter(
    (w) => w.status === 'waiting' || w.status === 'notified'
  );

  const displayedList =
    activeSubTab === 'upcoming' ? upcomingAppointments : pastAppointments;

  return (
    <div className="pb-28 px-4 pt-5 space-y-5">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-[#1E293B]">مواعيدي</h1>
          <p className="text-xs text-slate-500">
            تابع حجوزاتك القادمة، قائمة الانتظار، وسجل زياراتك الطبية
          </p>
        </div>

        <button
          type="button"
          onClick={onQuickBook}
          className="min-h-[42px] px-3.5 rounded-xl bg-[#25A4C0] hover:bg-[#1A7F96] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors whitespace-nowrap cursor-pointer"
        >
          <CalendarPlus className="w-4 h-4" aria-hidden="true" />
          <span>حجز جديد</span>
        </button>
      </header>

      {/* 3-Tab Segmented Switcher */}
      <div
        role="tablist"
        aria-label="تصنيف المواعيد"
        className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-white shadow-[0_2px_10px_rgba(15,23,42,0.04)] border border-slate-100"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'upcoming'}
          onClick={() => {
            setActiveSubTab('upcoming');
            setConfirmCancelId(null);
          }}
          className={`min-h-[42px] rounded-xl text-xs font-bold transition-all tabular-nums cursor-pointer ${
            activeSubTab === 'upcoming'
              ? 'bg-[#25A4C0] text-white shadow-xs'
              : 'text-slate-600 hover:text-[#1E293B]'
          }`}
        >
          القادمة ({upcomingAppointments.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'waitlist'}
          onClick={() => {
            setActiveSubTab('waitlist');
            setConfirmCancelId(null);
          }}
          className={`min-h-[42px] rounded-xl text-xs font-bold transition-all tabular-nums cursor-pointer ${
            activeSubTab === 'waitlist'
              ? 'bg-[#25A4C0] text-white shadow-xs'
              : 'text-slate-600 hover:text-[#1E293B]'
          }`}
        >
          الانتظار ({activeWaitlist.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'past'}
          onClick={() => {
            setActiveSubTab('past');
            setConfirmCancelId(null);
          }}
          className={`min-h-[42px] rounded-xl text-xs font-bold transition-all tabular-nums cursor-pointer ${
            activeSubTab === 'past'
              ? 'bg-[#25A4C0] text-white shadow-xs'
              : 'text-slate-600 hover:text-[#1E293B]'
          }`}
        >
          السابقة ({pastAppointments.length})
        </button>
      </div>

      {/* Waitlist Tab */}
      {activeSubTab === 'waitlist' ? (
        activeWaitlist.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center border border-slate-100 shadow-xs">
            <div className="w-14 h-14 rounded-2xl bg-[#EAF7FA] text-[#25A4C0] flex items-center justify-center mx-auto mb-3">
              <BellRing className="w-7 h-7" />
            </div>
            <h2 className="text-sm font-extrabold text-[#1E293B] mb-1">
              قائمة الانتظار فارغة
            </h2>
            <p className="text-xs text-slate-500">
              عندما تكون مواعيد طبيبك ممتلئة في يوم محدد يمكنك الانضمام لقائمة الانتظار وسننبهك فور توفر وقت شاغر.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {activeWaitlist.map((entry) => (
              <article
                key={entry.id}
                className={`rounded-2xl bg-white p-4 border shadow-xs space-y-3 ${
                  entry.status === 'notified'
                    ? 'border-emerald-300 bg-emerald-50/30'
                    : 'border-slate-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#1E293B]">
                      {entry.doctorName}
                    </h3>
                    <p className="text-xs font-semibold text-[#1A7F96]">
                      {entry.serviceName} · {entry.dateLabel}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                      entry.status === 'notified'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {entry.status === 'notified' ? 'توفّر موعد متاح!' : 'في الانتظار'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onBookFromWaitlist(entry)}
                    className="min-h-[40px] rounded-xl bg-[#25A4C0] hover:bg-[#1A7F96] text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    {entry.status === 'notified' ? 'احجز الآن' : 'فحص التوافر'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onCancelWaitlist(entry.id)}
                    className="min-h-[40px] rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors cursor-pointer"
                  >
                    مغادرة القائمة
                  </button>
                </div>
              </article>
            ))}
          </div>
        )
      ) : displayedList.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center border border-slate-100 shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-[#EAF7FA] text-[#25A4C0] flex items-center justify-center mx-auto mb-3">
            <Calendar className="w-7 h-7" aria-hidden="true" />
          </div>
          <h2 className="text-sm font-extrabold text-[#1E293B] mb-1">
            {activeSubTab === 'upcoming'
              ? 'لا توجد مواعيد قادمة حالياً'
              : 'لا توجد زيارات سابقة مسجلة'}
          </h2>
          <p className="text-xs text-slate-500 mb-5">
            {activeSubTab === 'upcoming'
              ? 'يمكنك اختيار طبيب الأسنان المناسب وحجز موعدك بسهولة.'
              : 'ستظهر هنا مواعيدك المكتملة أو الملغاة للرجوع إليها في أي وقت.'}
          </p>
          {activeSubTab === 'upcoming' && (
            <button
              type="button"
              onClick={onQuickBook}
              className="min-h-[44px] px-5 rounded-xl bg-[#25A4C0] hover:bg-[#1A7F96] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              احجز موعداً الآن
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3.5" data-testid="appointments-list">
          {displayedList.map((appt) => {
            const isConfirmingCancel = confirmCancelId === appt.id;
            const doctorObj = doctors.find((d) => d.id === appt.doctorId);

            return (
              <article
                key={appt.id}
                className="rounded-2xl bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.05)] border border-slate-100 space-y-3.5"
              >
                <div className="flex items-start gap-3">
                  <AvatarImage
                    src={appt.doctorAvatar}
                    alt={appt.doctorName}
                    className="w-14 h-14 rounded-2xl"
                    fallbackText="د"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-extrabold text-[#1E293B] truncate">
                        {appt.doctorName}
                      </h2>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold shrink-0 ${
                          appt.status === 'confirmed'
                            ? 'text-emerald-700'
                            : appt.status === 'pending'
                            ? 'text-amber-600'
                            : appt.status === 'checked_in'
                            ? 'text-sky-700'
                            : appt.status === 'in_progress' || appt.status === 'completed'
                            ? 'text-[#1A7F96]'
                            : appt.status === 'no_show'
                            ? 'text-slate-500'
                            : 'text-rose-600'
                        }`}
                      >
                        {appt.status === 'cancelled' || appt.status === 'no_show' ? (
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {APPOINTMENT_STATUS_META[appt.status]?.labelAr || appt.status}
                        </span>
                      </span>
                    </div>

                    <p className="text-xs text-[#25A4C0] font-semibold mt-0.5 truncate">
                      {appt.service}
                      {appt.durationMinutes ? ` (${appt.durationMinutes} د)` : ''}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                      رقم الحجز: {appt.referenceNumber}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-[#F7FAFC] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-[#1E293B]">
                  <span className="flex items-center gap-1.5 truncate">
                    <Calendar className="w-4 h-4 text-[#25A4C0] shrink-0" aria-hidden="true" />
                    <span className="truncate">{appt.dateLabel}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0 tabular-nums">
                    <Clock className="w-4 h-4 text-[#25A4C0] shrink-0" aria-hidden="true" />
                    <span>{appt.timeSlot}</span>
                  </span>
                </div>

                {appt.visitNotes && (
                  <div className="rounded-xl bg-teal-50/70 border border-teal-100 p-3 text-xs text-slate-700">
                    <span className="font-extrabold text-[#1A7F96]">ملاحظات الطبيب: </span>
                    <span>{appt.visitNotes}</span>
                  </div>
                )}

                {isConfirmingCancel ? (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 space-y-2.5">
                    <p className="text-xs font-bold text-rose-800">
                      هل أنت متأكد من إلغاء هذا الموعد وتحرير الوقت؟
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onCancelAppointment(appt);
                          setConfirmCancelId(null);
                        }}
                        className="min-h-[40px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        نعم، إلغاء الموعد
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(null)}
                        className="min-h-[40px] rounded-xl bg-white border border-slate-200 text-[#1E293B] text-xs font-bold transition-colors cursor-pointer"
                      >
                        تراجع
                      </button>
                    </div>
                  </div>
                ) : appt.status === 'confirmed' || appt.status === 'pending' ? (
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => onViewDetails(appt)}
                      className="min-h-[42px] rounded-xl bg-[#EAF7FA] hover:bg-[#D7F0F7] text-[#1A7F96] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      التفاصيل
                    </button>
                    <button
                      type="button"
                      onClick={() => onReschedule(appt)}
                      className="min-h-[42px] rounded-xl bg-[#25A4C0] hover:bg-[#1A7F96] text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      إعادة جدولة
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmCancelId(appt.id)}
                      className="min-h-[42px] rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onViewDetails(appt)}
                      className="flex-1 min-h-[42px] rounded-xl bg-[#F7FAFC] hover:bg-slate-100 text-[#1E293B] text-xs font-bold transition-colors cursor-pointer"
                    >
                      عرض التذكرة
                    </button>
                    {appt.status === 'completed' && !appt.reviewed && (
                      <button
                        type="button"
                        onClick={() => onRateAppointment(appt)}
                        className="flex-1 min-h-[42px] rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                      >
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                        <span>تقييم الطبيب</span>
                      </button>
                    )}
                    {doctorObj && (
                      <button
                        type="button"
                        onClick={() => onBookDoctorAgain(doctorObj)}
                        className="flex-1 min-h-[42px] rounded-xl bg-[#EAF7FA] hover:bg-[#25A4C0] text-[#1A7F96] hover:text-white text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>احجز مجدداً</span>
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
