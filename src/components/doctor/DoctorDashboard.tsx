import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Calendar,
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  ClipboardPlus,
  Clock,
  Edit3,
  FileHeart,
  History,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Palmtree,
  Phone,
  PlayCircle,
  Save,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Stethoscope,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { useClinic } from '../../context/ClinicContext';
import type {
  Appointment,
  AppointmentStatus,
  MedicalRecord,
  ReceptionRequestType,
} from '../../types/clinic';
import {
  markAllNotificationsRead,
  markNotificationRead,
  saveMedicalRecord,
  submitDoctorReceptionRequest,
  transitionDoctorAppointmentStatus,
} from '../../services/clinicService';
import { formatDateISO } from '../../utils/bookingLogic';
import {
  APPOINTMENT_STATUS_META,
  categorizeDoctorAppointments,
  getNextDoctorStatusActions,
} from '../../utils/doctorCalendarLogic';
import { AvatarImage } from '../AvatarImage';
import { ToothEmblem } from '../ToothIllustration';
import { DoctorCalendarViews } from './DoctorCalendarViews';
import {
  DoctorAuditTrailPanel,
  DoctorReceptionRequestsPanel,
  DoctorScheduleHolidaysPanel,
} from './DoctorSecondaryPanels';

type DoctorWorkspaceTab =
  | 'appointments'
  | 'calendar'
  | 'requests'
  | 'schedule'
  | 'audit';

type AppointmentCategoryTab =
  | 'today'
  | 'upcoming'
  | 'pending'
  | 'completed'
  | 'cancelled';

const STATUS_BUTTON_CONFIG: Record<
  Exclude<AppointmentStatus, 'pending' | 'cancelled'>,
  { label: string; style: string; icon: typeof CheckCircle2 }
> = {
  confirmed: {
    label: 'تأكيد الموعد',
    style: 'bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white',
    icon: CheckCircle2,
  },
  checked_in: {
    label: 'وصل المريض',
    style: 'bg-sky-50 hover:bg-sky-600 text-sky-700 hover:text-white',
    icon: UserCheck,
  },
  in_progress: {
    label: 'بدء الجلسة',
    style: 'bg-[#EAF7FA] hover:bg-[#25A4C0] text-[#1A7F96] hover:text-white',
    icon: PlayCircle,
  },
  completed: {
    label: 'إكمال الزيارة',
    style: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    icon: CheckCheck,
  },
  no_show: {
    label: 'لم يحضر',
    style: 'bg-slate-100 hover:bg-slate-600 text-slate-600 hover:text-white',
    icon: UserX,
  },
};

