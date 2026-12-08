import type { SupportedLanguage } from '../types/clinic';

export interface TranslationDictionary {
  clinicShortName: string;
  clinicFullName: string;
  greetingPrefix: string;
  greetingQuestion: string;
  searchPlaceholder: string;
  navHome: string;
  navAppointments: string;
  navMessages: string;
  navProfile: string;
  portalPatient: string;
  portalDoctor: string;
  portalAdmin: string;
  signIn: string;
  signOut: string;
  offersTitle: string;
  faqsTitle: string;
  clinicLocationTitle: string;
  directionsCta: string;
  notificationHistory: string;
  pushNotifications: string;
  languageLabel: string;
  installApp: string;
  offlineBanner: string;
  joinWaitlist: string;
  waitlistTab: string;
  rateDoctor: string;
  durationLabel: string;
  minutesUnit: string;
  bookNow: string;
}

export const TRANSLATIONS: Record<SupportedLanguage, TranslationDictionary> = {
  ar: {
    clinicShortName: 'عيادة لؤلؤة الابتسامة',
    clinicFullName: 'عيادة لؤلؤة الابتسامة لطب وتجميل الأسنان',
    greetingPrefix: 'مرحباً،',
    greetingQuestion: 'كيف تشعر اليوم؟',
    searchPlaceholder: 'ابحث عن طبيب أو خدمة طبية...',
    navHome: 'الرئيسية',
    navAppointments: 'مواعيدي',
    navMessages: 'الرسائل',
    navProfile: 'حسابي',
    portalPatient: 'بوابة المريض',
    portalDoctor: 'لوحة الطبيب',
    portalAdmin: 'لوحة الإدارة',
    signIn: 'تسجيل الدخول',
    signOut: 'تسجيل الخروج',
    offersTitle: 'العروض والخصومات الحالية',
    faqsTitle: 'الأسئلة الشائعة',
    clinicLocationTitle: 'موقع العيادة والاتجاهات',
    directionsCta: 'الاتجاهات عبر خرائط جوجل',
    notificationHistory: 'سجل الإشعارات',
    pushNotifications: 'إشعارات المتصفح والتذكيرات',
    languageLabel: 'لغة التطبيق',
    installApp: 'تثبيت التطبيق على جهازك',
    offlineBanner: 'أنت غير متصل بالإنترنت — يتم عرض البيانات المحفوظة مؤقتاً.',
    joinWaitlist: 'انضم لقائمة الانتظار',
    waitlistTab: 'قائمة الانتظار',
    rateDoctor: 'تقييم الطبيب',
    durationLabel: 'مدة الجلسة التلقائية',
    minutesUnit: 'دقيقة',
    bookNow: 'احجز الآن',
  },
  en: {
    clinicShortName: 'Pearl Smile Clinic',
    clinicFullName: 'Pearl Smile Dental & Cosmetic Clinic',
    greetingPrefix: 'Welcome,',
    greetingQuestion: 'How are you feeling today?',
    searchPlaceholder: 'Search doctors or dental services...',
    navHome: 'Home',
    navAppointments: 'Appointments',
    navMessages: 'Messages',
    navProfile: 'Profile',
    portalPatient: 'Patient Portal',
    portalDoctor: 'Doctor Dashboard',
    portalAdmin: 'Admin & Reception',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    offersTitle: 'Active Offers & Discounts',
    faqsTitle: 'Frequently Asked Questions',
    clinicLocationTitle: 'Clinic Location & Directions',
    directionsCta: 'Directions on Google Maps',
    notificationHistory: 'Notification History',
    pushNotifications: 'Browser Push Reminders',
    languageLabel: 'App Language',
    installApp: 'Install App on Device',
    offlineBanner: 'You are offline — showing cached clinic data.',
    joinWaitlist: 'Join Waiting List',
    waitlistTab: 'Waiting List',
    rateDoctor: 'Rate Doctor',
    durationLabel: 'Auto Session Duration',
    minutesUnit: 'min',
    bookNow: 'Book Now',
  },
};
