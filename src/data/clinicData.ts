import type {
  ChatMessage,
  ClinicFaq,
  ClinicOffer,
  ClinicSettings,
  DentalService,
  Doctor,
  DoctorReview,
  NotificationItem,
  PatientProfile,
  ServiceName,
} from '../types/clinic';

export const CLINIC_INFO = {
  shortName: 'عيادة لؤلؤة الابتسامة',
  fullName: 'عيادة لؤلؤة الابتسامة لطب وتجميل الأسنان',
  address: 'حي المنصور، شارع الأميرات، مجمع اللؤلؤ الطبي — الطابق الثاني، بغداد',
  hours: 'السبت – الخميس | 04:00 م – 09:00 م',
  phone: '0770 482 9100',
  lat: 33.3152,
  lng: 44.3461,
};

export const DEFAULT_CLINIC_SETTINGS: ClinicSettings = {
  clinicName: CLINIC_INFO.fullName,
  address: CLINIC_INFO.address,
  phone: CLINIC_INFO.phone,
  workStartMinutes: 16 * 60, // 04:00 PM
  workEndMinutes: 21 * 60, // 09:00 PM
  slotIntervalMinutes: 30,
  workingDays: [0, 1, 2, 3, 4, 6], // Saturday to Thursday (Friday off)
  holidays: [],
  lat: CLINIC_INFO.lat,
  lng: CLINIC_INFO.lng,
};

export const SERVICES_LIST: ServiceName[] = [
  'الكل',
  'الحشوات التجميلية',
  'تقويم الأسنان',
  'زراعة الأسنان',
  'تبييض وتنظيف الأسنان',
  'علاج العصب',
];

export const DEFAULT_SERVICES: DentalService[] = [
  {
    id: 'srv-fillings',
    name: 'الحشوات التجميلية',
    durationMinutes: 45,
    priceDisplay: '75,000 د.ع',
    priceValue: 75000,
    description: 'حشوات ضوئية تجميلية بلون السن الطبيعي بتقنية النانو كومبوزت.',
    active: true,
  },
  {
    id: 'srv-ortho',
    name: 'تقويم الأسنان',
    durationMinutes: 30,
    priceDisplay: 'استشارة مجانية',
    priceValue: 30000,
    description: 'فحص شامل وتخطيط رقمي لتقويم الأسنان الشفاف والمعدني.',
    active: true,
  },
  {
    id: 'srv-implants',
    name: 'زراعة الأسنان',
    durationMinutes: 90,
    priceDisplay: 'استشارة وفحص 3D',
    priceValue: 150000,
    description: 'زراعة أسنان موجهة حاسوبياً باستخدام زرعات سويسرية وألمانية معتمدة.',
    active: true,
  },
  {
    id: 'srv-whitening',
    name: 'تبييض وتنظيف الأسنان',
    durationMinutes: 60,
    priceDisplay: '120,000 د.ع',
    priceValue: 120000,
    description: 'تنظيف جير وتلميع وتبييض بالليزر الآمن لحساسية الأسنان.',
    active: true,
  },
  {
    id: 'srv-rootcanal',
    name: 'علاج العصب',
    durationMinutes: 60,
    priceDisplay: '95,000 د.ع',
    priceValue: 95000,
    description: 'علاج الجذور بالميكروسكوب الطبي بجلسة مريحة وبدون ألم.',
    active: true,
  },
];

export const TIME_SLOTS: string[] = [
  '04:00 م',
  '05:00 م',
  '06:00 م',
  '07:00 م',
  '08:00 م',
];

export const SERVICE_PRICES: Record<string, string> = {
  'الحشوات التجميلية': '75,000 د.ع',
  'تقويم الأسنان': 'استشارة مجانية',
  'زراعة الأسنان': 'استشارة وفحص ثلاثي الأبعاد',
  'تبييض وتنظيف الأسنان': '120,000 د.ع',
  'علاج العصب': '95,000 د.ع',
};

