import {
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  History,
  MapPin,
  Palmtree,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  AuditLog,
  ClinicSettings,
  Doctor,
  ReceptionRequest,
} from '../../types/clinic';
import { formatRelativeArabicTime } from '../../services/clinicService';
import { formatMinutesToArabicTime } from '../../utils/schedulingEngine';
import { formatArabicFullDate } from '../../utils/doctorCalendarLogic';

const DAYS_CATALOG = [
  { id: 6, label: 'السبت' },
  { id: 0, label: 'الأحد' },
  { id: 1, label: 'الاثنين' },
  { id: 2, label: 'الثلاثاء' },
  { id: 3, label: 'الأربعاء' },
  { id: 4, label: 'الخميس' },
  { id: 5, label: 'الجمعة' },
];

export function DoctorReceptionRequestsPanel({
  requests,
}: {
  requests: ReceptionRequest[];
}) {
  return (
    <section className="rounded-2xl bg-white border border-slate-100 shadow-xs p-5 space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-sm font-extrabold text-[#1E293B] flex items-center gap-2">
            <Send className="w-4 h-4 text-[#25A4C0]" />
            <span>طلبات إعادة الجدولة والإلغاء المرسلة للاستقبال</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            تُراجع طلبات تعديل أو إلغاء المواعيد من قبل فريق الاستقبال لضمان إبلاغ المريض وإدارة قائمة الانتظار.
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-xl bg-[#EAF7FA] text-[#1A7F96] text-xs font-extrabold tabular-nums">
          {requests.length} طلب
        </span>
      </div>

      {requests.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400 space-y-1.5">
          <CalendarClock className="w-8 h-8 mx-auto text-slate-300" />
          <p className="font-bold text-slate-500">لا توجد طلبات مرسلة للاستقبال حالياً</p>
          <p>يمكنك إرسال طلب إعادة جدولة أو إلغاء مباشرة من بطاقة أي موعد نشط.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((req) => (
            <article
              key={req.id}
              className="rounded-2xl bg-[#F7FAFC] border border-slate-200/70 p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${
                        req.requestType === 'cancel'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200/80'
                          : 'bg-sky-50 text-sky-700 border border-sky-200/80'
                      }`}
                    >
                      {req.requestType === 'cancel'
                        ? 'طلب إلغاء موعد'
                        : 'طلب إعادة جدولة'}
                    </span>
                    <span className="text-xs font-extrabold text-[#1E293B]">
                      المراجع: {req.patientName}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {formatRelativeArabicTime(req.createdAt)}
                  </p>
                </div>

                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-extrabold ${
                    req.status === 'approved'
                      ? 'bg-emerald-50 text-emerald-700'
                      : req.status === 'rejected'
                      ? 'bg-rose-50 text-rose-700'
                      : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  {req.status === 'approved' && <CheckCircle2 className="w-3.5 h-3.5" />}
                  {req.status === 'rejected' && <XCircle className="w-3.5 h-3.5" />}
                  {req.status === 'pending' && <Clock className="w-3.5 h-3.5" />}
                  <span>
                    {req.status === 'approved'
                      ? 'تمت الموافقة'
                      : req.status === 'rejected'
                      ? 'مرفوض'
                      : 'قيد مراجعة الاستقبال'}
                  </span>
                </span>
              </div>

              <p className="text-xs text-slate-700 bg-white rounded-xl p-3 border border-slate-100">
                <span className="font-extrabold text-[#1E293B]">السبب: </span>
                {req.reason}
              </p>

              {(req.proposedDateISO || req.proposedTimeSlot) && (
                <p className="text-[11px] font-bold text-[#1A7F96]">
                  الموعد البديل المقترح:{' '}
                  {req.proposedDateISO ? formatArabicFullDate(req.proposedDateISO) : ''}{' '}
                  {req.proposedTimeSlot ? `— ${req.proposedTimeSlot}` : ''}
                </p>
              )}

              {req.adminResponse && (
                <div className="rounded-xl bg-[#EAF7FA] px-3 py-2 text-xs text-[#1A7F96]">
                  <span className="font-extrabold">رد الاستقبال: </span>
                  {req.adminResponse}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function DoctorScheduleHolidaysPanel({
  doctor,
  clinicSettings,
}: {
  doctor: Doctor;
  clinicSettings: ClinicSettings;
}) {
  const doctorWorkingDays =
    doctor.workingDays && doctor.workingDays.length > 0
      ? doctor.workingDays
      : clinicSettings.workingDays;

  const sortedHolidays = [...clinicSettings.holidays].sort();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Working Hours & Personal Working Days */}
      <section className="lg:col-span-7 rounded-2xl bg-white border border-slate-100 shadow-xs p-5 space-y-5">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-sm font-extrabold text-[#1E293B] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#25A4C0]" />
            <span>ساعات الدوام وجدول التوفر الأسبوعي</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            يُدار جدول الدوام مركزياً من إدارة العيادة وينعكس فورياً على الحجز الإلكتروني.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-[#F7FAFC] p-3.5 border border-slate-100">
            <p className="text-[11px] text-slate-500 font-semibold">ساعات الدوام</p>
            <p className="text-sm font-extrabold text-[#1E293B] mt-1 tabular-nums">
              {formatMinutesToArabicTime(clinicSettings.workStartMinutes)} –{' '}
              {formatMinutesToArabicTime(clinicSettings.workEndMinutes)}
            </p>
          </div>
          <div className="rounded-xl bg-[#F7FAFC] p-3.5 border border-slate-100">
            <p className="text-[11px] text-slate-500 font-semibold">الفاصل الزمني</p>
            <p className="text-sm font-extrabold text-[#1A7F96] mt-1 tabular-nums">
              كل {clinicSettings.slotIntervalMinutes} دقيقة
            </p>
          </div>
          <div className="rounded-xl bg-[#F7FAFC] p-3.5 border border-slate-100">
            <p className="text-[11px] text-slate-500 font-semibold">العيادة / الغرفة</p>
            <p className="text-sm font-extrabold text-[#1E293B] mt-1 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#25A4C0]" />
              <span>{doctor.clinicRoom}</span>
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-xs font-extrabold text-[#1E293B]">أيام العمل المعتمدة</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {DAYS_CATALOG.map((day) => {
              const isClinicOpen = clinicSettings.workingDays.includes(day.id);
              const isDoctorActive =
                isClinicOpen && doctorWorkingDays.includes(day.id);
              return (
                <div
                  key={day.id}
                  className={`rounded-xl p-3 border text-center space-y-1 ${
                    isDoctorActive
                      ? 'bg-[#EAF7FA]/70 border-[#25A4C0]/40 text-[#1A7F96]'
                      : 'bg-slate-50 border-slate-200/60 text-slate-400'
                  }`}
                >
                  <p className="text-xs font-extrabold">{day.label}</p>
                  <p className="text-[10px] font-bold">
                    {isDoctorActive ? 'متاح للحجز' : 'إجازة أسبوعية'}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-extrabold text-[#1E293B]">
            الخدمات السريرية المرتبطة بملفك
          </h3>
          <div className="flex flex-wrap gap-2">
            {doctor.services.map((srv) => (
              <span
                key={srv}
                className="px-3 py-1.5 rounded-xl bg-[#F7FAFC] border border-slate-200/80 text-xs font-bold text-[#1E293B]"
              >
                {srv}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Approved Clinic Holidays */}
      <section className="lg:col-span-5 rounded-2xl bg-white border border-slate-100 shadow-xs p-5 space-y-4">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-sm font-extrabold text-[#1E293B] flex items-center gap-2">
            <Palmtree className="w-4 h-4 text-amber-500" />
            <span>العطل والإجازات المعتمدة</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            تُغلق هذه التواريخ تلقائياً في نظام الحجز الذكي.
          </p>
        </div>

        {sortedHolidays.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            لا توجد عطل رسمية مسجلة حالياً في جدول العيادة.
          </div>
        ) : (
          <div className="space-y-2">
            {sortedHolidays.map((dateISO) => (
              <div
                key={dateISO}
                className="rounded-xl bg-amber-50/60 border border-amber-200/70 px-3.5 py-3 flex items-center justify-between gap-2"
              >
                <span className="text-xs font-extrabold text-amber-900">
                  {formatArabicFullDate(dateISO)}
                </span>
                <span className="text-[11px] font-bold text-amber-700 tabular-nums">
                  {dateISO}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

const ACTION_LABELS: Record<string, string> = {
  appointment_booked: 'إنشاء حجز جديد',
  appointment_rescheduled: 'إعادة جدولة موعد',
  appointment_cancelled: 'إلغاء موعد',
  status_change: 'تغيير حالة الموعد',
  clinical_notes_updated: 'تحديث الملاحظات السريرية',
  medical_record_created: 'توثيق سجل طبي جديد',
  medical_record_updated: 'تحديث سجل طبي',
  reception_cancel_requested: 'طلب إلغاء للاستقبال',
  reception_reschedule_requested: 'طلب إعادة جدولة للاستقبال',
  reception_request_approved: 'موافقة الاستقبال على الطلب',
  reception_request_rejected: 'رفض الاستقبال للطلب',
};

export function DoctorAuditTrailPanel({ logs }: { logs: AuditLog[] }) {
  return (
    <section className="rounded-2xl bg-white border border-slate-100 shadow-xs p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-sm font-extrabold text-[#1E293B] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#25A4C0]" />
            <span>سجل التدقيق الطبي وحركة المواعيد (غير قابل للتعديل)</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            توثيق آمن وتلقائي لكل تغيير في حالة المواعيد أو تعديل في السجلات الطبية الخاصة بمرضاك.
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-xl bg-[#EAF7FA] text-[#1A7F96] text-xs font-extrabold tabular-nums">
          {logs.length} عملية موثقة
        </span>
      </div>

      {logs.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400 space-y-1.5">
          <History className="w-8 h-8 mx-auto text-slate-300" />
          <p className="font-bold text-slate-500">لا توجد عمليات مسجلة بعد</p>
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[540px] overflow-y-auto pl-1">
          {logs.map((log) => (
            <div
              key={log.id}
              className="rounded-xl bg-[#F7FAFC] border border-slate-200/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[10px] font-extrabold text-[#1A7F96]">
                    <FileText className="w-3 h-3" />
                    {ACTION_LABELS[log.action] || log.action}
                  </span>
                  <span className="text-xs font-extrabold text-[#1E293B]">
                    {log.actorName}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">
                    (
                    {log.actorRole === 'doctor'
                      ? 'طبيب'
                      : log.actorRole === 'admin'
                      ? 'إدارة/استقبال'
                      : 'مراجع'}
                    )
                  </span>
                </div>
                {log.details && (
                  <p className="text-xs text-slate-600">{log.details}</p>
                )}
              </div>
              <div className="text-[10px] font-bold text-slate-400 shrink-0 tabular-nums text-left">
                <p>{formatRelativeArabicTime(log.createdAt)}</p>
                <p className="text-[9px]">{log.createdAt.slice(0, 16).replace('T', ' ')}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
