/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import { DEFAULT_PATIENT } from './data/clinicData';
import type {
  AppTab,
  Appointment,
  ChatMessage,
  DentalService,
  Doctor,
  ServiceName,
  WaitlistEntry,
} from './types/clinic';
import {
  createClinicAutoReply,
  formatCurrentArabicTime,
  formatDateISO,
  getNearestUpcomingAppointment,
} from './utils/bookingLogic';
import { ErrorBoundary } from './components/ErrorBoundary';
import { I18nProvider, useI18n } from './i18n/I18nContext';
import { ClinicProvider, useClinic } from './context/ClinicContext';
import { OnboardingScreen } from './components/OnboardingScreen';
import { HomeDashboard } from './components/HomeDashboard';
import { DoctorBookingScreen } from './components/DoctorBookingScreen';
import { AppointmentsTab } from './components/AppointmentsTab';
import { MessagesTab } from './components/MessagesTab';
import { ProfileTab } from './components/ProfileTab';
import { BottomNav } from './components/BottomNav';
import {
  AppointmentTicketModal,
  BookingConfirmationModal,
  QuickBookSheet,
} from './components/BookingModals';
import { AuthGateModal } from './components/AuthGateModal';
import { NotificationHistoryScreen } from './components/NotificationHistoryScreen';
import { ReviewModal } from './components/ReviewModal';
import { OfflineIndicator } from './components/PWAComponents';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { DoctorDashboard } from './components/doctor/DoctorDashboard';
import {
  bookAppointmentAtomically,
  cancelAppointmentAtomically,
  joinWaitlist,
  markAllNotificationsRead,
  markNotificationRead,
  rescheduleAppointmentAtomically,
  sendChatMessage,
  submitDoctorReview,
  updateUserProfileFields,
  updateWaitlistStatus,
} from './services/clinicService';
import { showClinicPushNotification } from './utils/browserPush';

const ONBOARDING_KEY = 'pearl_smile_onboarded_v2';