export const DOCTORS: Doctor[] = [
  {
    id: 'dr-sara',
    name: 'د. سارة المنصور',
    specialty: 'أخصائية الحشوات التجميلية وتبييض الأسنان',
    degree: 'بكالوريوس طب وجراحة الفم والأسنان',
    experienceYears: 9,
    experienceLabel: '9 سنوات',
    patientsLabel: '+3.2 ألف',
    rating: 4.9,
    reviewCount: 284,
    services: ['الحشوات التجميلية', 'تبييض وتنظيف الأسنان'],
    avatar: '/src/assets/images/doctor_sara_mansour_1796734120666.jpg',
    bio: 'خبرة متميزة في تصميم الابتسامة والحشوات الضوئية التجميلية وتبييض الأسنان بالليزر الآمن، مع عناية دقيقة براحة المريض والحفاظ على المظهر الطبيعي للأسنان.',
    clinicRoom: 'عيادة 1 — قسم التجميل',
    consultationFee: '25,000 د.ع',
    availableDaysLabel: 'السبت إلى الخميس',
    workingDays: [0, 1, 2, 3, 4, 6],
    active: true,
  },
  {
    id: 'dr-omar',
    name: 'د. عمر الكاظمي',
    specialty: 'استشاري تقويم الأسنان الشفاف والمعدني',
    degree: 'ماجستير تقويم الأسنان',
    experienceYears: 12,
    experienceLabel: '12 سنة',
    patientsLabel: '+4.5 ألف',
    rating: 4.8,
    reviewCount: 412,
    services: ['تقويم الأسنان'],
    avatar: '/src/assets/images/doctor_omar_kazemi_1796734123062.jpg',
    bio: 'استشاري متخصص في تقويم الأسنان الشفاف الرقمي والتقويم المعدني والسيراميكي للبالغين والمراهقين باستخدام أحدث تقنيات المسح ثلاثي الأبعاد.',
    clinicRoom: 'عيادة 2 — قسم التقويم',
    consultationFee: '30,000 د.ع',
    availableDaysLabel: 'السبت إلى الأربعاء',
    workingDays: [0, 1, 2, 3, 6],
    active: true,
  },
  {
    id: 'dr-zainab',
    name: 'د. زينب الحيدري',
    specialty: 'أخصائية زراعة الأسنان وجراحة اللثة',
    degree: 'بورد جراحة الوجه والفكين',
    experienceYears: 10,
    experienceLabel: '10 سنوات',
    patientsLabel: '+2.8 ألف',
    rating: 4.9,
    reviewCount: 236,
    services: ['زراعة الأسنان'],
    avatar: '/src/assets/images/doctor_zainab_haidari_1796734121995.jpg',
    bio: 'حاصلة على شهادة البورد في جراحة الوجه والفكين، متخصصة في الزراعة الفورية والموجهة حاسوبياً وتجميل اللثة بالليزر بأعلى معايير التعقيم.',
    clinicRoom: 'عيادة 3 — قسم الجراحة والزراعة',
    consultationFee: '35,000 د.ع',
    availableDaysLabel: 'الأحد إلى الخميس',
    workingDays: [0, 1, 2, 3, 4],
    active: true,
  },
  {
    id: 'dr-mustafa',
    name: 'د. مصطفى الجبوري',
    specialty: 'أخصائي علاج الجذور وطب أسنان الأطفال',
    degree: 'دبلوم علاج الجذور',
    experienceYears: 7,
    experienceLabel: '7 سنوات',
    patientsLabel: '+1.9 ألف',
    rating: 4.7,
    reviewCount: 168,
    services: ['علاج العصب', 'الحشوات التجميلية'],
    avatar: '/src/assets/images/doctor_mustafa_jubouri_1796734125374.jpg',
    bio: 'متخصص في علاج عصب الأسنان بجلسة واحدة دون ألم باستخدام الميكروسكوب الطبي، إضافة إلى التعامل الهادئ والمحبب مع الأطفال وعلاج تسوس الأسنان اللبنية.',
    clinicRoom: 'عيادة 4 — قسم علاج الجذور',
    consultationFee: '25,000 د.ع',
    availableDaysLabel: 'السبت إلى الخميس',
    workingDays: [0, 1, 2, 3, 4, 6],
    active: true,
  },
];

