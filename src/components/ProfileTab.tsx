import { useState } from 'react';
import {
  Bell,
  BellRing,
  ChevronDown,
  FileHeart,
  Globe,
  Heart,
  HelpCircle,
  LayoutDashboard,
  LogIn,
  LogOut,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
} from 'lucide-react';
import { DEFAULT_PATIENT } from '../data/clinicData';
import type {
  Appointment,
  ClinicFaq,
  ClinicSettings,
  Doctor,
  MedicalRecord,
  PortalView,
  UserProfile,
  UserRole,
} from '../types/clinic';
import { formatDateISO } from '../utils/bookingLogic';
import { AvatarImage } from './AvatarImage';
import { ClinicLocationMap } from './ClinicLocationMap';
import { PWAInstallButton } from './PWAComponents';
import { useI18n } from '../i18n/I18nContext';
import {
  getBrowserPushPermission,
  requestBrowserPushPermission,
  showClinicPushNotification,
} from '../utils/browserPush';

interface ProfileTabProps {
  isSignedIn: boolean;
  userProfile: UserProfile | null;
  userRole: UserRole;
  userPhotoUrl?: string | null;
  doctors: Doctor[];
  faqs: ClinicFaq[];
  clinicSettings: ClinicSettings;
  favoriteDoctorIds: string[];
  appointments: Appointment[];
  medicalRecords: MedicalRecord[];
  onToggleFavorite: (doctorId: string) => void;
  onBookDoctor: (doctor: Doctor) => void;
  onShowOnboarding: () => void;
  onOpenNotificationHistory: () => void;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
  onSwitchPortal: (portal: PortalView) => void;
}

