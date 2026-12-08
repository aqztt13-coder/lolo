export type ServiceName = string;
export type ClinicService = string;

export type UserRole = 'patient' | 'doctor' | 'admin';
export type PortalView = 'patient' | 'doctor' | 'admin';
export type SupportedLanguage = 'ar' | 'en';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  fileNumber: string;
  role: UserRole;
  linkedDoctorId: string;
  favoriteDoctorIds: string[];
  language: SupportedLanguage;
  pushEnabled: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Doctor {
  id: string;
  name: string;
  specialty: string;
  degree: string;
  experienceYears: number;
  experienceLabel: string;
  patientsLabel: string;
  rating: number;
  reviewCount: number;
  services: string[];
  avatar: string;
  bio: string;
  clinicRoom: string;
  consultationFee: string;
  availableDaysLabel: string;
  workingDays?: number[]; // 0=Sun..6=Sat
  active?: boolean;
  doctorUserUid?: string;
}

export interface DentalService {
  id: string;
  name: string;
  durationMinutes: number;
  priceDisplay: string;
  priceValue: number;
  description?: string;
  active: boolean;
}

export interface ClinicOffer {
  id: string;
  title: string;
  description: string;
  discountPercent: number;
  promoCode: string;
  serviceName: string;
  validUntil: string;
  active: boolean;
}

export interface ClinicFaq {
  id: string;
  question: string;
  answer: string;
  category?: string;
  order: number;
  active: boolean;
}

export interface ClinicSettings {
  clinicName: string;
  address: string;
  phone: string;
  workStartMinutes: number; // e.g., 960 (16:00)
  workEndMinutes: number; // e.g., 1260 (21:00)
  slotIntervalMinutes: number; // 15 | 30 | 45 | 60
  workingDays: number[]; // 0=Sun..6=Sat
  holidays: string[]; // YYYY-MM-DD
  lat: number;
  lng: number;
}

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'checked_in'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export interface Appointment {
  id: string;
  referenceNumber: string;
  patientUid?: string;
  patientName?: string;
  patientPhone?: string;
  patientFileNumber?: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  doctorAvatar: string;
  serviceId?: string;
  service: string;
  serviceName?: string;
  durationMinutes?: number;
  dateISO: string; // YYYY-MM-DD
  dateLabel: string;
  startMinute?: number;
  endMinute?: number;
  timeSlot: string;
  notes: string;
  promoCode?: string;
  status: AppointmentStatus;
  visitNotes?: string;
  treatmentPlan?: string;
  reviewed?: boolean;
  createdAt: string;
}

export interface SlotLock {
  id: string;
  doctorId: string;
  dateISO: string;
  blockMinute: number;
  appointmentId: string;
  patientUid: string;
}

export type WaitlistStatus = 'waiting' | 'notified' | 'booked' | 'cancelled';

export interface WaitlistEntry {
  id: string;
  patientUid: string;
  patientName: string;
  patientPhone?: string;
  doctorId: string;
  doctorName: string;
  serviceName: string;
  dateISO: string;
  dateLabel: string;
  status: WaitlistStatus;
  createdAt: string;
}

export interface DoctorReview {
  id: string;
  appointmentId: string;
  doctorId: string;
  patientUid: string;
  patientName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export type NotificationType =
  | 'reminder'
  | 'reminder_24h'
  | 'reminder_2h'
  | 'confirmation'
  | 'reschedule'
  | 'cancellation'
  | 'waitlist'
  | 'tip'
  | 'new_booking'
  | 'schedule_change'
  | 'reception_request';

export interface NotificationItem {
  id: string;
  userId?: string;
  title: string;
  body: string;
  timeLabel: string;
  read: boolean;
  type: NotificationType;
  appointmentId?: string;
  createdAt?: string;
}

export interface ChatThread {
  patientUid: string;
  patientName: string;
  lastMessage: string;
  unreadByAdmin: number;
  unreadByPatient: number;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  sender: 'patient' | 'clinic' | 'admin';
  senderUid?: string;
  text: string;
  timeLabel: string;
  createdAt?: string;
}

export interface MedicalRecord {
  id: string;
  patientUid: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  appointmentId?: string;
  diagnosis: string;
  treatment: string;
  prescription?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type ReceptionRequestType = 'reschedule' | 'cancel';
export type ReceptionRequestStatus = 'pending' | 'approved' | 'rejected';

export interface ReceptionRequest {
  id: string;
  appointmentId: string;
  doctorId: string;
  doctorName: string;
  patientUid: string;
  patientName: string;
  requestType: ReceptionRequestType;
  reason: string;
  proposedDateISO?: string;
  proposedTimeSlot?: string;
  status: ReceptionRequestStatus;
  adminResponse?: string;
  createdAt: string;
  updatedAt: string;
}

export type AuditEntityType = 'appointment' | 'medical_record' | 'reception_request';

export interface AuditLog {
  id: string;
  entityType: AuditEntityType;
  entityId: string;
  doctorId: string;
  patientUid?: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  previousValue?: string;
  newValue?: string;
  details?: string;
  createdAt: string;
}

export interface PatientProfile {
  name: string;
  firstName: string;
  phone: string;
  email: string;
  fileNumber: string;
  bloodType: string;
  avatar: string;
}

export type AppTab = 'home' | 'appointments' | 'messages' | 'profile';

export interface DayOption {
  dateISO: string;
  dayName: string;
  dayNumber: number;
  monthName: string;
  fullLabel: string;
  isToday: boolean;
}
