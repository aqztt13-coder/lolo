import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BellRing,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../../firebase';
import type {
  Appointment,
  ChatMessage,
  ChatThread,
  ClinicSettings,
  DentalService,
  Doctor,
  MedicalRecord,
  ReceptionRequest,
  SlotLock,
  UserProfile,
  UserRole,
  WaitlistEntry,
} from '../../types/clinic';
import {
  cancelAppointmentAtomically,
  markChatThreadRead,
  rescheduleAppointmentAtomically,
  resolveReceptionRequestAdmin,
  sendChatMessage,
  timestampToISO,
  updateAppointmentStatusAndNotes,
  updateUserRoleAdmin,
} from '../../services/clinicService';
import { computeRealTimeSlots } from '../../utils/schedulingEngine';
import { generateUpcomingDays } from '../../utils/bookingLogic';
import { APPOINTMENT_STATUS_META } from '../../utils/doctorCalendarLogic';

// ==================== Reports & Analytics Panel ====================

export function AdminAnalyticsPanel({
  appointments,
  waitlist,
  doctors,
  services,
  patients,
  onExportBackup,
}: {
  appointments: Appointment[];
  waitlist: WaitlistEntry[];
  doctors: Doctor[];
  services: DentalService[];
  patients: UserProfile[];
  onExportBackup: () => void;
}) {
  const totalCount = appointments.length;
  const completedCount = appointments.filter((a) => a.status === 'completed').length;
  const confirmedCount = appointments.filter(
    (a) =>
      a.status === 'confirmed' ||
      a.status === 'pending' ||
      a.status === 'checked_in' ||
      a.status === 'in_progress'
  ).length;
  const cancelledCount = appointments.filter(
    (a) => a.status === 'cancelled' || a.status === 'no_show'
  ).length;
  const waitingCount = waitlist.filter((w) => w.status === 'waiting').length;

  const serviceBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const appt of appointments) {
      if (appt.status === 'cancelled') continue;
      const key = appt.serviceName || appt.service;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [appointments]);

  const maxServiceCount = Math.max(1, serviceBreakdown[0]?.count ?? 1);

  const estimatedRevenue = useMemo(() => {
    const priceMap = new Map(services.map((s) => [s.name, s.priceValue]));
    return appointments
      .filter((a) => a.status === 'completed' || a.status === 'confirmed')
      .reduce((sum, a) => sum + (priceMap.get(a.serviceName || a.service) ?? 50000), 0);
  }, [appointments, services]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#1E293B]">
            التقارير والتحليلات والنسخ الاحتياطي
          </h2>
          <p className="text-xs text-slate-500">
            نظرة فورية على أداء العيادة، الزيارات المكتملة، الإلغاءات، والخدمات الأكثر طلباً
          </p>
        </div>

        <button
          type="button"
          onClick={onExportBackup}
          className="min-h-[42px] px-4 rounded-xl bg-gradient-to-l from-[#1A7F96] to-[#25A4C0] text-white text-xs font-bold flex items-center gap-2 shadow-xs cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>تصدير نسخة احتياطية (JSON)</span>
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        {[
          {
            label: 'إجمالي المواعيد',
            value: totalCount,
            sub: `${confirmedCount} قادمة نشطة`,
            accent: 'text-[#1A7F96] bg-[#EAF7FA]',
          },
          {
            label: 'الزيارات المكتملة',
            value: completedCount,
            sub:
              totalCount > 0
                ? `${Math.round((completedCount / totalCount) * 100)}% نسبة الإنجاز`
                : '0%',
            accent: 'text-emerald-700 bg-emerald-50',
          },
          {
            label: 'المواعيد الملغاة',
            value: cancelledCount,
            sub:
              totalCount > 0
                ? `${Math.round((cancelledCount / totalCount) * 100)}% من الإجمالي`
                : '0%',
            accent: 'text-rose-700 bg-rose-50',
          },
          {
            label: 'قائمة الانتظار',
            value: waitingCount,
            sub: `${patients.length} مريض مسجل`,
            accent: 'text-amber-700 bg-amber-50',
          },
          {
            label: 'الإيرادات التقديرية',
            value: `${estimatedRevenue.toLocaleString('en-US')}`,
            sub: 'دينار عراقي (نشط + مكتمل)',
            accent: 'text-[#1A7F96] bg-[#F0FAFC]',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl bg-white p-4 border border-slate-100 shadow-xs"
          >
            <p className="text-xs font-bold text-slate-500">{kpi.label}</p>
            <p className="text-2xl font-extrabold text-[#1E293B] mt-1 tabular-nums">
              {kpi.value}
            </p>
            <span
              className={`inline-block mt-2 px-2 py-0.5 rounded-lg text-[10px] font-bold ${kpi.accent}`}
            >
              {kpi.sub}
            </span>
          </div>
        ))}
      </div>

      {/* Most Requested Services + Doctor Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-white p-5 border border-slate-100 shadow-xs space-y-4">
          <h3 className="text-sm font-extrabold text-[#1E293B] flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#25A4C0]" />
            <span>الخدمات الأكثر طلباً</span>
          </h3>

          {serviceBreakdown.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              ستظهر إحصائيات الخدمات تلقائياً مع تسجيل المواعيد.
            </p>
          ) : (
            <div className="space-y-3">
              {serviceBreakdown.map((item) => (
                <div key={item.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#1E293B]">{item.name}</span>
                    <span className="font-extrabold text-[#1A7F96] tabular-nums">
                      {item.count} موعد
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-l from-[#1A7F96] to-[#35B8D4]"
                      style={{ width: `${(item.count / maxServiceCount) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-100 shadow-xs space-y-4">
          <h3 className="text-sm font-extrabold text-[#1E293B] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#25A4C0]" />
            <span>أداء الأطباء حسب الحجوزات</span>
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500">
                  <th className="py-2 font-bold">الطبيب</th>
                  <th className="py-2 font-bold">القادمة</th>
                  <th className="py-2 font-bold">المكتملة</th>
                  <th className="py-2 font-bold">التقييم</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {doctors.map((d) => {
                  const docAppts = appointments.filter((a) => a.doctorId === d.id);
                  return (
                    <tr key={d.id}>
                      <td className="py-2.5 font-extrabold text-[#1E293B]">
                        {d.name}
                      </td>
                      <td className="py-2.5 font-bold text-[#1A7F96] tabular-nums">
                        {
                          docAppts.filter(
                            (a) => a.status === 'confirmed' || a.status === 'pending'
                          ).length
                        }
                      </td>
                      <td className="py-2.5 font-bold text-emerald-700 tabular-nums">
                        {docAppts.filter((a) => a.status === 'completed').length}
                      </td>
                      <td className="py-2.5 font-bold text-amber-600 tabular-nums">
                        {d.rating.toFixed(1)} ★
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

// ==================== Appointments Management Panel ====================

export function AdminAppointmentsPanel({
  appointments,
  waitlist,
  receptionRequests,
  doctors,
  services,
  settings,
  slotLocks,
  adminUid,
  adminName,
  onNotify,
}: {
  appointments: Appointment[];
  waitlist: WaitlistEntry[];
  receptionRequests: ReceptionRequest[];
  doctors: Doctor[];
  services: DentalService[];
  settings: ClinicSettings;
  slotLocks: SlotLock[];
  adminUid: string;
  adminName: string;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [doctorFilter, setDoctorFilter] = useState<string>('all');
  const [rescheduling, setRescheduling] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleStartMin, setRescheduleStartMin] = useState<number | null>(null);
  const [responseNotes, setResponseNotes] = useState<Record<string, string>>({});
  const [resolvingReqId, setResolvingReqId] = useState<string | null>(null);

  const upcomingDays = useMemo(() => generateUpcomingDays(new Date(), 10), []);

  const filtered = useMemo(() => {
    return appointments
      .filter((a) => {
        if (statusFilter !== 'all' && a.status !== statusFilter) return false;
        if (doctorFilter !== 'all' && a.doctorId !== doctorFilter) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          return (
            (a.patientName || '').toLowerCase().includes(q) ||
            a.doctorName.toLowerCase().includes(q) ||
            a.referenceNumber.toLowerCase().includes(q) ||
            (a.serviceName || a.service).toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.dateISO.localeCompare(a.dateISO));
  }, [appointments, statusFilter, doctorFilter, search]);

  const openRescheduleModal = (appt: Appointment) => {
    setRescheduling(appt);
    setRescheduleDate(appt.dateISO);
    setRescheduleStartMin(appt.startMinute ?? 960);
  };

  const rescheduleSlots = useMemo(() => {
    if (!rescheduling || !rescheduleDate) return [];
    const docObj = doctors.find((d) => d.id === rescheduling.doctorId);
    const lockedMins = slotLocks
      .filter(
        (l) =>
          l.doctorId === rescheduling.doctorId &&
          l.dateISO === rescheduleDate &&
          l.appointmentId !== rescheduling.id
      )
      .map((l) => l.blockMinute);
    return computeRealTimeSlots({
      doctorId: rescheduling.doctorId,
      dateISO: rescheduleDate,
      durationMinutes: rescheduling.durationMinutes || 30,
      config: settings,
      doctorWorkingDays: docObj?.workingDays,
      existingBookings: appointments.map((a) => ({
        appointmentId: a.id,
        doctorId: a.doctorId,
        dateISO: a.dateISO,
        startMinute: a.startMinute ?? 960,
        endMinute: a.endMinute ?? 990,
        status: a.status,
      })),
      lockedBlockMinutes: lockedMins,
      excludeAppointmentId: rescheduling.id,
    }).slots;
  }, [rescheduling, rescheduleDate, doctors, slotLocks, settings, appointments]);

  const handleConfirmReschedule = async () => {
    if (!rescheduling || rescheduleStartMin === null) return;
    const srv =
      services.find((s) => s.name === (rescheduling.serviceName || rescheduling.service)) ??
      services[0];
    const dayObj = upcomingDays.find((d) => d.dateISO === rescheduleDate);
    const docObj = doctors.find((d) => d.id === rescheduling.doctorId);
    try {
      await rescheduleAppointmentAtomically({
        appointment: rescheduling,
        newService: srv,
        newDateISO: rescheduleDate,
        newDateLabel: dayObj?.fullLabel || rescheduleDate,
        newStartMinute: rescheduleStartMin,
        newNotes: rescheduling.notes,
        settings,
        doctorWorkingDays: docObj?.workingDays,
        doctorUserUid: docObj?.doctorUserUid,
        actorUid: adminUid,
        actorName: adminName,
        actorRole: 'admin',
        existingBookings: appointments.map((a) => ({
          appointmentId: a.id,
          doctorId: a.doctorId,
          dateISO: a.dateISO,
          startMinute: a.startMinute ?? 960,
          endMinute: a.endMinute ?? 990,
          status: a.status,
        })),
        slotLocks,
      });
      onNotify('تم تعديل موعد المريض وإرسال إشعار التحديث للمريض والطبيب.');
      setRescheduling(null);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'تعذر تعديل الموعد.',
        'error'
      );
    }
  };

  const pendingDoctorRequests = receptionRequests.filter(
    (r) => r.status === 'pending'
  );

  const handleResolveDoctorRequest = async (
    req: ReceptionRequest,
    decision: 'approved' | 'rejected'
  ) => {
    setResolvingReqId(req.id);
    try {
      const docObj = doctors.find((d) => d.id === req.doctorId);
      const linkedAppt = appointments.find((a) => a.id === req.appointmentId);
      await resolveReceptionRequestAdmin({
        request: req,
        decision,
        adminResponse: responseNotes[req.id] || '',
        actorUid: adminUid,
        actorName: adminName,
        doctorUserUid: docObj?.doctorUserUid,
        linkedAppointment: linkedAppt,
        waitlistEntries: waitlist,
      });
      onNotify(
        decision === 'approved'
          ? req.requestType === 'cancel'
            ? 'تمت الموافقة على طلب الطبيب وإلغاء الموعد تلقائياً.'
            : 'تمت الموافقة على طلب إعادة الجدولة وإشعار الطبيب. يمكنك الآن اختيار الوقت الجديد.'
          : 'تم رفض طلب الطبيب وإرسال الإشعار.'
      );
      if (decision === 'approved' && req.requestType === 'reschedule' && linkedAppt) {
        openRescheduleModal(linkedAppt);
      }
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'تعذر معالجة طلب الطبيب.',
        'error'
      );
    } finally {
      setResolvingReqId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-extrabold text-[#1E293B]">إدارة المواعيد وطلبات الأطباء</h2>
        <p className="text-xs text-slate-500">
          اعتماد الحجوزات، التعديل، الإكمال، ومراجعة طلبات إعادة الجدولة والإلغاء الواردة من الأطباء
        </p>
      </div>

      {/* Incoming Doctor Requests to Reception */}
      {pendingDoctorRequests.length > 0 && (
        <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-amber-900 flex items-center gap-2">
              <BellRing className="w-4 h-4 text-amber-600" />
              <span>طلبات تعديل وإلغاء واردة من الأطباء ({pendingDoctorRequests.length})</span>
            </h3>
          </div>
          <div className="space-y-2.5">
            {pendingDoctorRequests.map((req) => (
              <div
                key={req.id}
                className="rounded-xl bg-white p-3.5 border border-amber-200/80 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${
                        req.requestType === 'cancel'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-sky-50 text-sky-700'
                      }`}
                    >
                      {req.requestType === 'cancel' ? 'طلب إلغاء' : 'طلب إعادة جدولة'}
                    </span>
                    <span className="font-extrabold text-[#1E293B]">{req.doctorName}</span>
                    <span className="text-slate-400">← المراجع: {req.patientName}</span>
                  </div>
                  {(req.proposedDateISO || req.proposedTimeSlot) && (
                    <span className="text-[11px] font-bold text-[#1A7F96]">
                      المقترح: {req.proposedDateISO} {req.proposedTimeSlot}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 bg-[#F7FAFC] rounded-lg p-2.5">
                  {req.reason}
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={responseNotes[req.id] || ''}
                    onChange={(e) =>
                      setResponseNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                    }
                    placeholder="رد أو ملاحظة للطبيب (اختياري)..."
                    className="flex-1 h-9 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs"
                  />
                  <button
                    type="button"
                    disabled={resolvingReqId === req.id}
                    onClick={() => void handleResolveDoctorRequest(req, 'approved')}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    موافقة وتنفيذ
                  </button>
                  <button
                    type="button"
                    disabled={resolvingReqId === req.id}
                    onClick={() => void handleResolveDoctorRequest(req, 'rejected')}
                    className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    رفض
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم المريض أو رقم الحجز..."
            className="w-full h-11 pr-10 pl-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-11 px-3.5 rounded-xl bg-white border border-slate-200 text-xs font-bold"
        >
          <option value="all">جميع الحالات</option>
          <option value="pending">قيد الاعتماد</option>
          <option value="confirmed">مؤكد</option>
          <option value="checked_in">وصل المريض</option>
          <option value="in_progress">قيد الفحص والعلاج</option>
          <option value="completed">مكتمل</option>
          <option value="cancelled">ملغى</option>
          <option value="no_show">لم يحضر</option>
        </select>
        <select
          value={doctorFilter}
          onChange={(e) => setDoctorFilter(e.target.value)}
          className="h-11 px-3.5 rounded-xl bg-white border border-slate-200 text-xs font-bold"
        >
          <option value="all">جميع الأطباء</option>
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </div>

      {/* Appointments Table / Cards */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center border border-slate-100 text-xs text-slate-500">
            لا توجد مواعيد مطابقة للبحث الحالي.
          </div>
        ) : (
          filtered.map((appt) => {
            const meta = APPOINTMENT_STATUS_META[appt.status];
            const docObj = doctors.find((d) => d.id === appt.doctorId);
            const isActiveAppt =
              appt.status === 'pending' ||
              appt.status === 'confirmed' ||
              appt.status === 'checked_in' ||
              appt.status === 'in_progress';
            return (
              <div
                key={appt.id}
                className="rounded-2xl bg-white p-4 border border-slate-100 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-[#1E293B]">
                      {appt.patientName || 'مراجع العيادة'}
                    </span>
                    <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                      ({appt.referenceNumber})
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${meta.badgeClass}`}
                    >
                      {meta.labelAr}
                    </span>
                  </div>

                  <p className="text-xs font-semibold text-[#1A7F96]">
                    {appt.doctorName} · {appt.serviceName || appt.service} (
                    {appt.durationMinutes || 30} دقيقة)
                  </p>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#25A4C0]" />
                      {appt.dateLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-[#25A4C0]" />
                      {appt.timeSlot}
                    </span>
                    {appt.promoCode && (
                      <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                        كود: {appt.promoCode}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {appt.status === 'pending' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await updateAppointmentStatusAndNotes({
                          appointment: appt,
                          status: 'confirmed',
                          actorUid: adminUid,
                          actorName: adminName,
                          actorRole: 'admin',
                          doctorUserUid: docObj?.doctorUserUid,
                        });
                        onNotify('تم اعتماد وتأكيد الموعد بنجاح.');
                      }}
                      className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>تأكيد</span>
                    </button>
                  )}

                  {isActiveAppt && (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          await updateAppointmentStatusAndNotes({
                            appointment: appt,
                            status: 'completed',
                            actorUid: adminUid,
                            actorName: adminName,
                            actorRole: 'admin',
                            doctorUserUid: docObj?.doctorUserUid,
                          });
                          onNotify('تم تسجيل الزيارة كمكتملة.');
                        }}
                        className="px-3 py-2 rounded-xl bg-[#EAF7FA] text-[#1A7F96] text-xs font-bold cursor-pointer"
                      >
                        إكمال الزيارة
                      </button>
                      <button
                        type="button"
                        onClick={() => openRescheduleModal(appt)}
                        className="px-3 py-2 rounded-xl bg-[#25A4C0] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>تعديل الموعد</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await cancelAppointmentAtomically({
                            appointment: appt,
                            actorRole: 'admin',
                            actorUid: adminUid,
                            actorName: adminName,
                            doctorUserUid: docObj?.doctorUserUid,
                            waitlistEntries: waitlist,
                          });
                          onNotify(
                            res.notifiedWaitlistPatient
                              ? `تم إلغاء الموعد وإشعار ${res.notifiedWaitlistPatient} من قائمة الانتظار تلقائياً!`
                              : 'تم إلغاء الموعد وتحرير الفترة الزمنية.'
                          );
                        }}
                        className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>إلغاء</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Waitlist Summary */}
      {waitlist.filter((w) => w.status === 'waiting' || w.status === 'notified').length >
        0 && (
        <div className="rounded-2xl bg-white p-5 border border-amber-200/80 space-y-3">
          <h3 className="text-sm font-extrabold text-[#1E293B] flex items-center gap-2">
            <BellRing className="w-4 h-4 text-amber-600" />
            <span>المرضى في قائمة الانتظار النشطة</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {waitlist
              .filter((w) => w.status === 'waiting' || w.status === 'notified')
              .map((w) => (
                <div
                  key={w.id}
                  className="rounded-xl bg-[#F7FAFC] p-3 text-xs flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-extrabold text-[#1E293B]">{w.patientName}</p>
                    <p className="text-slate-500">
                      {w.doctorName} · {w.serviceName} · {w.dateLabel}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-lg font-bold text-[10px] ${
                      w.status === 'notified'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {w.status === 'notified' ? 'تم التنبيه' : 'بانتظار شاغر'}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduling && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-extrabold text-[#1E293B]">
              تعديل موعد {rescheduling.patientName}
            </h3>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                اختر اليوم الجديد
              </label>
              <select
                value={rescheduleDate}
                onChange={(e) => {
                  setRescheduleDate(e.target.value);
                  setRescheduleStartMin(null);
                }}
                className="w-full h-11 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-bold"
              >
                {upcomingDays.map((d) => (
                  <option key={d.dateISO} value={d.dateISO}>
                    {d.fullLabel}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                الأوقات المتاحة
              </label>
              <div className="grid grid-cols-3 gap-2 max-h-44 overflow-y-auto">
                {rescheduleSlots.map((slot) => (
                  <button
                    key={slot.startMinute}
                    type="button"
                    disabled={!slot.available}
                    onClick={() => setRescheduleStartMin(slot.startMinute)}
                    className={`py-2 rounded-xl text-xs font-bold ${
                      !slot.available
                        ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        : rescheduleStartMin === slot.startMinute
                        ? 'bg-[#25A4C0] text-white'
                        : 'bg-[#F7FAFC] text-slate-700 border border-slate-200 cursor-pointer'
                    }`}
                  >
                    {slot.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                disabled={rescheduleStartMin === null}
                onClick={handleConfirmReschedule}
                className="flex-1 py-2.5 rounded-xl bg-[#25A4C0] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                حفظ التعديل
              </button>
              <button
                type="button"
                onClick={() => setRescheduling(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ==================== Patients & Role Access Panel ====================

export function AdminPatientsPanel({
  patients,
  appointments,
  medicalRecords,
  doctors,
  onNotify,
}: {
  patients: UserProfile[];
  appointments: Appointment[];
  medicalRecords: MedicalRecord[];
  doctors: Doctor[];
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [selectedPatient, setSelectedPatient] = useState<UserProfile | null>(null);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-extrabold text-[#1E293B]">
          إدارة المرضى والصلاحيات
        </h2>
        <p className="text-xs text-slate-500">
          استعراض ملفات المرضى وسجل زياراتهم، وتعيين أدوار الأطباء وفريق الإدارة
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-3">
          {patients.length === 0 ? (
            <div className="rounded-2xl bg-white p-8 text-center border border-slate-100 text-xs text-slate-500">
              لم يقم أي مراجع بتسجيل الدخول بعد.
            </div>
          ) : (
            patients.map((u) => {
              const visitCount = appointments.filter(
                (a) => a.patientUid === u.uid
              ).length;
              return (
                <div
                  key={u.uid}
                  className="rounded-2xl bg-white p-4 border border-slate-100 shadow-xs space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-[#1E293B]">
                        {u.displayName}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {u.email} · {u.fileNumber} · {visitCount} مواعيد
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedPatient(u)}
                      className="px-3 py-1.5 rounded-xl bg-[#EAF7FA] text-[#1A7F96] text-xs font-bold cursor-pointer"
                    >
                      سجل الزيارات
                    </button>
                  </div>

                  {/* Role & Linked Doctor Assignment */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
                    <ShieldCheck className="w-4 h-4 text-[#25A4C0]" />
                    <span className="font-bold text-slate-600">الدور:</span>
                    <select
                      value={u.role}
                      onChange={async (e) => {
                        const newRole = e.target.value as UserRole;
                        await updateUserRoleAdmin({
                          uid: u.uid,
                          email: u.email,
                          role: newRole,
                          linkedDoctorId:
                            newRole === 'doctor'
                              ? u.linkedDoctorId || doctors[0]?.id || 'dr-sara'
                              : '',
                          previousDoctorId: u.linkedDoctorId,
                        });
                        onNotify(`تم تحديث صلاحية ${u.displayName}.`);
                      }}
                      className="h-9 px-2.5 rounded-lg bg-[#F7FAFC] border border-slate-200 font-bold"
                    >
                      <option value="patient">مريض</option>
                      <option value="doctor">طبيب</option>
                      <option value="admin">مدير واستقبال</option>
                    </select>

                    {u.role === 'doctor' && (
                      <select
                        value={u.linkedDoctorId}
                        onChange={async (e) => {
                          await updateUserRoleAdmin({
                            uid: u.uid,
                            email: u.email,
                            role: 'doctor',
                            linkedDoctorId: e.target.value,
                            previousDoctorId: u.linkedDoctorId,
                          });
                          onNotify('تم ربط حساب الطبيب بملفه ومزامنة الإشعارات بنجاح.');
                        }}
                        className="h-9 px-2.5 rounded-lg bg-[#F7FAFC] border border-slate-200 font-bold"
                      >
                        {doctors.map((d) => (
                          <option key={d.id} value={d.id}>
                            ربط بـ: {d.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Selected Patient Visit History */}
        <div className="rounded-2xl bg-white p-5 border border-slate-100 shadow-xs space-y-3 h-fit">
          <h3 className="text-sm font-extrabold text-[#1E293B]">
            تفاصيل وسجل زيارات المريض
          </h3>
          {!selectedPatient ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              اختر مريضاً من القائمة لعرض سجل مواعيده وتقاريره الطبية.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl bg-[#F0FAFC] p-3 text-xs">
                <p className="font-extrabold text-[#1E293B]">
                  {selectedPatient.displayName}
                </p>
                <p className="text-slate-600">{selectedPatient.email}</p>
                <p className="text-[#1A7F96] font-bold mt-0.5">
                  {selectedPatient.fileNumber}
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-extrabold text-slate-700">المواعيد:</p>
                {appointments
                  .filter((a) => a.patientUid === selectedPatient.uid)
                  .map((a) => (
                    <div
                      key={a.id}
                      className="rounded-xl bg-[#F7FAFC] p-2.5 text-xs space-y-0.5"
                    >
                      <p className="font-bold text-[#1E293B]">
                        {a.doctorName} · {a.serviceName || a.service}
                      </p>
                      <p className="text-slate-500">
                        {a.dateLabel} — {a.timeSlot} ({a.status})
                      </p>
                    </div>
                  ))}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-extrabold text-slate-700">
                  التقارير الطبية:
                </p>
                {medicalRecords
                  .filter((r) => r.patientUid === selectedPatient.uid)
                  .map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl bg-teal-50/60 p-2.5 text-xs space-y-0.5"
                    >
                      <p className="font-bold text-[#1A7F96]">{r.diagnosis}</p>
                      <p className="text-slate-600">{r.treatment}</p>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ==================== Live Reception Messaging Inbox ====================

export function AdminMessagingPanel({
  threads,
  adminUid,
  onNotify,
}: {
  threads: ChatThread[];
  adminUid: string;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(
    threads[0]?.patientUid ?? null
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [reply, setReply] = useState('');

  const activeThread =
    threads.find((t) => t.patientUid === selectedThreadId) ?? threads[0] ?? null;

  useEffect(() => {
    if (!activeThread) {
      setMessages([]);
      return;
    }
    void markChatThreadRead(activeThread.patientUid, 'admin');
    const q = query(
      collection(db, 'chatThreads', activeThread.patientUid, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const unsub = onSnapshot(q, (snap) => {
      setMessages(
        snap.docs.map((d) => {
          const data = d.data();
          const iso = timestampToISO(data.createdAt);
          return {
            id: d.id,
            sender: data.senderRole === 'patient' ? 'patient' : 'admin',
            senderUid: data.senderUid,
            text: data.text,
            timeLabel: new Date(iso).toLocaleTimeString('ar-IQ', {
              hour: '2-digit',
              minute: '2-digit',
            }),
          } as ChatMessage;
        })
      );
    });
    return () => unsub();
  }, [activeThread?.patientUid]);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !reply.trim()) return;
    const text = reply.trim();
    setReply('');
    try {
      await sendChatMessage({
        threadId: activeThread.patientUid,
        patientName: activeThread.patientName,
        senderUid: adminUid,
        senderRole: 'admin',
        text,
      });
    } catch {
      onNotify('تعذر إرسال الرد.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-extrabold text-[#1E293B]">
          صندوق رسائل الاستقبال المباشر
        </h2>
        <p className="text-xs text-slate-500">
          الرد المباشر على استفسارات المرضى بمزامنة فورية مع تطبيق المريض
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-[460px]">
        <div className="rounded-2xl bg-white border border-slate-100 overflow-hidden">
          <div className="px-4 py-3 bg-[#F7FAFC] border-b border-slate-100 text-xs font-extrabold text-slate-700">
            المحادثات الواردة ({threads.length})
          </div>
          {threads.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-500">
              لا توجد محادثات مرضى حالياً.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
              {threads.map((t) => (
                <button
                  key={t.patientUid}
                  type="button"
                  onClick={() => setSelectedThreadId(t.patientUid)}
                  className={`w-full text-right p-3.5 transition-colors cursor-pointer ${
                    activeThread?.patientUid === t.patientUid
                      ? 'bg-[#EAF7FA]'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#1E293B]">
                      {t.patientName}
                    </span>
                    {t.unreadByAdmin > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                        {t.unreadByAdmin}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-1">
                    {t.lastMessage}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-100 flex flex-col overflow-hidden">
          {!activeThread ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
              <MessageSquare className="w-8 h-8 mb-2" />
              <p className="text-xs font-bold">اختر محادثة للبدء بالرد على المريض</p>
            </div>
          ) : (
            <>
              <div className="px-4 py-3 bg-[#F7FAFC] border-b border-slate-100 flex items-center justify-between">
                <span className="text-sm font-extrabold text-[#1E293B]">
                  {activeThread.patientName}
                </span>
                <span className="text-[11px] font-bold text-[#1A7F96]">
                  محادثة مباشرة
                </span>
              </div>

              <div className="flex-1 p-4 space-y-2.5 overflow-y-auto max-h-[340px] bg-[#F7FAFC]/50">
                {messages.map((m) => {
                  const isAdmin = m.sender !== 'patient';
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${
                        isAdmin ? 'items-start' : 'items-end'
                      }`}
                    >
                      <div
                        className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-xs ${
                          isAdmin
                            ? 'bg-[#25A4C0] text-white'
                            : 'bg-white text-[#1E293B] border border-slate-200'
                        }`}
                      >
                        <p>{m.text}</p>
                        <span
                          className={`block mt-1 text-[10px] ${
                            isAdmin ? 'text-white/80' : 'text-slate-400'
                          }`}
                        >
                          {m.timeLabel}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={handleSendReply}
                className="p-3 bg-white border-t border-slate-100 flex gap-2"
              >
                <input
                  type="text"
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="اكتب رد الاستقبال للمريض..."
                  className="flex-1 h-11 px-3.5 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-semibold"
                />
                <button
                  type="submit"
                  disabled={!reply.trim()}
                  className="px-4 rounded-xl bg-[#25A4C0] hover:bg-[#1A7F96] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>إرسال</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