export function ProfileTab({
  isSignedIn,
  userProfile,
  userRole,
  userPhotoUrl,
  doctors,
  faqs,
  clinicSettings,
  favoriteDoctorIds,
  appointments,
  medicalRecords,
  onToggleFavorite,
  onBookDoctor,
  onShowOnboarding,
  onOpenNotificationHistory,
  onOpenAuthModal,
  onSignOut,
  onSwitchPortal,
}: ProfileTabProps) {
  const [openFaqId, setOpenFaqId] = useState<string | null>(faqs[0]?.id ?? null);
  const [pushStatus, setPushStatus] = useState(() => getBrowserPushPermission());
  const { language, setLanguage, t } = useI18n();

  const todayISO = formatDateISO(new Date());
  const upcomingCount = appointments.filter(
    (a) =>
      (a.status === 'confirmed' ||
        a.status === 'pending' ||
        a.status === 'checked_in' ||
        a.status === 'in_progress') &&
      a.dateISO >= todayISO
  ).length;
  const completedCount = appointments.filter(
    (a) => a.status === 'completed'
  ).length;

  const favoriteDoctors = doctors.filter((d) =>
    favoriteDoctorIds.includes(d.id)
  );
  const activeFaqs = faqs.filter((f) => f.active);

  const handleTogglePush = async () => {
    const res = await requestBrowserPushPermission();
    setPushStatus(res);
    if (res === 'granted') {
      showClinicPushNotification(
        'تم تفعيل تذكيرات عيادة لؤلؤة الابتسامة',
        'ستصلك تذكيرات قبل 24 ساعة وساعتين من موعدك تلقائياً.'
      );
    }
  };

  const roleBadgeLabel =
    userRole === 'admin'
      ? 'مدير واستقبال'
      : userRole === 'doctor'
      ? 'حساب طبيب'
      : 'حساب مراجع';

  return (
    <div className="pb-28 px-4 pt-5 space-y-5">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-[#1E293B]">{t.navProfile}</h1>
          <p className="text-xs text-slate-500">
            ملفك الطبي، المفضلة، الأسئلة الشائعة، وموقع العيادة
          </p>
        </div>

        {isSignedIn ? (
          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[38px] px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>خروج</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="min-h-[38px] px-3.5 rounded-xl bg-[#25A4C0] hover:bg-[#1A7F96] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>{t.signIn}</span>
          </button>
        )}
      </header>

      {/* Patient Profile Card */}
      <section className="rounded-2xl bg-gradient-to-l from-[#1A7F96] to-[#35B8D4] p-5 text-white shadow-lg shadow-[#25A4C0]/20">
        <div className="flex items-center gap-4">
          <AvatarImage
            src={userPhotoUrl || DEFAULT_PATIENT.avatar}
            alt={userProfile?.displayName || DEFAULT_PATIENT.name}
            className="w-16 h-16 rounded-2xl ring-2 ring-white/40"
            imageClassName="w-full h-full object-cover object-top"
            fallbackText={(userProfile?.displayName || DEFAULT_PATIENT.name).slice(0, 1)}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-extrabold truncate">
                {userProfile?.displayName || DEFAULT_PATIENT.name}
              </h2>
              {isSignedIn && (
                <span className="shrink-0 px-2 py-0.5 rounded-lg bg-white/20 text-[10px] font-extrabold">
                  {roleBadgeLabel}
                </span>
              )}
            </div>
            <p className="text-xs text-white/85 mt-0.5 tabular-nums truncate">
              {userProfile?.fileNumber || DEFAULT_PATIENT.fileNumber}
              {userProfile?.email ? ` · ${userProfile.email}` : ''}
            </p>
            <p className="text-[11px] text-white/80 mt-1 truncate">
              {clinicSettings.clinicName}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 mt-4 pt-4 border-t border-white/20 text-center">
          <div>
            <p className="text-lg font-extrabold tabular-nums">{upcomingCount}</p>
            <p className="text-[11px] text-white/85">مواعيد قادمة</p>
          </div>
          <div className="border-x border-white/20">
            <p className="text-lg font-extrabold tabular-nums">
              {favoriteDoctors.length}
            </p>
            <p className="text-[11px] text-white/85">أطباء مفضلون</p>
          </div>
          <div>
            <p className="text-lg font-extrabold tabular-nums">{completedCount}</p>
            <p className="text-[11px] text-white/85">زيارات مكتملة</p>
          </div>
        </div>
      </section>

      {/* Role-Based Dashboard Switcher */}
      {isSignedIn && (userRole === 'admin' || userRole === 'doctor') && (
        <section className="rounded-2xl bg-white p-4 border border-slate-100 shadow-xs space-y-2.5">
          <h2 className="text-xs font-extrabold text-slate-500 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#25A4C0]" />
            <span>بوابات الصلاحيات المعتمدة</span>
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            {userRole === 'admin' && (
              <button
                type="button"
                onClick={() => onSwitchPortal('admin')}
                className="min-h-[44px] px-3 rounded-xl bg-gradient-to-l from-[#1A7F96] to-[#25A4C0] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>لوحة الإدارة والاستقبال</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onSwitchPortal('doctor')}
              className="min-h-[44px] px-3 rounded-xl bg-[#EAF7FA] hover:bg-[#D5EFF6] text-[#1A7F96] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Stethoscope className="w-4 h-4" />
              <span>لوحة الطبيب</span>
            </button>
          </div>
        </section>
      )}

      {/* Personal Medical Records Summary (if signed in & available) */}
      {isSignedIn && medicalRecords.length > 0 && (
        <section className="rounded-2xl bg-white p-4 border border-slate-100 shadow-xs space-y-3">
          <h2 className="text-sm font-extrabold text-[#1E293B] flex items-center gap-2">
            <FileHeart className="w-4 h-4 text-[#25A4C0]" />
            <span>سجلي الطبي والخطط العلاجية</span>
          </h2>
          <div className="space-y-2.5">
            {medicalRecords.slice(0, 3).map((rec) => (
              <div
                key={rec.id}
                className="rounded-xl bg-[#F7FAFC] p-3 border border-slate-100 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-[#1A7F96]">
                    {rec.doctorName}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {rec.createdAt.slice(0, 10)}
                  </span>
                </div>
                <p className="font-bold text-[#1E293B]">التشخيص: {rec.diagnosis}</p>
                <p className="text-slate-600">العلاج: {rec.treatment}</p>
                {rec.prescription && (
                  <p className="text-slate-500">الوصفة: {rec.prescription}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Favorite Doctors Section */}
      <section aria-labelledby="favorites-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2
            id="favorites-heading"
            className="text-base font-extrabold text-[#1E293B]"
          >
            الأطباء المفضلون
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            {favoriteDoctors.length}
          </span>
        </div>

        {favoriteDoctors.length === 0 ? (
          <div className="rounded-2xl bg-white p-5 text-center border border-slate-100 shadow-xs">
            <Heart
              className="w-7 h-7 text-slate-300 mx-auto mb-2"
              aria-hidden="true"
            />
            <p className="text-sm font-bold text-[#1E293B]">
              قائمة المفضلة فارغة
            </p>
            <p className="text-xs text-slate-500 mt-1">
              اضغط على أيقونة القلب بجانب أي طبيب في الصفحة الرئيسية لحفظه هنا.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5" data-testid="favorite-doctors-list">
            {favoriteDoctors.map((doctor) => (
              <div
                key={doctor.id}
                className="rounded-2xl bg-white p-3.5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] border border-slate-100 flex items-center gap-3"
              >
                <AvatarImage
                  src={doctor.avatar}
                  alt={doctor.name}
                  className="w-14 h-14 rounded-2xl"
                  fallbackText="د"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-extrabold text-[#1E293B] truncate">
                    {doctor.name}
                  </h3>
                  <p className="text-xs text-[#25A4C0] font-semibold truncate">
                    {doctor.specialty}
                  </p>
                  <div className="flex items-center gap-1 text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    <Star
                      className="w-3.5 h-3.5 text-amber-400 fill-amber-400"
                      aria-hidden="true"
                    />
                    <span className="font-bold text-[#1E293B]">
                      {doctor.rating.toFixed(1)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{doctor.experienceLabel}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onBookDoctor(doctor)}
                    className="min-h-[38px] px-3 rounded-xl bg-[#EAF7FA] hover:bg-[#25A4C0] text-[#1A7F96] hover:text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    احجز
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(doctor.id)}
                    aria-label={`إزالة ${doctor.name} من المفضلة`}
                    className="min-w-[38px] min-h-[38px] rounded-xl bg-rose-50 text-rose-500 hover:bg-rose-100 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Clinic Location Google Map + Directions */}
      <section aria-label="موقع العيادة">
        <ClinicLocationMap
          clinicName={clinicSettings.clinicName}
          address={clinicSettings.address}
          phone={clinicSettings.phone}
          lat={clinicSettings.lat}
          lng={clinicSettings.lng}
        />
      </section>

      {/* FAQs Accordion */}
      <section
        aria-labelledby="faqs-heading"
        className="rounded-2xl bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.04)] border border-slate-100 space-y-3"
      >
        <h2
          id="faqs-heading"
          className="text-sm font-extrabold text-[#1E293B] flex items-center gap-2"
        >
          <HelpCircle className="w-4 h-4 text-[#25A4C0]" />
          <span>{t.faqsTitle}</span>
        </h2>

        <div className="space-y-2">
          {activeFaqs.map((faq) => {
            const isOpen = openFaqId === faq.id;
            return (
              <div
                key={faq.id}
                className="rounded-xl bg-[#F7FAFC] border border-slate-100 overflow-hidden"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                  className="w-full px-3.5 py-3 text-right flex items-center justify-between gap-2 text-xs font-bold text-[#1E293B] cursor-pointer"
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#25A4C0] shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-3.5 pb-3.5 text-xs text-slate-600 leading-relaxed border-t border-slate-200/60 pt-2.5">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Notifications, Language, & PWA Install */}
      <section className="rounded-2xl bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.04)] border border-slate-100 space-y-2.5">
        <button
          type="button"
          onClick={onOpenNotificationHistory}
          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F7FAFC] hover:bg-[#EAF7FA] text-[#1E293B] text-xs font-bold flex items-center justify-between transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#25A4C0]" />
            <span>{t.notificationHistory}</span>
          </span>
          <span className="text-[#25A4C0]">فتح</span>
        </button>

        <button
          type="button"
          onClick={handleTogglePush}
          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F7FAFC] hover:bg-[#EAF7FA] text-[#1E293B] text-xs font-bold flex items-center justify-between transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <BellRing className="w-4 h-4 text-[#25A4C0]" />
            <span>{t.pushNotifications}</span>
          </span>
          <span
            className={`text-[11px] font-extrabold ${
              pushStatus === 'granted' ? 'text-emerald-600' : 'text-[#25A4C0]'
            }`}
          >
            {pushStatus === 'granted' ? 'مفعّلة' : 'تفعيل'}
          </span>
        </button>

        <div className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7FAFC] text-[#1E293B] text-xs font-bold flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#25A4C0]" />
            <span>{t.languageLabel}</span>
          </span>
          <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5">
            <button
              type="button"
              onClick={() => setLanguage('ar')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                language === 'ar'
                  ? 'bg-[#25A4C0] text-white'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              العربية
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                language === 'en'
                  ? 'bg-[#25A4C0] text-white'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              EN
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSwitchPortal('doctor')}
          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#EAF7FA] hover:bg-[#D5EFF6] text-[#1A7F96] text-xs font-extrabold flex items-center justify-between transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Stethoscope className="w-4 h-4 text-[#25A4C0]" aria-hidden="true" />
            <span>بوابة الأطباء المستقلة (دخول الكادر الطبي)</span>
          </span>
          <span className="text-[#1A7F96]">دخول</span>
        </button>

        <button
          type="button"
          onClick={onShowOnboarding}
          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F7FAFC] hover:bg-[#EAF7FA] text-[#1E293B] text-xs font-bold flex items-center justify-between transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#25A4C0]" aria-hidden="true" />
            <span>عرض شاشة الترحيب التعريفية</span>
          </span>
          <span className="text-[#25A4C0]">عرض</span>
        </button>

        <div className="pt-1">
          <PWAInstallButton />
        </div>
      </section>
    </div>
  );
}