export function DoctorDashboard() {
  const {
    authReady,
    firebaseUser,
    userProfile,
    role,
    doctors,
    clinicSettings,
    appointments,
    notifications,
    medicalRecords,
    receptionRequests,
    auditLogs,
    setActivePortal,
    signInWithGoogle,
    signOutUser,
    showToast,
  } = useClinic();

  const [workspaceTab, setWorkspaceTab] =
    useState<DoctorWorkspaceTab>('appointments');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(
    () => userProfile?.linkedDoctorId || doctors[0]?.id || 'dr-sara'
  );
  const [categoryTab, setCategoryTab] =
    useState<AppointmentCategoryTab>('today');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeApptId, setActiveApptId] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);

  // Clinical visit notes & medical record state
  const [visitNotes, setVisitNotes] = useState('');
  const [treatmentPlan, setTreatmentPlan] = useState('');
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [diagnosis, setDiagnosis] = useState('');
  const [treatment, setTreatment] = useState('');
  const [prescription, setPrescription] = useState('');
  const [recordNotes, setRecordNotes] = useState('');
  const [savingClinical, setSavingClinical] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  // Reception Request Modal state (Reschedule / Cancel)
  const [requestModalAppt, setRequestModalAppt] = useState<Appointment | null>(
    null
  );
  const [requestType, setRequestType] =
    useState<ReceptionRequestType>('reschedule');
  const [requestReason, setRequestReason] = useState('');
  const [proposedDateISO, setProposedDateISO] = useState('');
  const [proposedTimeSlot, setProposedTimeSlot] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);

  const isAuthorizedDoctor =
    Boolean(firebaseUser) &&
    ((role === 'doctor' && Boolean(userProfile?.linkedDoctorId)) ||
      role === 'admin');

  const effectiveDoctorId =
    role === 'doctor' && userProfile?.linkedDoctorId
      ? userProfile.linkedDoctorId
      : selectedDoctorId;

  const activeDoctor =
    doctors.find((d) => d.id === effectiveDoctorId) ?? doctors[0];

  const todayISO = formatDateISO(new Date());

  // Strictly scoped to activeDoctor (enforced both in Firestore rules & UI state)
  const doctorAppointments = useMemo(() => {
    if (!isAuthorizedDoctor || !effectiveDoctorId) return [];
    return appointments
      .filter((a) => a.doctorId === effectiveDoctorId)
      .sort((a, b) => {
        if (a.dateISO !== b.dateISO) return a.dateISO.localeCompare(b.dateISO);
        return (a.startMinute ?? 960) - (b.startMinute ?? 960);
      });
  }, [isAuthorizedDoctor, appointments, effectiveDoctorId]);

  const categorized = useMemo(
    () => categorizeDoctorAppointments(doctorAppointments, todayISO),
    [doctorAppointments, todayISO]
  );

  const doctorRequests = useMemo(
    () => receptionRequests.filter((r) => r.doctorId === effectiveDoctorId),
    [receptionRequests, effectiveDoctorId]
  );

  const doctorAuditLogs = useMemo(
    () => auditLogs.filter((l) => l.doctorId === effectiveDoctorId),
    [auditLogs, effectiveDoctorId]
  );

  const unreadNotifsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const pendingRequestsCount = useMemo(
    () => doctorRequests.filter((r) => r.status === 'pending').length,
    [doctorRequests]
  );

  const activeAppt = useMemo(
    () => doctorAppointments.find((a) => a.id === activeApptId) ?? null,
    [doctorAppointments, activeApptId]
  );

  const displayedAppointments = useMemo(() => {
    const base = categorized[categoryTab];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (a) =>
        (a.patientName || '').toLowerCase().includes(q) ||
        (a.serviceName || a.service || '').toLowerCase().includes(q) ||
        (a.referenceNumber || '').toLowerCase().includes(q)
    );
  }, [categorized, categoryTab, searchQuery]);

  // Authorized patient medical records (strictly scoped to this doctor + active patient)
  const patientRecords = useMemo(() => {
    if (!activeAppt?.patientUid) return [];
    return medicalRecords
      .filter(
        (r) =>
          r.patientUid === activeAppt.patientUid &&
          r.doctorId === effectiveDoctorId
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [medicalRecords, activeAppt?.patientUid, effectiveDoctorId]);

  // Previous appointments for the selected patient with THIS doctor only
  const patientVisitsWithDoctor = useMemo(() => {
    if (!activeAppt?.patientUid) return [];
    return doctorAppointments.filter(
      (a) => a.patientUid === activeAppt.patientUid
    );
  }, [doctorAppointments, activeAppt?.patientUid]);

  const selectAppointmentForChart = (appt: Appointment) => {
    setActiveApptId(appt.id);
    setVisitNotes(appt.visitNotes || '');
    setTreatmentPlan(appt.treatmentPlan || '');
    setEditingRecordId(null);
    setDiagnosis('');
    setTreatment('');
    setPrescription('');
    setRecordNotes('');
    if (workspaceTab === 'calendar') {
      setWorkspaceTab('appointments');
    }
  };

  const startEditMedicalRecord = (rec: MedicalRecord) => {
    setEditingRecordId(rec.id);
    setDiagnosis(rec.diagnosis);
    setTreatment(rec.treatment);
    setPrescription(rec.prescription || '');
    setRecordNotes(rec.notes || '');
  };

  const handleStatusTransition = async (
    appt: Appointment,
    nextStatus: AppointmentStatus
  ) => {
    if (!firebaseUser || !userProfile) return;
    setUpdatingStatusId(`${appt.id}_${nextStatus}`);
    try {
      await transitionDoctorAppointmentStatus({
        appointment: appt,
        nextStatus,
        visitNotes: appt.id === activeApptId ? visitNotes : appt.visitNotes,
        treatmentPlan:
          appt.id === activeApptId ? treatmentPlan : appt.treatmentPlan,
        actorUid: firebaseUser.uid,
        actorName:
          role === 'doctor' ? activeDoctor.name : userProfile.displayName,
        actorRole: role === 'admin' ? 'admin' : 'doctor',
      });
      showToast(
        `تم تحديث حالة الموعد إلى «${APPOINTMENT_STATUS_META[nextStatus].labelAr}» وتوثيقها في سجل التدقيق.`
      );
    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : 'تعذر تحديث حالة الموعد حالياً.',
        'error'
      );
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleSaveVisitNotes = async () => {
    if (!activeAppt || !firebaseUser || !userProfile) return;
    setSavingClinical(true);
    try {
      await transitionDoctorAppointmentStatus({
        appointment: activeAppt,
        nextStatus: activeAppt.status,
        visitNotes,
        treatmentPlan,
        actorUid: firebaseUser.uid,
        actorName:
          role === 'doctor' ? activeDoctor.name : userProfile.displayName,
        actorRole: role === 'admin' ? 'admin' : 'doctor',
      });
      showToast('تم حفظ ملاحظات الزيارة والخطة العلاجية وتوثيقها بنجاح.');
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'تعذر حفظ الملاحظات السريرية.',
        'error'
      );
    } finally {
      setSavingClinical(false);
    }
  };

  const handleSaveMedicalRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAppt?.patientUid || !firebaseUser || !userProfile) return;
    if (!diagnosis.trim() || !treatment.trim()) {
      showToast('يرجى إدخال التشخيص السريري والإجراء العلاجي.', 'error');
      return;
    }
    setSavingClinical(true);
    try {
      await saveMedicalRecord({
        id: editingRecordId || undefined,
        patientUid: activeAppt.patientUid,
        patientName: activeAppt.patientName || 'مراجع',
        doctorId: activeDoctor.id,
        doctorName: activeDoctor.name,
        appointmentId: activeAppt.id,
        diagnosis,
        treatment,
        prescription,
        notes: recordNotes,
        actorUid: firebaseUser.uid,
        actorName:
          role === 'doctor' ? activeDoctor.name : userProfile.displayName,
        actorRole: role === 'admin' ? 'admin' : 'doctor',
      });
      showToast(
        editingRecordId
          ? 'تم تحديث السجل الطبي وتوثيق التعديل في سجل التدقيق.'
          : 'تمت إضافة السجل الطبي إلى ملف المريض بنجاح.'
      );
      setEditingRecordId(null);
      setDiagnosis('');
      setTreatment('');
      setPrescription('');
      setRecordNotes('');
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'تعذر حفظ السجل الطبي.',
        'error'
      );
    } finally {
      setSavingClinical(false);
    }
  };

  const handleSubmitReceptionRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestModalAppt || !firebaseUser || !userProfile) return;
    if (requestReason.trim().length < 3) {
      showToast('يرجى توضيح سبب الطلب لفريق الاستقبال.', 'error');
      return;
    }
    setSubmittingRequest(true);
    try {
      await submitDoctorReceptionRequest({
        appointment: requestModalAppt,
        requestType,
        reason: requestReason,
        proposedDateISO: requestType === 'reschedule' ? proposedDateISO : '',
        proposedTimeSlot: requestType === 'reschedule' ? proposedTimeSlot : '',
        actorUid: firebaseUser.uid,
        actorName:
          role === 'doctor' ? activeDoctor.name : userProfile.displayName,
        actorRole: role === 'admin' ? 'admin' : 'doctor',
      });
      showToast(
        requestType === 'cancel'
          ? 'تم إرسال طلب إلغاء الموعد إلى الاستقبال بنجاح.'
          : 'تم إرسال طلب إعادة الجدولة إلى الاستقبال بنجاح.'
      );
      setRequestModalAppt(null);
      setRequestReason('');
      setProposedDateISO('');
      setProposedTimeSlot('');
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'تعذر إرسال الطلب للاستقبال.',
        'error'
      );
    } finally {
      setSubmittingRequest(false);
    }
  };

  // ==================== DEDICATED AUTH & ACCESS CONTROL GATE ====================
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F7FAFC] flex items-center justify-center p-6">
        <div className="rounded-2xl bg-white p-8 shadow-sm border border-slate-100 text-center space-y-3 max-w-sm w-full">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-l from-[#1A7F96] to-[#35B8D4] mx-auto flex items-center justify-center animate-pulse">
            <ToothEmblem className="w-7 h-7" variant="white" />
          </div>
          <p className="text-sm font-extrabold text-[#1E293B]">
            جاري التحقق من صلاحيات بوابة الأطباء...
          </p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="min-h-screen bg-[#F7FAFC] flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md rounded-3xl bg-white shadow-xl border border-slate-100 overflow-hidden">
          <div className="bg-gradient-to-l from-[#1A7F96] to-[#35B8D4] p-7 text-white text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-white/15 backdrop-blur-xs mx-auto flex items-center justify-center ring-1 ring-white/30">
              <ToothEmblem className="w-9 h-9" variant="white" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold">بوابة الأطباء المستقلة</h1>
              <p className="text-xs text-white/90 mt-1 font-medium">
                عيادة لؤلؤة الابتسامة لطب وتجميل الأسنان
              </p>
            </div>
          </div>

          <div className="p-6 space-y-5">
            <div className="rounded-2xl bg-[#F7FAFC] border border-slate-200/70 p-4 space-y-2.5 text-xs text-slate-600">
              <div className="flex items-center gap-2 font-extrabold text-[#1E293B]">
                <Lock className="w-4 h-4 text-[#25A4C0]" />
                <span>دخول آمن ومستقل لكل طبيب</span>
              </div>
              <p className="leading-relaxed">
                يرتبط كل حساب طبيب بملفه السريري فقط، مما يضمن خصوصية المواعيد والسجلات الطبية المصرح بها والتزامن الفوري مع نظام الحجز والاستقبال.
              </p>
            </div>

            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-l from-[#1A7F96] to-[#25A4C0] hover:from-[#166d81] hover:to-[#1A7F96] text-white text-sm font-extrabold shadow-md flex items-center justify-center gap-2.5 transition-all cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>تسجيل الدخول بحساب الطبيب (Google)</span>
            </button>

            <button
              type="button"
              onClick={() => setActivePortal('patient')}
              className="w-full py-3 px-4 rounded-2xl bg-[#F7FAFC] hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Smartphone className="w-4 h-4 text-[#25A4C0]" />
              <span>العودة إلى تطبيق المريض</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthorizedDoctor) {
    return (
      <div className="min-h-screen bg-[#F7FAFC] flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md rounded-3xl bg-white shadow-xl border border-slate-100 p-7 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 mx-auto flex items-center justify-center border border-amber-200">
            <AlertCircle className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h1 className="text-lg font-extrabold text-[#1E293B]">
              الحساب غير مرتبط بملف طبيب معتمد
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              تم تسجيل الدخول بالبريد{' '}
              <span className="font-extrabold text-[#1A7F96]">
                {userProfile?.email || firebaseUser.email}
              </span>
              ، ولكن هذا الحساب لا يملك صلاحية طبيب مرتبط بملف عيادي بعد.
            </p>
            <p className="text-[11px] text-slate-500 bg-[#F7FAFC] rounded-xl p-3 border border-slate-200/70">
              يرجى التواصل مع إدارة العيادة لربط حسابك بملفك الطبي من قسم «المرضى والصلاحيات» في لوحة الإدارة.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={() => setActivePortal('patient')}
              className="flex-1 py-3 rounded-xl bg-[#25A4C0] hover:bg-[#1A7F96] text-white text-xs font-extrabold cursor-pointer"
            >
              الانتقال لتطبيق المريض
            </button>
            <button
              type="button"
              onClick={signOutUser}
              className="flex-1 py-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-extrabold cursor-pointer"
            >
              تبديل الحساب
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== AUTHORIZED DOCTOR DASHBOARD ====================
  return (
    <div className="min-h-screen bg-[#F7FAFC] text-[#1E293B]">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200/80 px-4 lg:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-l from-[#1A7F96] to-[#35B8D4] flex items-center justify-center shrink-0">
            <ToothEmblem className="w-6 h-6" variant="white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm lg:text-base font-extrabold text-[#1E293B] truncate">
              بوابة الطبيب — {activeDoctor?.name}
            </h1>
            <p className="text-[11px] text-[#1A7F96] font-semibold truncate">
              {activeDoctor?.specialty} · {activeDoctor?.clinicRoom}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Admin Doctor Switcher */}
          {role === 'admin' && (
            <>
              <select
                value={effectiveDoctorId}
                onChange={(e) => {
                  setSelectedDoctorId(e.target.value);
                  setActiveApptId(null);
                }}
                aria-label="اختيار جدول الطبيب"
                className="h-9 px-2.5 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-bold"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setActivePortal('admin')}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EAF7FA] text-[#1A7F96] text-xs font-bold cursor-pointer"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>الإدارة والاستقبال</span>
              </button>
            </>
          )}

          {/* Doctor Notifications Bell Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="إشعارات الطبيب"
              className="relative w-9 h-9 rounded-xl bg-[#F7FAFC] hover:bg-[#EAF7FA] text-slate-700 hover:text-[#1A7F96] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifsCount > 0 && (
                <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                  {unreadNotifsCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute left-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white shadow-xl border border-slate-200/80 z-50 overflow-hidden">
                <div className="p-3.5 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#1E293B]">
                    إشعارات الطبيب ({unreadNotifsCount} غير مقروء)
                  </span>
                  {unreadNotifsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void markAllNotificationsRead(notifications)}
                      className="text-[11px] font-bold text-[#1A7F96] hover:underline cursor-pointer"
                    >
                      تحديد الكل كمقروء
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <p className="p-6 text-center text-xs text-slate-400">
                      لا توجد إشعارات جديدة حالياً.
                    </p>
                  ) : (
                    notifications.slice(0, 20).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          if (!n.read) void markNotificationRead(n.id);
                        }}
                        className={`w-full text-right p-3.5 hover:bg-[#F7FAFC] transition-colors cursor-pointer space-y-1 ${
                          !n.read ? 'bg-[#EAF7FA]/45' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#1E293B]">
                            {n.title}
                          </span>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {n.timeLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          {n.body}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setActivePortal('patient')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F7FAFC] hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
          >
            <Smartphone className="w-3.5 h-3.5 text-[#25A4C0]" />
            <span>تطبيق المريض</span>
          </button>
          <button
            type="button"
            onClick={signOutUser}
            aria-label="تسجيل الخروج"
            className="w-9 h-9 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 flex items-center justify-center cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 lg:p-6 space-y-5">
        {/* Doctor Hero Banner + 5 KPI Counters */}
        <section className="rounded-2xl bg-gradient-to-l from-[#1A7F96] to-[#35B8D4] p-5 text-white shadow-md flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <AvatarImage
              src={activeDoctor.avatar}
              alt={activeDoctor.name}
              className="w-16 h-16 rounded-2xl ring-2 ring-white/40 shrink-0"
              fallbackText="د"
            />
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold">{activeDoctor.name}</h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/15 text-[10px] font-bold">
                  <ShieldCheck className="w-3 h-3" />
                  <span>حساب طبيب موثق</span>
                </span>
              </div>
              <p className="text-xs text-white/90">{activeDoctor.degree}</p>
              <p className="text-[11px] text-white/80">
                {activeDoctor.clinicRoom} · الدوام: {activeDoctor.availableDaysLabel}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
            {[
              { key: 'today', label: 'اليوم', count: categorized.today.length },
              { key: 'upcoming', label: 'القادمة', count: categorized.upcoming.length },
              { key: 'pending', label: 'قيد الاعتماد', count: categorized.pending.length },
              { key: 'completed', label: 'مكتملة', count: categorized.completed.length },
              { key: 'cancelled', label: 'ملغى / غياب', count: categorized.cancelled.length },
            ].map((kpi) => (
              <button
                key={kpi.key}
                type="button"
                onClick={() => {
                  setWorkspaceTab('appointments');
                  setCategoryTab(kpi.key as AppointmentCategoryTab);
                }}
                className="rounded-xl bg-white/15 hover:bg-white/25 transition-colors px-3 py-2.5 cursor-pointer"
              >
                <p className="text-xl font-extrabold tabular-nums">{kpi.count}</p>
                <p className="text-[11px] text-white/90 font-semibold">{kpi.label}</p>
              </button>
            ))}
          </div>
        </section>

        {/* Workspace Navigation Bar */}
        <nav className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-100 shadow-xs">
          {[
            { id: 'appointments', label: 'إدارة المواعيد والملف الطبي', icon: Stethoscope },
            { id: 'calendar', label: 'التقويم (يومي / أسبوعي / شهري)', icon: CalendarDays },
            {
              id: 'requests',
              label: 'طلبات الاستقبال',
              icon: Send,
              badge: pendingRequestsCount,
            },
            { id: 'schedule', label: 'ساعات الدوام والعطل', icon: Palmtree },
            { id: 'audit', label: 'سجل التدقيق', icon: History },
          ].map((navItem) => {
            const Icon = navItem.icon;
            const active = workspaceTab === navItem.id;
            return (
              <button
                key={navItem.id}
                type="button"
                onClick={() => setWorkspaceTab(navItem.id as DoctorWorkspaceTab)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#25A4C0] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-[#F7FAFC] hover:text-[#1A7F96]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{navItem.label}</span>
                {navItem.badge && navItem.badge > 0 ? (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold tabular-nums ${
                      active ? 'bg-white/25 text-white' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {navItem.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* ==================== WORKSPACE 1: APPOINTMENTS & CLINICAL CHART ==================== */}
        {workspaceTab === 'appointments' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Appointments Column */}
            <div className="lg:col-span-7 space-y-4">
              {/* 5 Category Tabs + Search */}
              <div className="rounded-2xl bg-white p-3 border border-slate-100 shadow-xs space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { key: 'today', label: `اليوم (${categorized.today.length})` },
                    { key: 'upcoming', label: `القادمة (${categorized.upcoming.length})` },
                    { key: 'pending', label: `قيد الاعتماد (${categorized.pending.length})` },
                    { key: 'completed', label: `المكتملة (${categorized.completed.length})` },
                    { key: 'cancelled', label: `ملغى / لم يحضر (${categorized.cancelled.length})` },
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setCategoryTab(t.key as AppointmentCategoryTab)}
                      className={`px-3 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                        categoryTab === t.key
                          ? 'bg-[#25A4C0] text-white shadow-xs'
                          : 'bg-[#F7FAFC] text-slate-600 hover:bg-[#EAF7FA] hover:text-[#1A7F96]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث باسم المريض، الخدمة، أو رقم الحجز..."
                    className="w-full h-10 pr-9 pl-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs focus:outline-none focus:border-[#25A4C0]"
                  />
                </div>
              </div>

              {displayedAppointments.length === 0 ? (
                <div className="rounded-2xl bg-white p-10 text-center border border-slate-100 text-xs text-slate-500 space-y-2">
                  <Calendar className="w-8 h-8 mx-auto text-slate-300" />
                  <p className="font-bold text-slate-600">
                    لا توجد مواعيد في هذا التصنيف حالياً.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {displayedAppointments.map((appt) => {
                    const selected = activeApptId === appt.id;
                    const meta = APPOINTMENT_STATUS_META[appt.status];
                    const nextActions = getNextDoctorStatusActions(appt.status);
                    const hasPendingReq = doctorRequests.some(
                      (r) => r.appointmentId === appt.id && r.status === 'pending'
                    );

                    return (
                      <article
                        key={appt.id}
                        className={`rounded-2xl bg-white p-4 border transition-all space-y-3 ${
                          selected
                            ? 'border-[#25A4C0] ring-2 ring-[#25A4C0]/15 shadow-sm'
                            : 'border-slate-100 shadow-xs'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-extrabold text-[#1E293B]">
                                {appt.patientName || 'مراجع العيادة'}
                              </h3>
                              <span className="text-[10px] font-bold text-slate-400">
                                #{appt.referenceNumber}
                              </span>
                            </div>
                            <p className="text-xs font-bold text-[#1A7F96]">
                              {appt.serviceName || appt.service} ·{' '}
                              {appt.durationMinutes || 30} دقيقة
                            </p>
                            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 pt-0.5">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3.5 h-3.5 text-[#25A4C0]" />
                                {appt.dateLabel}
                              </span>
                              <span className="inline-flex items-center gap-1 tabular-nums font-bold text-slate-700">
                                <Clock className="w-3.5 h-3.5 text-[#25A4C0]" />
                                {appt.timeSlot}
                              </span>
                              {appt.patientPhone && (
                                <span className="inline-flex items-center gap-1 tabular-nums text-[11px]">
                                  <Phone className="w-3 h-3 text-slate-400" />
                                  {appt.patientPhone}
                                </span>
                              )}
                            </div>
                          </div>

                          <span
                            className={`px-2.5 py-1 rounded-xl text-[10px] font-extrabold shrink-0 ${meta.badgeClass}`}
                          >
                            {meta.labelAr}
                          </span>
                        </div>

                        {appt.notes && (
                          <p className="text-xs text-slate-600 bg-[#F7FAFC] rounded-xl p-2.5 border border-slate-100">
                            <span className="font-extrabold text-[#1E293B]">
                              شكوى المريض:{' '}
                            </span>
                            {appt.notes}
                          </p>
                        )}

                        {hasPendingReq && (
                          <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-3 py-1.5 text-[11px] font-bold text-amber-800">
                            يوجد طلب تعديل/إلغاء قيد مراجعة الاستقبال لهذا الموعد.
                          </div>
                        )}

                        {/* Clinical Status Controls & Actions */}
                        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => selectAppointmentForChart(appt)}
                            className="px-3 py-2 rounded-xl bg-[#EAF7FA] hover:bg-[#25A4C0] text-[#1A7F96] hover:text-white text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <FileHeart className="w-3.5 h-3.5" />
                            <span>الملف الطبي</span>
                          </button>

                          {nextActions.map((targetStatus) => {
                            if (
                              targetStatus === 'pending' ||
                              targetStatus === 'cancelled'
                            ) {
                              return null;
                            }
                            const cfg = STATUS_BUTTON_CONFIG[targetStatus];
                            const Icon = cfg.icon;
                            const busy =
                              updatingStatusId === `${appt.id}_${targetStatus}`;
                            return (
                              <button
                                key={targetStatus}
                                type="button"
                                disabled={Boolean(updatingStatusId)}
                                onClick={() =>
                                  void handleStatusTransition(appt, targetStatus)
                                }
                                className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 ${cfg.style}`}
                              >
                                <Icon className="w-3.5 h-3.5" />
                                <span>{busy ? 'جاري التحديث...' : cfg.label}</span>
                              </button>
                            );
                          })}

                          {appt.status !== 'completed' &&
                            appt.status !== 'cancelled' &&
                            appt.status !== 'no_show' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRequestModalAppt(appt);
                                  setRequestType('reschedule');
                                  setRequestReason('');
                                  setProposedDateISO(appt.dateISO);
                                  setProposedTimeSlot('');
                                }}
                                className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <Send className="w-3.5 h-3.5" />
                                <span>طلب تعديل / إلغاء</span>
                              </button>
                            )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Authorized Patient Clinical Chart & Treatment History Column */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-white p-5 border border-slate-100 shadow-xs space-y-5 sticky top-20">
                {!activeAppt ? (
                  <div className="py-12 text-center text-slate-400 space-y-2.5">
                    <Stethoscope className="w-10 h-10 mx-auto text-[#25A4C0]/60" />
                    <p className="text-sm font-extrabold text-slate-700">
                      اختر موعداً لفتح الملف الطبي المصرح به
                    </p>
                    <p className="text-xs leading-relaxed">
                      يمكنك مراجعة تاريخ زيارات المريض معك، تحديث ملاحظات الجلسة وخطة العلاج، وتوثيق أو تعديل السجلات الطبية.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Patient Header */}
                    <div className="border-b border-slate-100 pb-3.5 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-extrabold text-[#1E293B]">
                            {activeAppt.patientName || 'مراجع العيادة'}
                          </h3>
                          <p className="text-xs text-[#1A7F96] font-bold">
                            {activeAppt.serviceName || activeAppt.service} ·{' '}
                            {activeAppt.dateLabel} ({activeAppt.timeSlot})
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-xl text-[10px] font-extrabold ${
                            APPOINTMENT_STATUS_META[activeAppt.status].badgeClass
                          }`}
                        >
                          {APPOINTMENT_STATUS_META[activeAppt.status].labelAr}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2 text-[11px] text-slate-500 pt-1">
                        {activeAppt.patientFileNumber && (
                          <span className="px-2 py-0.5 rounded-lg bg-[#F7FAFC] border border-slate-200/70 font-bold">
                            {activeAppt.patientFileNumber}
                          </span>
                        )}
                        {activeAppt.patientPhone && (
                          <span className="px-2 py-0.5 rounded-lg bg-[#F7FAFC] border border-slate-200/70 font-bold tabular-nums">
                            {activeAppt.patientPhone}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-lg bg-[#EAF7FA] text-[#1A7F96] font-bold">
                          إجمالي زياراته معك: {patientVisitsWithDoctor.length}
                        </span>
                      </div>
                    </div>

                    {/* Visit Notes & Treatment Plan */}
                    <div className="space-y-2.5">
                      <h4 className="text-xs font-extrabold text-[#1E293B]">
                        ملاحظات الزيارة والخطة العلاجية
                      </h4>
                      <textarea
                        rows={2}
                        value={visitNotes}
                        onChange={(e) => setVisitNotes(e.target.value)}
                        placeholder="ملاحظات الطبيب حول الجلسة الحالية..."
                        className="w-full p-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs focus:outline-none focus:border-[#25A4C0]"
                      />
                      <input
                        type="text"
                        value={treatmentPlan}
                        onChange={(e) => setTreatmentPlan(e.target.value)}
                        placeholder="الخطة العلاجية القادمة (مثال: جلسة متابعة بعد أسبوعين)"
                        className="w-full h-10 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs focus:outline-none focus:border-[#25A4C0]"
                      />
                      <button
                        type="button"
                        disabled={
                          savingClinical ||
                          activeAppt.status === 'cancelled' ||
                          activeAppt.status === 'no_show'
                        }
                        onClick={() => void handleSaveVisitNotes()}
                        className="w-full py-2.5 rounded-xl bg-[#25A4C0] hover:bg-[#1A7F96] disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>حفظ ملاحظات الزيارة</span>
                      </button>
                    </div>

                    {/* Create or Edit Medical Record Form */}
                    <form
                      onSubmit={handleSaveMedicalRecord}
                      className="space-y-2.5 pt-4 border-t border-slate-100"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-extrabold text-[#1E293B] flex items-center gap-1.5">
                          <ClipboardPlus className="w-4 h-4 text-[#25A4C0]" />
                          <span>
                            {editingRecordId
                              ? 'تعديل سجل طبي قائم'
                              : 'توثيق سجل طبي جديد'}
                          </span>
                        </h4>
                        {editingRecordId && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRecordId(null);
                              setDiagnosis('');
                              setTreatment('');
                              setPrescription('');
                              setRecordNotes('');
                            }}
                            className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                          >
                            إلغاء التعديل
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        required
                        value={diagnosis}
                        onChange={(e) => setDiagnosis(e.target.value)}
                        placeholder="التشخيص السريري"
                        className="w-full h-10 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs"
                      />
                      <input
                        type="text"
                        required
                        value={treatment}
                        onChange={(e) => setTreatment(e.target.value)}
                        placeholder="الإجراء العلاجي المنفّذ"
                        className="w-full h-10 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs"
                      />
                      <input
                        type="text"
                        value={prescription}
                        onChange={(e) => setPrescription(e.target.value)}
                        placeholder="الوصفة الدوائية (اختياري)"
                        className="w-full h-10 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs"
                      />
                      <input
                        type="text"
                        value={recordNotes}
                        onChange={(e) => setRecordNotes(e.target.value)}
                        placeholder="ملاحظات طبية إضافية أو تعليمات بعد العلاج (اختياري)"
                        className="w-full h-10 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs"
                      />
                      <button
                        type="submit"
                        disabled={savingClinical}
                        className="w-full py-2.5 rounded-xl bg-[#EAF7FA] hover:bg-[#25A4C0] text-[#1A7F96] hover:text-white text-xs font-extrabold transition-colors cursor-pointer"
                      >
                        {editingRecordId
                          ? 'حفظ تعديلات السجل الطبي'
                          : 'إضافة وتوثيق في السجل الطبي'}
                      </button>
                    </form>

                    {/* Authorized Treatment History */}
                    <div className="space-y-2 pt-4 border-t border-slate-100">
                      <h4 className="text-xs font-extrabold text-slate-700">
                        تاريخ العلاجات الموثقة معك ({patientRecords.length})
                      </h4>
                      {patientRecords.length === 0 ? (
                        <p className="text-[11px] text-slate-400">
                          لا توجد تقارير طبية سابقة لهذا المريض في سجلك.
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-56 overflow-y-auto">
                          {patientRecords.map((rec) => (
                            <div
                              key={rec.id}
                              className="rounded-xl bg-[#F7FAFC] p-3 text-xs space-y-1 border border-slate-200/60"
                            >
                              <div className="flex items-center justify-between text-[10px] text-slate-400">
                                <span className="font-bold text-[#1A7F96] tabular-nums">
                                  {rec.createdAt.slice(0, 10)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => startEditMedicalRecord(rec)}
                                  className="inline-flex items-center gap-1 text-[#1A7F96] hover:underline font-bold cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  <span>تعديل</span>
                                </button>
                              </div>
                              <p className="font-extrabold text-[#1E293B]">
                                {rec.diagnosis}
                              </p>
                              <p className="text-slate-600">{rec.treatment}</p>
                              {rec.prescription && (
                                <p className="text-[11px] text-slate-500">
                                  <span className="font-bold">الوصفة: </span>
                                  {rec.prescription}
                                </p>
                              )}
                              {rec.notes && (
                                <p className="text-[11px] text-slate-500">
                                  <span className="font-bold">ملاحظات: </span>
                                  {rec.notes}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== WORKSPACE 2: DAILY / WEEKLY / MONTHLY CALENDAR ==================== */}
        {workspaceTab === 'calendar' && (
          <DoctorCalendarViews
            appointments={doctorAppointments}
            doctor={activeDoctor}
            clinicSettings={clinicSettings}
            todayISO={todayISO}
            selectedAppointmentId={activeApptId || undefined}
            onSelectAppointment={selectAppointmentForChart}
          />
        )}

        {/* ==================== WORKSPACE 3: RECEPTION REQUESTS ==================== */}
        {workspaceTab === 'requests' && (
          <DoctorReceptionRequestsPanel requests={doctorRequests} />
        )}

        {/* ==================== WORKSPACE 4: WORKING HOURS & HOLIDAYS ==================== */}
        {workspaceTab === 'schedule' && (
          <DoctorScheduleHolidaysPanel
            doctor={activeDoctor}
            clinicSettings={clinicSettings}
          />
        )}

        {/* ==================== WORKSPACE 5: IMMUTABLE AUDIT TRAIL ==================== */}
        {workspaceTab === 'audit' && (
          <DoctorAuditTrailPanel logs={doctorAuditLogs} />
        )}
      </main>

      {/* ==================== MODAL: SUBMIT RESCHEDULE / CANCEL REQUEST TO RECEPTION ==================== */}
      {requestModalAppt && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl border border-slate-100 overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#1E293B]">
                إرسال طلب تعديل أو إلغاء للاستقبال
              </h3>
              <button
                type="button"
                onClick={() => setRequestModalAppt(null)}
                aria-label="إغلاق"
                className="w-8 h-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitReceptionRequest} className="p-5 space-y-4">
              <div className="rounded-xl bg-[#F7FAFC] p-3 text-xs space-y-1 border border-slate-100">
                <p className="font-extrabold text-[#1E293B]">
                  المراجع: {requestModalAppt.patientName}
                </p>
                <p className="text-[#1A7F96] font-semibold">
                  {requestModalAppt.serviceName || requestModalAppt.service} ·{' '}
                  {requestModalAppt.dateLabel} ({requestModalAppt.timeSlot})
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRequestType('reschedule')}
                  className={`py-2.5 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
                    requestType === 'reschedule'
                      ? 'bg-[#25A4C0] text-white border-[#25A4C0]'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  طلب إعادة جدولة
                </button>
                <button
                  type="button"
                  onClick={() => setRequestType('cancel')}
                  className={`py-2.5 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
                    requestType === 'cancel'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  طلب إلغاء موعد
                </button>
              </div>

              {requestType === 'reschedule' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600">
                      التاريخ المقترح (اختياري)
                    </label>
                    <input
                      type="date"
                      value={proposedDateISO}
                      onChange={(e) => setProposedDateISO(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600">
                      الوقت المقترح (اختياري)
                    </label>
                    <input
                      type="text"
                      value={proposedTimeSlot}
                      onChange={(e) => setProposedTimeSlot(e.target.value)}
                      placeholder="مثال: 05:30 م"
                      className="w-full h-10 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600">
                  سبب الطلب والملاحظات لفريق الاستقبال *
                </label>
                <textarea
                  required
                  rows={3}
                  value={requestReason}
                  onChange={(e) => setRequestReason(e.target.value)}
                  placeholder="مثال: حالة طارئة في العيادة، يرجى التنسيق مع المراجع لتقديم الموعد إلى اليوم التالي..."
                  className="w-full p-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs focus:outline-none focus:border-[#25A4C0]"
                />
              </div>

              <button
                type="submit"
                disabled={submittingRequest}
                className="w-full py-3 rounded-xl bg-gradient-to-l from-[#1A7F96] to-[#25A4C0] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>
                  {submittingRequest
                    ? 'جاري إرسال الطلب...'
                    : 'إرسال الطلب إلى الاستقبال'}
                </span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