function PatientPortalApp() {
  const {
    firebaseUser,
    userProfile,
    role,
    setActivePortal,
    authModalOpen,
    setAuthModalOpen,
    signInWithGoogle,
    signOutUser,
    doctors,
    services,
    offers,
    faqs,
    clinicSettings,
    reviews,
    slotLocks,
    appointments,
    waitlist,
    notifications,
    patientChatMessages,
    medicalRecords,
    favoriteDoctorIds,
    toggleFavoriteDoctor,
    showToast,
  } = useClinic();

  const [hasSeenOnboarding, setHasSeenOnboarding] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(ONBOARDING_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [selectedService, setSelectedService] = useState<ServiceName>('الكل');
  const [authReason, setAuthReason] = useState<string | undefined>(undefined);

  // Booking & subscreen states
  const [bookingDoctor, setBookingDoctor] = useState<Doctor | null>(null);
  const [bookingPrefillService, setBookingPrefillService] = useState<
    string | undefined
  >(undefined);
  const [bookingPromoCode, setBookingPromoCode] = useState<string | undefined>(
    undefined
  );
  const [bookingWaitlistId, setBookingWaitlistId] = useState<string | undefined>(
    undefined
  );
  const [reschedulingAppointment, setReschedulingAppointment] =
    useState<Appointment | null>(null);
  const [showNotificationHistory, setShowNotificationHistory] = useState(false);

  // Modals
  const [quickBookOpen, setQuickBookOpen] = useState(false);
  const [ticketModalAppointment, setTicketModalAppointment] =
    useState<Appointment | null>(null);
  const [confirmationState, setConfirmationState] = useState<{
    appointment: Appointment;
    isRescheduled: boolean;
  } | null>(null);
  const [reviewingAppointment, setReviewingAppointment] =
    useState<Appointment | null>(null);

  // Guest local fallback chat messages when not signed in
  const [guestMessages, setGuestMessages] = useState<ChatMessage[]>(patientChatMessages);

  const myAppointments = useMemo(() => {
    if (!firebaseUser) return appointments;
    return appointments.filter((a) => a.patientUid === firebaseUser.uid);
  }, [appointments, firebaseUser]);

  const myWaitlist = useMemo(() => {
    if (!firebaseUser) return [];
    return waitlist.filter((w) => w.patientUid === firebaseUser.uid);
  }, [waitlist, firebaseUser]);

  const nearestAppointment = useMemo(
    () => getNearestUpcomingAppointment(myAppointments, formatDateISO(new Date())),
    [myAppointments]
  );

  const displayedChatMessages = firebaseUser ? patientChatMessages : guestMessages;

  const requireAuth = (reasonText: string): boolean => {
    if (firebaseUser) return true;
    setAuthReason(reasonText);
    setAuthModalOpen(true);
    return false;
  };

  const handleStartFromOnboarding = () => {
    setHasSeenOnboarding(true);
    try {
      window.localStorage.setItem(ONBOARDING_KEY, 'true');
    } catch {
      // ignore
    }
  };

  const handleOpenDoctorBooking = (
    doctor: Doctor,
    prefillService?: string,
    promoCode?: string,
    waitlistId?: string
  ) => {
    setQuickBookOpen(false);
    setReschedulingAppointment(null);
    setBookingPrefillService(prefillService);
    setBookingPromoCode(promoCode);
    setBookingWaitlistId(waitlistId);
    setBookingDoctor(doctor);
  };

  const handleStartReschedule = (appointment: Appointment) => {
    const docObj =
      doctors.find((d) => d.id === appointment.doctorId) ?? doctors[0];
    setTicketModalAppointment(null);
    setBookingPrefillService(appointment.service);
    setBookingPromoCode(appointment.promoCode);
    setBookingWaitlistId(undefined);
    setReschedulingAppointment(appointment);
    setBookingDoctor(docObj);
  };

  const handleConfirmBooking = async (payload: {
    doctor: Doctor;
    service: DentalService;
    dateISO: string;
    dateLabel: string;
    startMinute: number;
    timeSlot: string;
    notes: string;
    promoCode: string;
    reschedulingId?: string;
  }) => {
    if (
      !requireAuth(
        'لتأكيد حجز موعدك ومنع تعارض الأوقات وتفعيل تذكيرات 24 ساعة وساعتين، يرجى تسجيل الدخول بحساب Google.'
      )
    ) {
      return;
    }
    if (!firebaseUser) return;

    const existingBookings = appointments.map((a) => ({
      appointmentId: a.id,
      doctorId: a.doctorId,
      dateISO: a.dateISO,
      startMinute: a.startMinute ?? 960,
      endMinute: a.endMinute ?? 990,
      status: a.status,
    }));

    if (payload.reschedulingId && reschedulingAppointment) {
      const updated = await rescheduleAppointmentAtomically({
        appointment: reschedulingAppointment,
        newService: payload.service,
        newDateISO: payload.dateISO,
        newDateLabel: payload.dateLabel,
        newStartMinute: payload.startMinute,
        newNotes: payload.notes,
        settings: clinicSettings,
        doctorWorkingDays: payload.doctor.workingDays,
        doctorUserUid: payload.doctor.doctorUserUid,
        actorUid: firebaseUser.uid,
        actorName:
          userProfile?.displayName || firebaseUser.displayName || DEFAULT_PATIENT.name,
        actorRole: role,
        existingBookings,
        slotLocks,
      });
      setBookingDoctor(null);
      setReschedulingAppointment(null);
      setConfirmationState({ appointment: updated, isRescheduled: true });
      showClinicPushNotification(
        'تم تعديل موعدك بنجاح',
        `${updated.doctorName} — ${updated.dateLabel} الساعة ${updated.timeSlot}`
      );
      showToast('تم تعديل موعدك وتحديث الجدول بنجاح.');
    } else {
      const created = await bookAppointmentAtomically({
        patientUid: firebaseUser.uid,
        patientName:
          userProfile?.displayName || firebaseUser.displayName || DEFAULT_PATIENT.name,
        patientPhone: userProfile?.phone || '',
        patientFileNumber: userProfile?.fileNumber || '',
        doctor: payload.doctor,
        service: payload.service,
        dateISO: payload.dateISO,
        dateLabel: payload.dateLabel,
        startMinute: payload.startMinute,
        notes: payload.notes,
        promoCode: payload.promoCode,
        settings: clinicSettings,
        existingBookings,
        slotLocks,
        waitlistEntryId: bookingWaitlistId,
      });
      setBookingDoctor(null);
      setBookingWaitlistId(undefined);
      setConfirmationState({ appointment: created, isRescheduled: false });
      showClinicPushNotification(
        'تم تأكيد حجزك في عيادة لؤلؤة الابتسامة',
        `${created.doctorName} — ${created.dateLabel} الساعة ${created.timeSlot}`
      );
      showToast('تم تأكيد الحجز وحفظه في قاعدة البيانات بنجاح.');
    }
  };

  const handleJoinWaitlist = async (payload: {
    doctor: Doctor;
    serviceName: string;
    dateISO: string;
    dateLabel: string;
  }) => {
    if (
      !requireAuth(
        'للانضمام إلى قائمة الانتظار وتلقي تنبيه فوري عند إلغاء أي موعد، يرجى تسجيل الدخول أولاً.'
      )
    ) {
      return;
    }
    if (!firebaseUser) return;

    await joinWaitlist({
      patientUid: firebaseUser.uid,
      patientName:
        userProfile?.displayName || firebaseUser.displayName || DEFAULT_PATIENT.name,
      patientPhone: userProfile?.phone || '',
      doctorId: payload.doctor.id,
      doctorName: payload.doctor.name,
      serviceName: payload.serviceName,
      dateISO: payload.dateISO,
      dateLabel: payload.dateLabel,
    });
    showToast('تمت إضافتك لقائمة الانتظار وسننبهك فور توفر وقت متاح!');
  };

  const handleCancelAppointment = async (appointment: Appointment) => {
    if (!requireAuth('يرجى تسجيل الدخول لإلغاء الموعد.')) return;
    const docObj = doctors.find((d) => d.id === appointment.doctorId);
    await cancelAppointmentAtomically({
      appointment,
      actorRole: role,
      actorUid: firebaseUser?.uid,
      actorName:
        userProfile?.displayName || firebaseUser?.displayName || DEFAULT_PATIENT.name,
      doctorUserUid: docObj?.doctorUserUid,
      waitlistEntries: waitlist,
    });
    showToast('تم إلغاء الموعد وتحرير الفترة الزمنية.', 'info');
  };

  const handleSubmitReview = async (rating: number, comment: string) => {
    if (!firebaseUser || !reviewingAppointment) return;
    await submitDoctorReview({
      appointmentId: reviewingAppointment.id,
      doctorId: reviewingAppointment.doctorId,
      patientUid: firebaseUser.uid,
      patientName:
        userProfile?.displayName || firebaseUser.displayName || DEFAULT_PATIENT.name,
      rating,
      comment,
    });
    showToast('شكراً لك! تم نشر تقييمك للطبيب بنجاح.');
  };

  const handleSendMessage = async (text: string) => {
    if (firebaseUser) {
      await sendChatMessage({
        threadId: firebaseUser.uid,
        patientName:
          userProfile?.displayName || firebaseUser.displayName || DEFAULT_PATIENT.name,
        senderUid: firebaseUser.uid,
        senderRole: 'patient',
        text,
      });
    } else {
      const nowLabel = formatCurrentArabicTime(new Date());
      const userMsg: ChatMessage = {
        id: `guest-u-${Date.now()}`,
        sender: 'patient',
        text,
        timeLabel: nowLabel,
      };
      const autoReply: ChatMessage = {
        id: `guest-c-${Date.now() + 1}`,
        sender: 'clinic',
        text: `${createClinicAutoReply(text)} (سجّل دخولك للتواصل المباشر مع موظف الاستقبال).`,
        timeLabel: nowLabel,
      };
      setGuestMessages((prev) => [...prev, userMsg, autoReply]);
    }
  };

  const handleBookFromWaitlist = (entry: WaitlistEntry) => {
    const docObj = doctors.find((d) => d.id === entry.doctorId) ?? doctors[0];
    if (docObj) {
      handleOpenDoctorBooking(docObj, entry.serviceName, undefined, entry.id);
    }
  };

  const handleCancelWaitlist = async (waitlistId: string) => {
    await updateWaitlistStatus(waitlistId, 'cancelled');
    showToast('تمت إزالتك من قائمة الانتظار.', 'info');
  };

  const firstName =
    (userProfile?.displayName || firebaseUser?.displayName || DEFAULT_PATIENT.firstName).split(
      ' '
    )[0] || DEFAULT_PATIENT.firstName;

  return (
    <div className="min-h-screen bg-[#E9F2F6]">
      <div className="max-w-md mx-auto min-h-screen bg-[#F7FAFC] shadow-xl relative overflow-x-hidden">
        {!hasSeenOnboarding ? (
          <OnboardingScreen onStart={handleStartFromOnboarding} />
        ) : showNotificationHistory ? (
          <NotificationHistoryScreen
            notifications={notifications}
            onBack={() => setShowNotificationHistory(false)}
            onMarkRead={(id) => {
              if (firebaseUser) void markNotificationRead(id);
            }}
            onMarkAllRead={() => {
              if (firebaseUser) void markAllNotificationsRead(notifications);
            }}
            onPushPermissionChange={(enabled) => {
              if (firebaseUser) {
                void updateUserProfileFields(firebaseUser.uid, {
                  pushEnabled: enabled,
                });
              }
            }}
          />
        ) : bookingDoctor ? (
          <DoctorBookingScreen
            doctor={bookingDoctor}
            services={services}
            clinicSettings={clinicSettings}
            existingAppointments={appointments}
            slotLocks={slotLocks}
            doctorReviews={reviews.filter((r) => r.doctorId === bookingDoctor.id)}
            reschedulingAppointment={reschedulingAppointment}
            initialServiceName={bookingPrefillService}
            initialPromoCode={bookingPromoCode}
            isFavorite={favoriteDoctorIds.includes(bookingDoctor.id)}
            onToggleFavorite={toggleFavoriteDoctor}
            onBack={() => {
              setBookingDoctor(null);
              setReschedulingAppointment(null);
            }}
            onConfirmBooking={handleConfirmBooking}
            onJoinWaitlist={handleJoinWaitlist}
          />
        ) : (
          <>
            <main>
              {activeTab === 'home' && (
                <HomeDashboard
                  patientFirstName={firstName}
                  patientAvatar={firebaseUser?.photoURL || DEFAULT_PATIENT.avatar}
                  isSignedIn={Boolean(firebaseUser)}
                  userRole={role}
                  doctors={doctors}
                  services={services}
                  offers={offers}
                  nearestAppointment={nearestAppointment}
                  favoriteDoctorIds={favoriteDoctorIds}
                  notifications={notifications}
                  selectedService={selectedService}
                  onSelectService={setSelectedService}
                  onToggleFavorite={toggleFavoriteDoctor}
                  onOpenDoctorBooking={(docItem, srv, promo) =>
                    handleOpenDoctorBooking(docItem, srv, promo)
                  }
                  onRescheduleAppointment={handleStartReschedule}
                  onViewAppointmentDetails={setTicketModalAppointment}
                  onGoToAppointments={() => setActiveTab('appointments')}
                  onQuickBook={() => setQuickBookOpen(true)}
                  onMarkAllNotificationsRead={() => {
                    if (firebaseUser) void markAllNotificationsRead(notifications);
                  }}
                  onMarkNotificationRead={(id) => {
                    if (firebaseUser) void markNotificationRead(id);
                  }}
                  onOpenNotificationHistory={() => setShowNotificationHistory(true)}
                  onOpenAuthModal={() => {
                    setAuthReason(undefined);
                    setAuthModalOpen(true);
                  }}
                  onSwitchPortal={setActivePortal}
                />
              )}

              {activeTab === 'appointments' && (
                <AppointmentsTab
                  appointments={myAppointments}
                  waitlist={myWaitlist}
                  doctors={doctors}
                  onViewDetails={setTicketModalAppointment}
                  onReschedule={handleStartReschedule}
                  onCancelAppointment={handleCancelAppointment}
                  onRateAppointment={(appt) => {
                    if (requireAuth('يرجى تسجيل الدخول لتقييم الطبيب.')) {
                      setReviewingAppointment(appt);
                    }
                  }}
                  onBookFromWaitlist={handleBookFromWaitlist}
                  onCancelWaitlist={handleCancelWaitlist}
                  onQuickBook={() => setQuickBookOpen(true)}
                  onBookDoctorAgain={(docItem) => handleOpenDoctorBooking(docItem)}
                />
              )}

              {activeTab === 'messages' && (
                <MessagesTab
                  messages={displayedChatMessages}
                  onSendMessage={handleSendMessage}
                />
              )}

              {activeTab === 'profile' && (
                <ProfileTab
                  isSignedIn={Boolean(firebaseUser)}
                  userProfile={userProfile}
                  userRole={role}
                  userPhotoUrl={firebaseUser?.photoURL}
                  doctors={doctors}
                  faqs={faqs}
                  clinicSettings={clinicSettings}
                  favoriteDoctorIds={favoriteDoctorIds}
                  appointments={myAppointments}
                  medicalRecords={medicalRecords}
                  onToggleFavorite={toggleFavoriteDoctor}
                  onBookDoctor={(docItem) => handleOpenDoctorBooking(docItem)}
                  onShowOnboarding={() => setHasSeenOnboarding(false)}
                  onOpenNotificationHistory={() => setShowNotificationHistory(true)}
                  onOpenAuthModal={() => {
                    setAuthReason(undefined);
                    setAuthModalOpen(true);
                  }}
                  onSignOut={signOutUser}
                  onSwitchPortal={setActivePortal}
                />
              )}
            </main>

            <BottomNav
              activeTab={activeTab}
              onSelectTab={setActiveTab}
              onOpenQuickBook={() => setQuickBookOpen(true)}
              upcomingCount={
                myAppointments.filter(
                  (a) =>
                    (a.status === 'confirmed' ||
                      a.status === 'pending' ||
                      a.status === 'checked_in' ||
                      a.status === 'in_progress') &&
                    a.dateISO >= formatDateISO(new Date())
                ).length
              }
            />
          </>
        )}

        {/* Quick Book Bottom Sheet */}
        {quickBookOpen && (
          <QuickBookSheet
            doctors={doctors}
            onSelectDoctor={(docItem) => handleOpenDoctorBooking(docItem)}
            onClose={() => setQuickBookOpen(false)}
          />
        )}

        {/* Booking Confirmation Modal */}
        {confirmationState && (
          <BookingConfirmationModal
            appointment={confirmationState.appointment}
            isRescheduled={confirmationState.isRescheduled}
            onGoToAppointments={() => {
              setConfirmationState(null);
              setActiveTab('appointments');
            }}
            onGoHome={() => {
              setConfirmationState(null);
              setActiveTab('home');
            }}
          />
        )}

        {/* Appointment Ticket Details Modal */}
        {ticketModalAppointment && (
          <AppointmentTicketModal
            appointment={ticketModalAppointment}
            clinicSettings={clinicSettings}
            onClose={() => setTicketModalAppointment(null)}
            onReschedule={handleStartReschedule}
            onCancelAppointment={handleCancelAppointment}
          />
        )}

        {/* Verified Doctor Review Modal */}
        {reviewingAppointment && (
          <ReviewModal
            appointment={reviewingAppointment}
            onClose={() => setReviewingAppointment(null)}
            onSubmit={handleSubmitReview}
          />
        )}

        {/* Google Auth Gate Modal */}
        <AuthGateModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onSignInWithGoogle={signInWithGoogle}
          reason={authReason}
        />
      </div>
    </div>
  );
}

function AppRouter() {
  const { activePortal, role, toast } = useClinic();
  const { dir } = useI18n();
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const handler = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  return (
    <div dir={dir}>
      {/* Google Maps Platform Case A Demo Key Quota Banner */}
      {quotaExceeded && (
        <div className="sticky top-0 z-50 bg-amber-50 border-b border-amber-200 px-4 py-2.5 flex items-center justify-between gap-4 text-sm text-amber-900">
          <span>
            This app has reached its free Google Maps quota. To keep using Maps,
            connect your own API key in your app&apos;s settings.
          </span>
          <a
            href="https://developers.google.com/maps/get-started"
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 font-medium underline hover:text-amber-700"
          >
            Get an API key
          </a>
        </div>
      )}

      {/* Active Portal Routing with RBAC Guard */}
      {activePortal === 'admin' && role === 'admin' ? (
        <AdminDashboard />
      ) : activePortal === 'doctor' ? (
        <DoctorDashboard />
      ) : (
        <PatientPortalApp />
      )}

      {/* Floating Arabic Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed top-5 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-2xl shadow-xl border text-xs font-extrabold flex items-center gap-2 max-w-[90vw] ${
            toast.tone === 'error'
              ? 'bg-rose-600 text-white border-rose-500'
              : toast.tone === 'info'
              ? 'bg-slate-900 text-white border-slate-700'
              : 'bg-[#1A7F96] text-white border-[#35B8D4]'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : toast.tone === 'info' ? (
            <Info className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Offline PWA Banner */}
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <I18nProvider>
        <ClinicProvider>
          <AppRouter />
        </ClinicProvider>
      </I18nProvider>
    </ErrorBoundary>
  );
}