export const DEFAULT_OFFERS: ClinicOffer[] = [
  {
    id: 'offer-whitening-25',
    title: 'باقة الابتسامة اللؤلؤية',
    description: 'تنظيف جير وتلميع وتبييض بالليزر مع فحص شامل للثة بخصم خاص.',
    discountPercent: 25,
    promoCode: 'PEARL25',
    serviceName: 'تبييض وتنظيف الأسنان',
    validUntil: '2026-12-31',
    active: true,
  },
  {
    id: 'offer-ortho-free',
    title: 'مسح ثلاثي الأبعاد لتقويم الأسنان',
    description: 'خصم 20% على خطة التقويم الشفاف مع استشارة وتصوير رقمي مجاني.',
    discountPercent: 20,
    promoCode: 'SMILE20',
    serviceName: 'تقويم الأسنان',
    validUntil: '2026-12-31',
    active: true,
  },
  {
    id: 'offer-fillings-15',
    title: 'عرض الحشوات التجميلية العائلي',
    description: 'خصم 15% عند حجز جلستين أو أكثر للحشوات الضوئية التجميلية.',
    discountPercent: 15,
    promoCode: 'CARE15',
    serviceName: 'الحشوات التجميلية',
    validUntil: '2026-12-31',
    active: true,
  },
];

export const DEFAULT_FAQS: ClinicFaq[] = [
  {
    id: 'faq-1',
    question: 'كيف يتم حساب مدة الموعد ومنع تعارض الحجوزات؟',
    answer:
      'يحتسب النظام الذكي مدة كل جلسة تلقائياً حسب نوع الخدمة (مثلاً 30 دقيقة للتقويم، 45 دقيقة للحشوات، 90 دقيقة للزراعة) ويقفل الفترات المحجوزة فورياً لمنع أي تداخل لنفس الطبيب.',
    category: 'الحجوزات',
    order: 1,
    active: true,
  },
  {
    id: 'faq-2',
    question: 'كيف تعمل قائمة الانتظار عند امتلاء مواعيد الطبيب؟',
    answer:
      'إذا كانت جميع الأوقات محجوزة في يوم معين، يمكنك الانضمام إلى قائمة الانتظار بضغطة زر، وسيرسل لك التطبيق إشعاراً فورياً بمجرد إلغاء أي موعد في نفس اليوم.',
    category: 'الحجوزات',
    order: 2,
    active: true,
  },
  {
    id: 'faq-3',
    question: 'هل يرسل التطبيق تذكيرات قبل موعد زيارتي؟',
    answer:
      'نعم، يصلك تذكير تلقائي قبل 24 ساعة من الموعد وتذكير ثانٍ قبل ساعتين، سواء داخل التطبيق أو كإشعارات متصفح بعد تفعيل الإذن.',
    category: 'الإشعارات',
    order: 3,
    active: true,
  },
  {
    id: 'faq-4',
    question: 'هل يمكنني تعديل أو إلغاء موعدي بعد الحجز؟',
    answer:
      'بكل سهولة، من قسم "مواعيدي" يمكنك إعادة جدولة الموعد إلى تاريخ ووقت آخر متاح أو إلغاؤه، مع تحرير الوقت تلقائياً للمراجعين الآخرين.',
    category: 'الحجوزات',
    order: 4,
    active: true,
  },
  {
    id: 'faq-5',
    question: 'هل تبييض الأسنان بالليزر يسبب حساسية دائمة؟',
    answer:
      'نستخدم في عيادة لؤلؤة الابتسامة مواد تبييض طبية مزودة بعناصر مضادة للحساسية تحت إشراف د. سارة المنصور لضمان نتيجة مشرقة وآمنة.',
    category: 'العلاجات',
    order: 5,
    active: true,
  },
  {
    id: 'faq-6',
    question: 'هل تتوفر مواقف سيارات وخدمة استقبال للطوارئ؟',
    answer:
      'نعم، يتوفر موقف سيارات مجاني أمام مجمع اللؤلؤ الطبي في حي المنصور، ونخصص أوقاتاً يومية للحالات الطارئة بالتنسيق مع الاستقبال.',
    category: 'العيادة',
    order: 6,
    active: true,
  },
];

