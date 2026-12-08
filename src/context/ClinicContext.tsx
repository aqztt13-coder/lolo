import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../firebase';
import {
  DEFAULT_CLINIC_SETTINGS,
  DEFAULT_FAQS,
  DEFAULT_OFFERS,
  DEFAULT_PATIENT,
  DEFAULT_REVIEWS,
  DEFAULT_SERVICES,
  DOCTORS,
  INITIAL_CHAT_MESSAGES,
  INITIAL_NOTIFICATIONS,
} from '../data/clinicData';
import type {
  Appointment,
  AuditLog,
  ChatMessage,
  ChatThread,
  ClinicFaq,
  ClinicOffer,
  ClinicSettings,
  DentalService,
  Doctor,
  DoctorReview,
  MedicalRecord,
  NotificationItem,
  PortalView,
  ReceptionRequest,
  SlotLock,
  UserProfile,
  UserRole,
  WaitlistEntry,
} from '../types/clinic';
import {
  createNotificationRecord,
  formatRelativeArabicTime,
  seedClinicCatalogIfEmpty,
  timestampToISO,
  updateUserProfileFields,
  updateWaitlistStatus,
} from '../services/clinicService';
import {
  computeRealTimeSlots,
  evaluateDueReminders,
} from '../utils/schedulingEngine';
import { createInitialSeedAppointments } from '../utils/bookingLogic';
import { showClinicPushNotification } from '../utils/browserPush';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface ClinicContextValue {
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  userProfile: UserProfile | null;
  role: UserRole;
  activePortal: PortalView;
  setActivePortal: (portal: PortalView) => void;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  signInWithGoogle: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  // Catalog (live from Firestore with Arabic default fallbacks)
  doctors: Doctor[];
  services: DentalService[];
  offers: ClinicOffer[];
  faqs: ClinicFaq[];
  clinicSettings: ClinicSettings;
  reviews: DoctorReview[];
  slotLocks: SlotLock[];
  // Operational data (scoped by RBAC)
  appointments: Appointment[];
  waitlist: WaitlistEntry[];
  notifications: NotificationItem[];
  chatThreads: ChatThread[];
  patientChatMessages: ChatMessage[];
  medicalRecords: MedicalRecord[];
  receptionRequests: ReceptionRequest[];
  auditLogs: AuditLog[];
  allUsers: UserProfile[];
  // Local/synced favorites
  favoriteDoctorIds: string[];
  toggleFavoriteDoctor: (doctorId: string) => Promise<void>;
  // Toasts
  toast: ToastMessage | null;
  showToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

const ClinicContext = createContext<ClinicContextValue | null>(null);

const LOCAL_FAVS_KEY = 'pearl_smile_guest_favs';

export function ClinicProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [role, setRole] = useState<UserRole>('patient');
  const [activePortal, setActivePortalState] = useState<PortalView>(() => {
    if (typeof window !== 'undefined') {
      if (
        window.location.pathname.startsWith('/doctor') ||
        window.location.hash === '#doctor'
      ) {
        return 'doctor';
      }
    }
    return 'patient';
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Public catalog states
  const [rawDoctors, setRawDoctors] = useState<Doctor[]>(DOCTORS);
  const [services, setServices] = useState<DentalService[]>(DEFAULT_SERVICES);
  const [offers, setOffers] = useState<ClinicOffer[]>(DEFAULT_OFFERS);
  const [faqs, setFaqs] = useState<ClinicFaq[]>(DEFAULT_FAQS);
  const [clinicSettings, setClinicSettings] = useState<ClinicSettings>(
    DEFAULT_CLINIC_SETTINGS
  );
  const [reviews, setReviews] = useState<DoctorReview[]>(DEFAULT_REVIEWS);
  const [slotLocks, setSlotLocks] = useState<SlotLock[]>([]);

  // Scoped operational states
  const [appointments, setAppointments] = useState<Appointment[]>(() =>
    createInitialSeedAppointments()
  );
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    INITIAL_NOTIFICATIONS
  );
  const [chatThreads, setChatThreads] = useState<ChatThread[]>([]);
  const [patientChatMessages, setPatientChatMessages] = useState<ChatMessage[]>(
    INITIAL_CHAT_MESSAGES
  );
  const [medicalRecords, setMedicalRecords] = useState<MedicalRecord[]>([]);
  const [receptionRequests, setReceptionRequests] = useState<ReceptionRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);

  // Guest favorites fallback
  const [guestFavs, setGuestFavs] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem(LOCAL_FAVS_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return ['dr-sara'];
  });

  // Toast state
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const reminderSentRef = useRef<Set<string>>(new Set());
  const waitlistNotifiedRef = useRef<Set<string>>(new Set());

  const showToast = (text: string, tone: 'success' | 'error' | 'info' = 'success') => {
    setToast({ id: String(Date.now()), text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
  };

  // Test Firestore connection once at startup
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // 1. Auth & User Profile / RBAC Bootstrap
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserProfile(null);
        setRole('patient');
        const isDoctorUrl =
          typeof window !== 'undefined' &&
          (window.location.pathname.startsWith('/doctor') ||
            window.location.hash === '#doctor');
        setActivePortalState(isDoctorUrl ? 'doctor' : 'patient');
        setAppointments(createInitialSeedAppointments());
        setWaitlist([]);
        setNotifications(INITIAL_NOTIFICATIONS);
        setChatThreads([]);
        setPatientChatMessages(INITIAL_CHAT_MESSAGES);
        setMedicalRecords([]);
        setReceptionRequests([]);
        setAuditLogs([]);
        setAllUsers([]);
        setAuthReady(true);
        return;
      }

      try {
        const isBootstrappedAdmin =
          user.emailVerified && user.email === ADMIN_BOOTSTRAP_EMAIL;

        // Check /admins/{uid}
        let hasAdminDoc = false;
        try {
          const adminSnap = await getDoc(doc(db, 'admins', user.uid));
          hasAdminDoc = adminSnap.exists();
        } catch {
          hasAdminDoc = false;
        }

        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);

        let resolvedProfile: UserProfile;
        if (userSnap.exists()) {
          const data = userSnap.data();
          const storedRole = (data.role as UserRole) || 'patient';
          const effectiveRole: UserRole =
            isBootstrappedAdmin || hasAdminDoc ? 'admin' : storedRole;

          resolvedProfile = {
            uid: user.uid,
            displayName: data.displayName || user.displayName || DEFAULT_PATIENT.name,
            email: data.email || user.email || '',
            phone: data.phone || '',
            fileNumber: data.fileNumber || `ملف #${user.uid.slice(0, 5).toUpperCase()}`,
            role: effectiveRole,
            linkedDoctorId: data.linkedDoctorId || '',
            favoriteDoctorIds: Array.isArray(data.favoriteDoctorIds)
              ? data.favoriteDoctorIds
              : [],
            language: data.language === 'en' ? 'en' : 'ar',
            pushEnabled: Boolean(data.pushEnabled),
            createdAt: timestampToISO(data.createdAt),
            updatedAt: timestampToISO(data.updatedAt),
          };
        } else {
          const initialRole: UserRole =
            isBootstrappedAdmin || hasAdminDoc ? 'admin' : 'patient';
          const displayName = user.displayName || DEFAULT_PATIENT.name;
          const fileNumber = `ملف #${Math.floor(2000 + Math.random() * 7999)}`;

          await setDoc(userRef, {
            uid: user.uid,
            displayName,
            email: user.email || '',
            phone: '',
            fileNumber,
            role: initialRole,
            linkedDoctorId: '',
            favoriteDoctorIds: guestFavs,
            language: 'ar',
            pushEnabled: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          resolvedProfile = {
            uid: user.uid,
            displayName,
            email: user.email || '',
            phone: '',
            fileNumber,
            role: initialRole,
            linkedDoctorId: '',
            favoriteDoctorIds: guestFavs,
            language: 'ar',
            pushEnabled: false,
          };
        }

        setUserProfile(resolvedProfile);
        setRole(resolvedProfile.role);

        // Seed clinic catalog once automatically if signed in as Admin
        if (resolvedProfile.role === 'admin') {
          void seedClinicCatalogIfEmpty();
        }
      } catch (error) {
        console.error('Error loading user profile:', error);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Public Catalog Real-Time Listeners (always active for Patient browsing & live slots)
  useEffect(() => {
    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'doctors'), limit(30)),
        (snap) => {
          if (!snap.empty) {
            const list = snap.docs.map((d) => ({ ...(d.data() as Doctor), id: d.id }));
            setRawDoctors(list);
          }
        },
        (err) => console.warn('Doctors listener fallback:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'services'), limit(30)),
        (snap) => {
          if (!snap.empty) {
            setServices(
              snap.docs.map((d) => ({ ...(d.data() as DentalService), id: d.id }))
            );
          }
        },
        (err) => console.warn('Services listener fallback:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'offers'), limit(20)),
        (snap) => {
          if (!snap.empty) {
            setOffers(snap.docs.map((d) => ({ ...(d.data() as ClinicOffer), id: d.id })));
          }
        },
        (err) => console.warn('Offers listener fallback:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'faqs'), limit(30)),
        (snap) => {
          if (!snap.empty) {
            const list = snap.docs
              .map((d) => ({ ...(d.data() as ClinicFaq), id: d.id }))
              .sort((a, b) => a.order - b.order);
            setFaqs(list);
          }
        },
        (err) => console.warn('FAQs listener fallback:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'clinicSettings', 'main'),
        (snap) => {
          if (snap.exists()) {
            setClinicSettings(snap.data() as ClinicSettings);
          }
        },
        (err) => console.warn('Settings listener fallback:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'reviews'), limit(100)),
        (snap) => {
          if (!snap.empty) {
            const liveReviews = snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                appointmentId: data.appointmentId,
                doctorId: data.doctorId,
                patientUid: data.patientUid,
                patientName: data.patientName,
                rating: Number(data.rating) || 5,
                comment: data.comment || '',
                createdAt: timestampToISO(data.createdAt),
              } as DoctorReview;
            });
            setReviews([...liveReviews, ...DEFAULT_REVIEWS]);
          }
        },
        (err) => console.warn('Reviews listener fallback:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'slotLocks'), limit(300)),
        (snap) => {
          setSlotLocks(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                doctorId: data.doctorId,
                dateISO: data.dateISO,
                blockMinute: Number(data.blockMinute),
                appointmentId: data.appointmentId,
                patientUid: data.patientUid,
              } as SlotLock;
            })
          );
        },
        (err) => console.warn('SlotLocks listener fallback:', err.message)
      )
    );

    return () => unsubs.forEach((u) => u());
  }, []);

  // 3. Authenticated & Role-Scoped Real-Time Listeners (strictly gated on authReady)
  useEffect(() => {
    if (!authReady || !firebaseUser || !userProfile) return;

    const uid = firebaseUser.uid;
    const unsubs: Array<() => void> = [];

    // Live own profile updates
    unsubs.push(
      onSnapshot(
        doc(db, 'users', uid),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            setUserProfile((prev) =>
              prev
                ? {
                    ...prev,
                    displayName: data.displayName || prev.displayName,
                    phone: data.phone || '',
                    favoriteDoctorIds: Array.isArray(data.favoriteDoctorIds)
                      ? data.favoriteDoctorIds
                      : [],
                    language: data.language === 'en' ? 'en' : 'ar',
                    pushEnabled: Boolean(data.pushEnabled),
                    linkedDoctorId: data.linkedDoctorId || prev.linkedDoctorId,
                  }
                : prev
            );
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
      )
    );

    // Appointments listener scoped strictly to RBAC
    const apptQuery =
      role === 'admin'
        ? query(collection(db, 'appointments'), limit(150))
        : role === 'doctor' && userProfile.linkedDoctorId
        ? query(
            collection(db, 'appointments'),
            where('doctorId', '==', userProfile.linkedDoctorId),
            limit(100)
          )
        : query(
            collection(db, 'appointments'),
            where('patientUid', '==', uid),
            limit(100)
          );

    unsubs.push(
      onSnapshot(
        apptQuery,
        (snap) => {
          const list = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              referenceNumber: data.referenceNumber,
              patientUid: data.patientUid,
              patientName: data.patientName,
              patientPhone: data.patientPhone,
              patientFileNumber: data.patientFileNumber || '',
              doctorId: data.doctorId,
              doctorName: data.doctorName,
              doctorSpecialty: data.doctorSpecialty || '',
              doctorAvatar: data.doctorAvatar || DOCTORS[0].avatar,
              serviceId: data.serviceId,
              service: data.serviceName || data.service || '',
              serviceName: data.serviceName || data.service || '',
              durationMinutes: Number(data.durationMinutes) || 30,
              dateISO: data.dateISO,
              dateLabel: data.dateLabel,
              startMinute: Number(data.startMinute) || 960,
              endMinute: Number(data.endMinute) || 990,
              timeSlot: data.timeSlot,
              notes: data.notes || '',
              promoCode: data.promoCode || '',
              status: data.status,
              visitNotes: data.visitNotes || '',
              treatmentPlan: data.treatmentPlan || '',
              reviewed: Boolean(data.reviewed),
              createdAt: timestampToISO(data.createdAt),
            } as Appointment;
          });
          setAppointments(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'appointments')
      )
    );

    // Waitlist listener scoped by role
    const waitlistQuery =
      role === 'admin'
        ? query(collection(db, 'waitlist'), limit(100))
        : role === 'doctor' && userProfile.linkedDoctorId
        ? query(
            collection(db, 'waitlist'),
            where('doctorId', '==', userProfile.linkedDoctorId),
            limit(60)
          )
        : query(
            collection(db, 'waitlist'),
            where('patientUid', '==', uid),
            limit(40)
          );

    unsubs.push(
      onSnapshot(
        waitlistQuery,
        (snap) => {
          setWaitlist(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                patientUid: data.patientUid,
                patientName: data.patientName,
                patientPhone: data.patientPhone,
                doctorId: data.doctorId,
                doctorName: data.doctorName,
                serviceName: data.serviceName,
                dateISO: data.dateISO,
                dateLabel: data.dateLabel,
                status: data.status,
                createdAt: timestampToISO(data.createdAt),
              } as WaitlistEntry;
            })
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'waitlist')
      )
    );

    // Notifications listener for current user
    const notifQuery = query(
      collection(db, 'notifications'),
      where('userId', '==', uid),
      limit(60)
    );
    unsubs.push(
      onSnapshot(
        notifQuery,
        (snap) => {
          const list = snap.docs
            .map((d) => {
              const data = d.data();
              const iso = timestampToISO(data.createdAt);
              return {
                id: d.id,
                userId: data.userId,
                title: data.title,
                body: data.body,
                type: data.type,
                appointmentId: data.appointmentId,
                read: Boolean(data.read),
                createdAt: iso,
                timeLabel: formatRelativeArabicTime(iso),
              } as NotificationItem;
            })
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setNotifications(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
      )
    );

    // Patient chat messages listener (own thread)
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'chatThreads', uid, 'messages'),
          orderBy('createdAt', 'asc'),
          limit(100)
        ),
        (snap) => {
          if (snap.empty) {
            setPatientChatMessages(INITIAL_CHAT_MESSAGES);
          } else {
            setPatientChatMessages(
              snap.docs.map((d) => {
                const data = d.data();
                const iso = timestampToISO(data.createdAt);
                const dt = new Date(iso);
                const hrs = dt.getHours();
                const period = hrs >= 12 ? 'م' : 'ص';
                const h12 = hrs % 12 || 12;
                const timeLabel = `${String(h12).padStart(2, '0')}:${String(
                  dt.getMinutes()
                ).padStart(2, '0')} ${period}`;
                return {
                  id: d.id,
                  sender: data.senderRole === 'patient' ? 'patient' : 'clinic',
                  senderUid: data.senderUid,
                  text: data.text,
                  timeLabel,
                  createdAt: iso,
                } as ChatMessage;
              })
            );
          }
        },
        () => {
          // Thread may not exist until first message is sent
          setPatientChatMessages(INITIAL_CHAT_MESSAGES);
        }
      )
    );

    // Medical records listener scoped by role
    const medQuery =
      role === 'admin'
        ? query(collection(db, 'medicalRecords'), limit(100))
        : role === 'doctor' && userProfile.linkedDoctorId
        ? query(
            collection(db, 'medicalRecords'),
            where('doctorId', '==', userProfile.linkedDoctorId),
            limit(100)
          )
        : query(
            collection(db, 'medicalRecords'),
            where('patientUid', '==', uid),
            limit(50)
          );

    unsubs.push(
      onSnapshot(
        medQuery,
        (snap) => {
          setMedicalRecords(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                patientUid: data.patientUid,
                patientName: data.patientName,
                doctorId: data.doctorId,
                doctorName: data.doctorName,
                appointmentId: data.appointmentId,
                diagnosis: data.diagnosis,
                treatment: data.treatment,
                prescription: data.prescription || '',
                notes: data.notes || '',
                createdAt: timestampToISO(data.createdAt),
                updatedAt: timestampToISO(data.updatedAt),
              } as MedicalRecord;
            })
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'medicalRecords')
      )
    );

    // Doctor-to-Reception Requests & Immutable Audit Trail (Admin sees all; Doctor sees strictly own doctorId)
    if (role === 'admin' || (role === 'doctor' && userProfile.linkedDoctorId)) {
      const reqQuery =
        role === 'admin'
          ? query(collection(db, 'receptionRequests'), limit(80))
          : query(
              collection(db, 'receptionRequests'),
              where('doctorId', '==', userProfile.linkedDoctorId),
              limit(50)
            );

      unsubs.push(
        onSnapshot(
          reqQuery,
          (snap) => {
            const list = snap.docs
              .map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  appointmentId: data.appointmentId,
                  doctorId: data.doctorId,
                  doctorName: data.doctorName,
                  patientUid: data.patientUid,
                  patientName: data.patientName,
                  requestType: data.requestType,
                  reason: data.reason,
                  proposedDateISO: data.proposedDateISO || '',
                  proposedTimeSlot: data.proposedTimeSlot || '',
                  status: data.status,
                  adminResponse: data.adminResponse || '',
                  createdAt: timestampToISO(data.createdAt),
                  updatedAt: timestampToISO(data.updatedAt),
                } as ReceptionRequest;
              })
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setReceptionRequests(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'receptionRequests')
        )
      );

      const auditQuery =
        role === 'admin'
          ? query(collection(db, 'auditLogs'), limit(120))
          : query(
              collection(db, 'auditLogs'),
              where('doctorId', '==', userProfile.linkedDoctorId),
              limit(80)
            );

      unsubs.push(
        onSnapshot(
          auditQuery,
          (snap) => {
            const list = snap.docs
              .map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  entityType: data.entityType,
                  entityId: data.entityId,
                  doctorId: data.doctorId,
                  patientUid: data.patientUid || '',
                  actorUid: data.actorUid,
                  actorName: data.actorName,
                  actorRole: data.actorRole,
                  action: data.action,
                  previousValue: data.previousValue || '',
                  newValue: data.newValue || '',
                  details: data.details || '',
                  createdAt: timestampToISO(data.createdAt),
                } as AuditLog;
              })
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setAuditLogs(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'auditLogs')
        )
      );
    } else {
      setReceptionRequests([]);
      setAuditLogs([]);
    }

    // Admin-only listeners: all users + all chat threads
    if (role === 'admin') {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(100)),
          (snap) => {
            setAllUsers(
              snap.docs.map((d) => {
                const data = d.data();
                return {
                  uid: d.id,
                  displayName: data.displayName || 'مراجع',
                  email: data.email || '',
                  phone: data.phone || '',
                  fileNumber: data.fileNumber || '',
                  role: (data.role as UserRole) || 'patient',
                  linkedDoctorId: data.linkedDoctorId || '',
                  favoriteDoctorIds: Array.isArray(data.favoriteDoctorIds)
                    ? data.favoriteDoctorIds
                    : [],
                  language: data.language === 'en' ? 'en' : 'ar',
                  pushEnabled: Boolean(data.pushEnabled),
                  createdAt: timestampToISO(data.createdAt),
                  updatedAt: timestampToISO(data.updatedAt),
                } as UserProfile;
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'users')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'chatThreads'), limit(50)),
          (snap) => {
            setChatThreads(
              snap.docs
                .map((d) => {
                  const data = d.data();
                  return {
                    patientUid: d.id,
                    patientName: data.patientName || 'مراجع',
                    lastMessage: data.lastMessage || '',
                    unreadByAdmin: Number(data.unreadByAdmin) || 0,
                    unreadByPatient: Number(data.unreadByPatient) || 0,
                    updatedAt: timestampToISO(data.updatedAt),
                  } as ChatThread;
                })
                .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'chatThreads')
        )
      );
    }

    return () => unsubs.forEach((u) => u());
  }, [authReady, firebaseUser, role, userProfile?.linkedDoctorId]);

  // 4. Automated 24h and 2h Appointment Reminder Engine
  useEffect(() => {
    if (!firebaseUser || appointments.length === 0) return;

    const runReminderCheck = async () => {
      const existingIds = new Set([
        ...notifications.map((n) => n.id),
        ...Array.from(reminderSentRef.current),
      ]);
      const myAppts = appointments
        .filter((a) => {
          const isReminderEligible = a.status === 'confirmed';
          if (!isReminderEligible) return false;
          if (role === 'doctor' && userProfile?.linkedDoctorId) {
            return a.doctorId === userProfile.linkedDoctorId;
          }
          return a.patientUid === firebaseUser.uid;
        })
        .map((a) => ({
          id: a.id,
          doctorName:
            role === 'doctor' && userProfile?.linkedDoctorId
              ? `المراجع ${a.patientName || 'مراجع'}`
              : a.doctorName,
          serviceName: a.serviceName || a.service,
          dateISO: a.dateISO,
          startMinute: a.startMinute ?? 960,
          timeSlot: a.timeSlot,
          status: a.status,
        }));

      const due = evaluateDueReminders(myAppts, existingIds, new Date());
      for (const item of due) {
        const scopedNotifId =
          role === 'doctor' ? `doc_${item.notifId}` : item.notifId;
        if (existingIds.has(scopedNotifId)) continue;
        reminderSentRef.current.add(scopedNotifId);
        try {
          await createNotificationRecord({
            id: scopedNotifId,
            userId: firebaseUser.uid,
            title: item.title,
            body: item.body,
            type: item.type,
            appointmentId: item.appointmentId,
          });
          showClinicPushNotification(item.title, item.body);
          showToast(item.title, 'info');
        } catch {
          // ignore duplicate race
        }
      }
    };

    void runReminderCheck();
    const timer = window.setInterval(runReminderCheck, 60_000);
    return () => window.clearInterval(timer);
  }, [firebaseUser, appointments, notifications, role, userProfile?.linkedDoctorId]);

  // 5. Automated Patient Waitlist Availability Watcher (triggers when cancelled slot frees up)
  useEffect(() => {
    if (!firebaseUser || waitlist.length === 0) return;
    const myWaiting = waitlist.filter(
      (w) => w.patientUid === firebaseUser.uid && w.status === 'waiting'
    );
    if (myWaiting.length === 0) return;

    for (const entry of myWaiting) {
      if (waitlistNotifiedRef.current.has(entry.id)) continue;
      const docObj = rawDoctors.find((d) => d.id === entry.doctorId);
      const srvObj = services.find((s) => s.name === entry.serviceName);
      const lockedMins = slotLocks
        .filter((l) => l.doctorId === entry.doctorId && l.dateISO === entry.dateISO)
        .map((l) => l.blockMinute);

      const result = computeRealTimeSlots({
        doctorId: entry.doctorId,
        dateISO: entry.dateISO,
        durationMinutes: srvObj?.durationMinutes || 30,
        config: clinicSettings,
        doctorWorkingDays: docObj?.workingDays,
        existingBookings: [],
        lockedBlockMinutes: lockedMins,
        now: new Date(),
      });

      const firstOpen = result.slots.find((s) => s.available);
      if (firstOpen) {
        waitlistNotifiedRef.current.add(entry.id);
        void (async () => {
          try {
            await updateWaitlistStatus(entry.id, 'notified');
            const title = 'أصبح هناك موعد متاح من قائمة الانتظار!';
            const body = `توفّر وقت متاح الساعة ${firstOpen.label} مع ${entry.doctorName} يوم ${entry.dateLabel}.`;
            await createNotificationRecord({
              id: `wl_open_${entry.id}`,
              userId: firebaseUser.uid,
              title,
              body,
              type: 'waitlist',
            });
            showClinicPushNotification(title, body);
            showToast(title, 'info');
          } catch {
            // ignore
          }
        })();
      }
    }
  }, [firebaseUser, waitlist, slotLocks, rawDoctors, services, clinicSettings]);

  // Merge live patient reviews into doctor ratings cleanly
  const doctors = useMemo(() => {
    return rawDoctors.map((docItem) => {
      const liveForDoc = reviews.filter(
        (r) => r.doctorId === docItem.id && !r.id.startsWith('rev-seed-')
      );
      if (liveForDoc.length === 0) return docItem;
      const baseTotal = docItem.rating * docItem.reviewCount;
      const liveSum = liveForDoc.reduce((sum, r) => sum + r.rating, 0);
      const newCount = docItem.reviewCount + liveForDoc.length;
      const avg = Math.round(((baseTotal + liveSum) / Math.max(1, newCount)) * 10) / 10;
      return { ...docItem, rating: avg, reviewCount: newCount };
    });
  }, [rawDoctors, reviews]);

  const favoriteDoctorIds = userProfile ? userProfile.favoriteDoctorIds : guestFavs;

  const toggleFavoriteDoctor = async (doctorId: string) => {
    const exists = favoriteDoctorIds.includes(doctorId);
    const updated = exists
      ? favoriteDoctorIds.filter((id) => id !== doctorId)
      : [...favoriteDoctorIds, doctorId];

    if (firebaseUser && userProfile) {
      setUserProfile({ ...userProfile, favoriteDoctorIds: updated });
      await updateUserProfileFields(firebaseUser.uid, { favoriteDoctorIds: updated });
    } else {
      setGuestFavs(updated);
      try {
        window.localStorage.setItem(LOCAL_FAVS_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
    }
    showToast(
      exists ? 'تمت إزالة الطبيب من المفضلة' : 'تم حفظ الطبيب في قائمة المفضلة',
      'info'
    );
  };

  const signInWithGoogle = async (): Promise<boolean> => {
    try {
      await signInWithPopup(auth, googleProvider);
      setAuthModalOpen(false);
      showToast('تم تسجيل الدخول بنجاح! جميع بياناتك متزامنة الآن.');
      return true;
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('تعذر تسجيل الدخول عبر Google. يرجى المحاولة مجدداً.', 'error');
      }
      return false;
    }
  };

  const signOutUser = async () => {
    try {
      await signOut(auth);
      setActivePortalState('patient');
      showToast('تم تسجيل الخروج بنجاح', 'info');
    } catch {
      showToast('تعذر تسجيل الخروج حالياً.', 'error');
    }
  };

  const setActivePortal = (portal: PortalView) => {
    if (portal === 'admin' && role !== 'admin') {
      showToast('لوحة الإدارة مخصصة للمدير وفريق الاستقبال فقط.', 'error');
      return;
    }
    // Doctor portal is accessible as an independent portal with its own strict Auth & RBAC gate
    setActivePortalState(portal);
    if (typeof window !== 'undefined') {
      try {
        if (portal === 'doctor' && !window.location.pathname.startsWith('/doctor')) {
          window.history.replaceState(null, '', '/doctor');
        } else if (portal !== 'doctor' && window.location.pathname.startsWith('/doctor')) {
          window.history.replaceState(null, '', '/');
        }
      } catch {
        // ignore history error in sandboxed frames
      }
    }
  };

  return (
    <ClinicContext.Provider
      value={{
        authReady,
        firebaseUser,
        userProfile,
        role,
        activePortal,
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
        chatThreads,
        patientChatMessages,
        medicalRecords,
        receptionRequests,
        auditLogs,
        allUsers,
        favoriteDoctorIds,
        toggleFavoriteDoctor,
        toast,
        showToast,
      }}
    >
      {children}
    </ClinicContext.Provider>
  );
}

export function useClinic(): ClinicContextValue {
  const ctx = useContext(ClinicContext);
  if (!ctx) {
    throw new Error('useClinic must be used within a ClinicProvider');
  }
  return ctx;
}
