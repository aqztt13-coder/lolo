import { useState } from 'react';
import {
  BarChart3,
  BriefcaseMedical,
  Calendar,
  CalendarClock,
  LogOut,
  Menu,
  MessageSquare,
  Smartphone,
  Stethoscope,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { useClinic } from '../../context/ClinicContext';
import { exportClinicBackupJson } from '../../services/clinicService';
import { ToothEmblem } from '../ToothIllustration';
import {
  AdminDoctorsPanel,
  AdminOffersPanel,
  AdminSchedulePanel,
  AdminServicesPanel,
} from './AdminCatalogPanels';
import {
  AdminAnalyticsPanel,
  AdminAppointmentsPanel,
  AdminMessagingPanel,
  AdminPatientsPanel,
} from './AdminOperationsPanels';

type AdminSection =
  | 'overview'
  | 'appointments'
  | 'doctors'
  | 'services'
  | 'schedule'
  | 'patients'
  | 'offers'
  | 'messages';

export function AdminDashboard() {
  const {
    firebaseUser,
    userProfile,
    doctors,
    services,
    offers,
    faqs,
    clinicSettings,
    reviews,
    slotLocks,
    appointments,
    waitlist,
    chatThreads,
    medicalRecords,
    receptionRequests,
    allUsers,
    setActivePortal,
    signOutUser,
    showToast,
  } = useClinic();

  const [section, setSection] = useState<AdminSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const unreadMessages = chatThreads.reduce((sum, t) => sum + t.unreadByAdmin, 0);
  const pendingDoctorRequests = receptionRequests.filter(
    (r) => r.status === 'pending'
  ).length;

  const navItems: Array<{
    key: AdminSection;
    label: string;
    icon: typeof BarChart3;
    badge?: number;
  }> = [
    { key: 'overview', label: 'التقارير والتحليلات', icon: BarChart3 },
    {
      key: 'appointments',
      label: 'إدارة المواعيد',
      icon: Calendar,
      badge:
        appointments.filter((a) => a.status === 'pending').length +
          pendingDoctorRequests || undefined,
    },
    { key: 'doctors', label: 'إدارة الأطباء', icon: Stethoscope },
    { key: 'services', label: 'إدارة الخدمات والأسعار', icon: BriefcaseMedical },
    { key: 'schedule', label: 'الجداول والعطل', icon: CalendarClock },
    { key: 'patients', label: 'المرضى والصلاحيات', icon: Users },
    { key: 'offers', label: 'العروض والخصومات', icon: Tag },
    {
      key: 'messages',
      label: 'رسائل الاستقبال',
      icon: MessageSquare,
      badge: unreadMessages || undefined,
    },
  ];

  const handleExportBackup = async () => {
    await exportClinicBackupJson({
      settings: clinicSettings,
      doctors,
      services,
      offers,
      faqs,
      appointments,
      waitlist,
      reviews,
      patients: allUsers,
      medicalRecords,
    });
    showToast('تم تنزيل النسخة الاحتياطية لقاعدة بيانات العيادة بنجاح.');
  };

  return (
    <div className="min-h-screen bg-[#F7FAFC] text-[#1E293B]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200/80 px-4 lg:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="قائمة الإدارة"
            className="lg:hidden w-10 h-10 rounded-xl bg-[#F7FAFC] flex items-center justify-center text-slate-700 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-l from-[#1A7F96] to-[#35B8D4] flex items-center justify-center shrink-0">
            <ToothEmblem className="w-6 h-6" variant="white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm lg:text-base font-extrabold text-[#1E293B] truncate">
              لوحة الإدارة والاستقبال — عيادة لؤلؤة الابتسامة
            </h1>
            <p className="text-[11px] text-slate-500 truncate">
              {userProfile?.displayName} ({userProfile?.email})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActivePortal('doctor')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EAF7FA] hover:bg-[#25A4C0] text-[#1A7F96] hover:text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <Stethoscope className="w-3.5 h-3.5" />
            <span>لوحة الطبيب</span>
          </button>
          <button
            type="button"
            onClick={() => setActivePortal('patient')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F7FAFC] hover:bg-slate-200/70 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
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

      <div className="max-w-7xl mx-auto flex">
        {/* Sidebar */}
        <aside
          className={`${
            mobileMenuOpen ? 'fixed inset-y-16 right-0 z-40 block w-64 shadow-2xl' : 'hidden'
          } lg:block lg:static lg:w-64 shrink-0 bg-white border-l border-slate-200/80 min-h-[calc(100vh-64px)] p-4`}
        >
          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setSection(item.key);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full px-3.5 py-3 rounded-xl text-xs font-bold flex items-center justify-between transition-colors cursor-pointer ${
                    active
                      ? 'bg-gradient-to-l from-[#1A7F96] to-[#25A4C0] text-white shadow-sm'
                      : 'text-slate-600 hover:bg-[#F7FAFC] hover:text-[#1E293B]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        active
                          ? 'bg-white text-[#1A7F96]'
                          : 'bg-rose-500 text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 p-4 lg:p-6 min-w-0">
          {section === 'overview' && (
            <AdminAnalyticsPanel
              appointments={appointments}
              waitlist={waitlist}
              doctors={doctors}
              services={services}
              patients={allUsers}
              onExportBackup={handleExportBackup}
            />
          )}
          {section === 'appointments' && (
            <AdminAppointmentsPanel
              appointments={appointments}
              waitlist={waitlist}
              receptionRequests={receptionRequests}
              doctors={doctors}
              services={services}
              settings={clinicSettings}
              slotLocks={slotLocks}
              adminUid={firebaseUser?.uid || ''}
              adminName={userProfile?.displayName || 'فريق الاستقبال'}
              onNotify={(msg, tone) => showToast(msg, tone || 'success')}
            />
          )}
          {section === 'doctors' && (
            <AdminDoctorsPanel
              doctors={doctors}
              services={services}
              onNotify={(msg, tone) => showToast(msg, tone || 'success')}
            />
          )}
          {section === 'services' && (
            <AdminServicesPanel
              services={services}
              onNotify={(msg, tone) => showToast(msg, tone || 'success')}
            />
          )}
          {section === 'schedule' && (
            <AdminSchedulePanel
              settings={clinicSettings}
              onNotify={(msg, tone) => showToast(msg, tone || 'success')}
            />
          )}
          {section === 'patients' && (
            <AdminPatientsPanel
              patients={allUsers}
              appointments={appointments}
              medicalRecords={medicalRecords}
              doctors={doctors}
              onNotify={(msg, tone) => showToast(msg, tone || 'success')}
            />
          )}
          {section === 'offers' && (
            <AdminOffersPanel
              offers={offers}
              services={services}
              onNotify={(msg, tone) => showToast(msg, tone || 'success')}
            />
          )}
          {section === 'messages' && (
            <AdminMessagingPanel
              threads={chatThreads}
              adminUid={firebaseUser?.uid || ''}
              onNotify={(msg, tone) => showToast(msg, tone || 'success')}
            />
          )}
        </main>
      </div>
    </div>
  );
}