export const DEFAULT_REVIEWS: DoctorReview[] = [
  {
    id: 'rev-seed-1',
    appointmentId: 'seed-a1',
    doctorId: 'dr-sara',
    patientUid: 'seed-p1',
    patientName: 'مريم العبيدي',
    rating: 5,
    comment: 'تجربة رائعة جداً في تبييض الأسنان، النتيجة طبيعية والدكتورة سارة قمة في اللطف والاحترافية.',
    createdAt: '2026-11-28T14:00:00.000Z',
  },
  {
    id: 'rev-seed-2',
    appointmentId: 'seed-a2',
    doctorId: 'dr-omar',
    patientUid: 'seed-p2',
    patientName: 'أحمد السامرائي',
    rating: 5,
    comment: 'التزام دقيق بالمواعيد ومتابعة ممتازة لتقويم الأسنان الشفاف بأحدث الأجهزة.',
    createdAt: '2026-11-25T16:30:00.000Z',
  },
  {
    id: 'rev-seed-3',
    appointmentId: 'seed-a3',
    doctorId: 'dr-zainab',
    patientUid: 'seed-p3',
    patientName: 'هدى الدليمي',
    rating: 5,
    comment: 'زراعة أسنان بدون أي ألم وتعقيم على أعلى مستوى. شكراً د. زينب وطاقم العيادة.',
    createdAt: '2026-11-20T12:15:00.000Z',
  },
];

export const DEFAULT_PATIENT: PatientProfile = {
  name: 'علي الحسن',
  firstName: 'علي',
  phone: '0771 534 8290',
  email: 'ali.alhassan@pearlsmile.iq',
  fileNumber: 'ملف #2048',
  bloodType: 'O+',
  avatar: '/src/assets/images/patient_ali_avatar_1796734124940.jpg',
};

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    title: 'تذكير قبل 24 ساعة من موعدك',
    body: 'لديك موعد مؤكد مع د. عمر الكاظمي لخدمة تقويم الأسنان. يرجى الحضور قبل الموعد بـ 10 دقائق.',
    timeLabel: 'منذ ساعة',
    read: false,
    type: 'reminder_24h',
  },
  {
    id: 'notif-2',
    title: 'نصيحة العناية بالابتسامة',
    body: 'ننصح بتنظيف الأسنان مرتين يومياً واستخدام الخيط الطبي للحفاظ على صحة اللثة ولمعان الأسنان.',
    timeLabel: 'أمس',
    read: false,
    type: 'tip',
  },
  {
    id: 'notif-3',
    title: 'تم حفظ ملفك الطبي بنجاح',
    body: 'أهلاً بك في عيادة لؤلؤة الابتسامة! يمكنك الآن إدارة مواعيدك وحجز جلساتك بكل سهولة.',
    timeLabel: 'منذ 3 أيام',
    read: true,
    type: 'confirmation',
  },
];

export const INITIAL_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-1',
    sender: 'clinic',
    text: 'أهلاً بك في استقبال عيادة لؤلؤة الابتسامة! كيف يمكننا مساعدتك اليوم؟',
    timeLabel: '04:00 م',
  },
  {
    id: 'msg-2',
    sender: 'clinic',
    text: 'يمكنك الاستفسار عن المواعيد، أسعار الخدمات، العروض الحالية، موقع العيادة، أو طلب مساعدة في تعديل حجزك.',
    timeLabel: '04:01 م',
  },
];

export const QUICK_CHAT_PROMPTS: string[] = [
  'ما هي ساعات عمل العيادة؟',
  'أين يقع عنوان العيادة؟',
  'كم سعر تبييض الأسنان؟',
  'لدي ألم طارئ في السن',
];
