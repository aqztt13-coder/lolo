import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  CalendarPlus,
  CheckCheck,
  Clock,
  Heart,
  LayoutDashboard,
  LogIn,
  Search,
  Star,
  Stethoscope,
  Tag,
  X,
} from 'lucide-react';
import { DEFAULT_PATIENT } from '../data/clinicData';
import type {
  Appointment,
  ClinicOffer,
  DentalService,
  Doctor,
  NotificationItem,
  PortalView,
  ServiceName,
  UserRole,
} from '../types/clinic';
import { filterDoctors } from '../utils/bookingLogic';
import { AvatarImage } from './AvatarImage';
import { useI18n } from '../i18n/I18nContext';

interface HomeDashboardProps {
  patientFirstName: string;
  patientAvatar: string;
  isSignedIn: boolean;
  userRole: UserRole;
  doctors: Doctor[];
  services: DentalService[];
  offers: ClinicOffer[];
  nearestAppointment: Appointment | null;
  favoriteDoctorIds: string[];
  notifications: NotificationItem[];
  selectedService: ServiceName;
  onSelectService: (service: ServiceName) => void;
  onToggleFavorite: (doctorId: string) => void;
  onOpenDoctorBooking: (doctor: Doctor, prefillService?: string, promoCode?: string) => void;
  onRescheduleAppointment: (appointment: Appointment) => void;
  onViewAppointmentDetails: (appointment: Appointment) => void;
  onGoToAppointments: () => void;
  onQuickBook: () => void;
  onMarkAllNotificationsRead: () => void;
  onMarkNotificationRead: (id: string) => void;
  onOpenNotificationHistory: () => void;
  onOpenAuthModal: () => void;
  onSwitchPortal: (portal: PortalView) => void;
}

export function HomeDashboard({
  patientFirstName,
  patientAvatar,
  isSignedIn,
  userRole,
  doctors,
  services,
  offers,
  nearestAppointment,
  favoriteDoctorIds,
  notifications,
  selectedService,
  onSelectService,
  onToggleFavorite,
  onOpenDoctorBooking,
  onRescheduleAppointment,
  onViewAppointmentDetails,
  onGoToAppointments,
  onQuickBook,
  onMarkAllNotificationsRead,
  onMarkNotificationRead,
  onOpenNotificationHistory,
  onOpenAuthModal,
  onSwitchPortal,
}: HomeDashboardProps) {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const { t } = useI18n();

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);

  const activeDoctors = doctors.filter((d) => d.active !== false);
  const activeOffers = offers.filter((o) => o.active);
  const serviceTabs = ['الكل', ...services.filter((s) => s.active).map((s) => s.name)];
  const unreadCount = notifications.filter((n) => !n.read).length;
  const filteredDoctors = filterDoctors(activeDoctors, selectedService, searchQuery);

  useEffect(() => {
    if (isSearchOpen) {
      searchInputRef.current?.focus();
    }
  }, [isSearchOpen]);

  useEffect(() => {
    if (!isNotifOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      if (
        notifContainerRef.current &&
        !notifContainerRef.current.contains(event.target as Node)
      ) {
        setIsNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isNotifOpen]);

  const handleToggleSearch = () => {
    if (isSearchOpen) {
      setSearchQuery('');
      setIsSearchOpen(false);
    } else {
      setIsNotifOpen(false);
      setIsSearchOpen(true);
    }
  };

  const handleClaimOffer = (offer: ClinicOffer) => {
    const matchingDoctor =
      activeDoctors.find((d) => d.services.includes(offer.serviceName)) ??
      activeDoctors[0];
    if (matchingDoctor) {
      onOpenDoctorBooking(matchingDoctor, offer.serviceName, offer.promoCode);
    }
  };

  return (
    <div className="pb-28 px-4 pt-5 space-y-6">
      {/* Header */}
      <header className="relative space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <AvatarImage
              src={patientAvatar || DEFAULT_PATIENT.avatar}
              alt={`صورة ${patientFirstName}`}
              className="w-12 h-12 rounded-full ring-2 ring-white shadow-sm"
              imageClassName="w-full h-full object-cover object-top"
              fallbackText={patientFirstName.slice(0, 1) || 'ع'}
            />
            <div className="min-w-0">
              <h1 className="text-base font-extrabold text-[#1E293B] truncate">
                {t.greetingPrefix} {patientFirstName}!
              </h1>
              <p className="text-xs text-slate-500 font-medium">
                {t.greetingQuestion}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0" ref={notifContainerRef}>
            <button
              type="button"
              onClick={handleToggleSearch}
              aria-label={isSearchOpen ? 'إغلاق البحث' : 'بحث عن طبيب أو خدمة'}
              aria-expanded={isSearchOpen}
              className={`min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25A4C0] cursor-pointer ${
                isSearchOpen
                  ? 'bg-[#25A4C0] text-white shadow-sm'
                  : 'bg-white text-[#1E293B] shadow-[0_2px_10px_rgba(15,23,42,0.05)] hover:text-[#25A4C0]'
              }`}
            >
              {isSearchOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Search className="w-5 h-5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsNotifOpen((prev) => !prev)}
              aria-label="الإشعارات وتنبيهات العيادة"
              aria-expanded={isNotifOpen}
              className={`relative min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25A4C0] cursor-pointer ${
                isNotifOpen
                  ? 'bg-[#25A4C0] text-white shadow-sm'
                  : 'bg-white text-[#1E293B] shadow-[0_2px_10px_rgba(15,23,42,0.05)] hover:text-[#25A4C0]'
              }`}
            >
              <Bell className="w-5 h-5" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 left-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Notifications Dropdown */}
            {isNotifOpen && (
              <div
                role="region"
                aria-label="قائمة الإشعارات"
                className="absolute top-14 left-0 right-0 z-40 bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden"
              >
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-[#F7FAFC]">
                  <span className="text-sm font-bold text-[#1E293B]">
                    إشعارات العيادة
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllNotificationsRead}
                      className="text-xs font-semibold text-[#25A4C0] hover:text-[#1A7F96] flex items-center gap-1 py-1 cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>تحديد الكل كمقروء</span>
                    </button>
                  )}
                </div>

                <ul className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                  {notifications.slice(0, 5).map((notif) => (
                    <li key={notif.id}>
                      <button
                        type="button"
                        onClick={() => onMarkNotificationRead(notif.id)}
                        className={`w-full text-right px-4 py-3 transition-colors hover:bg-[#F7FAFC] cursor-pointer ${
                          notif.read ? 'bg-white' : 'bg-[#F0FAFC]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-bold text-[#1E293B]">
                            {notif.title}
                          </span>
                          <span className="text-[11px] text-slate-400 shrink-0">
                            {notif.timeLabel}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {notif.body}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>

                <div className="p-2.5 bg-[#F7FAFC] border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setIsNotifOpen(false);
                      onOpenNotificationHistory();
                    }}
                    className="w-full py-2 rounded-xl bg-white border border-slate-200/80 text-xs font-extrabold text-[#1A7F96] hover:bg-[#EAF7FA] transition-colors cursor-pointer"
                  >
                    عرض سجل الإشعارات والتذكيرات الكامل
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Role Portal Switcher Bar or Quick Sign-In */}
        {isSignedIn && (userRole === 'admin' || userRole === 'doctor') ? (
          <div className="flex items-center gap-2 bg-white rounded-2xl p-1.5 border border-slate-100 shadow-2xs">
            {userRole === 'admin' && (
              <button
                type="button"
                onClick={() => onSwitchPortal('admin')}
                className="flex-1 min-h-[36px] px-3 rounded-xl bg-[#EAF7FA] hover:bg-[#25A4C0] text-[#1A7F96] hover:text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>{t.portalAdmin}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onSwitchPortal('doctor')}
              className="flex-1 min-h-[36px] px-3 rounded-xl bg-[#F7FAFC] hover:bg-[#25A4C0] text-slate-700 hover:text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Stethoscope className="w-3.5 h-3.5" />
              <span>{t.portalDoctor}</span>
            </button>
          </div>
        ) : !isSignedIn ? (
          <div className="flex items-center justify-between gap-2 bg-white rounded-2xl px-3.5 py-2.5 border border-slate-100 shadow-2xs">
            <span className="text-[11px] font-semibold text-slate-600">
              سجّل دخولك لمزامنة مواعيدك وتفعيل التذكيرات الذكية
            </span>
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#25A4C0] hover:bg-[#1A7F96] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{t.signIn}</span>
            </button>
          </div>
        ) : null}

        {/* Live Search Input */}
        {isSearchOpen && (
          <div className="relative">
            <label htmlFor="clinic-live-search" className="sr-only">
              ابحث عن طبيب أو خدمة طبية
            </label>
            <Search
              className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              id="clinic-live-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full h-12 pr-10 pl-10 rounded-2xl bg-white border border-[#25A4C0]/35 text-sm text-[#1E293B] placeholder:text-slate-400 shadow-xs focus:outline-none focus:ring-2 focus:ring-[#25A4C0]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="مسح نص البحث"
                className="absolute left-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </header>

      {/* Upcoming Appointment Card */}
      <section aria-labelledby="upcoming-heading">
        <div className="flex items-center justify-between mb-3">
          <h2 id="upcoming-heading" className="text-base font-extrabold text-[#1E293B]">
            الموعد القادم
          </h2>
          <button
            type="button"
            onClick={onGoToAppointments}
            className="text-xs font-bold text-[#25A4C0] hover:text-[#1A7F96] py-1 px-1 whitespace-nowrap cursor-pointer"
          >
            عرض الكل
          </button>
        </div>

        {nearestAppointment ? (
          <div
            data-testid="upcoming-appointment-card"
            className="rounded-2xl bg-gradient-to-l from-[#1A7F96] via-[#2295AF] to-[#35B8D4] p-4 text-white shadow-lg shadow-[#25A4C0]/20"
          >
            <div className="flex items-center gap-3.5 mb-4">
              <AvatarImage
                src={nearestAppointment.doctorAvatar}
                alt={nearestAppointment.doctorName}
                className="w-14 h-14 rounded-2xl ring-2 ring-white/30"
                fallbackText="د"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-white/80 font-medium mb-0.5">
                  {nearestAppointment.status === 'pending' ? 'بانتظار الاعتماد' : 'موعد مؤكد'} ·{' '}
                  {nearestAppointment.referenceNumber}
                </p>
                <h3 className="text-base font-extrabold text-white truncate">
                  {nearestAppointment.doctorName}
                </h3>
                <p className="text-xs text-white/90 truncate">
                  {nearestAppointment.service}
                  {nearestAppointment.durationMinutes
                    ? ` · ${nearestAppointment.durationMinutes} دقيقة`
                    : ''}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-white/15 backdrop-blur-xs px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold mb-4">
              <div className="flex items-center gap-2 min-w-0">
                <Calendar className="w-4 h-4 text-white/90 shrink-0" aria-hidden="true" />
                <span className="truncate">{nearestAppointment.dateLabel}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                <Clock className="w-4 h-4 text-white/90 shrink-0" aria-hidden="true" />
                <span>{nearestAppointment.timeSlot}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onRescheduleAppointment(nearestAppointment)}
                className="min-h-[44px] rounded-xl bg-white/18 hover:bg-white/25 text-white text-xs font-bold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
              >
                إعادة جدولة
              </button>
              <button
                type="button"
                onClick={() => onViewAppointmentDetails(nearestAppointment)}
                className="min-h-[44px] rounded-xl bg-white text-[#1A7F96] hover:bg-[#F2FBFE] text-xs font-extrabold transition-colors shadow-xs whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
              >
                عرض التفاصيل
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-white p-5 text-center border border-slate-100 shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
            <div className="w-12 h-12 rounded-2xl bg-[#EAF7FA] text-[#25A4C0] flex items-center justify-center mx-auto mb-3">
              <CalendarPlus className="w-6 h-6" aria-hidden="true" />
            </div>
            <p className="text-sm font-bold text-[#1E293B] mb-1">
              لا يوجد لديك موعد قادم حالياً
            </p>
            <p className="text-xs text-slate-500 mb-4">
              اختر طبيبك المفضل واحجز جلستك القادمة خلال ثوانٍ.
            </p>
            <button
              type="button"
              onClick={onQuickBook}
              className="min-h-[44px] px-5 rounded-xl bg-[#25A4C0] hover:bg-[#1A7F96] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              احجز موعداً الآن
            </button>
          </div>
        )}
      </section>

      {/* Offers & Discounts Showcase */}
      {activeOffers.length > 0 && (
        <section aria-labelledby="offers-heading">
          <div className="flex items-center justify-between mb-3">
            <h2
              id="offers-heading"
              className="text-base font-extrabold text-[#1E293B] flex items-center gap-1.5"
            >
              <Tag className="w-4 h-4 text-[#25A4C0]" aria-hidden="true" />
              <span>{t.offersTitle}</span>
            </h2>
          </div>

          <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
            {activeOffers.map((offer) => (
              <article
                key={offer.id}
                className="min-w-[265px] max-w-[280px] shrink-0 rounded-2xl bg-white p-4 border border-[#25A4C0]/20 shadow-[0_2px_12px_rgba(26,127,150,0.06)] flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="px-2.5 py-1 rounded-lg bg-[#EAF7FA] text-[#1A7F96] text-[11px] font-extrabold tabular-nums">
                      خصم {offer.discountPercent}%
                    </span>
                    <span
                      dir="ltr"
                      className="text-[11px] font-extrabold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md tracking-wider"
                    >
                      {offer.promoCode}
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-[#1E293B] leading-snug">
                    {offer.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                    {offer.description}
                  </p>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#1A7F96] truncate">
                    {offer.serviceName}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleClaimOffer(offer)}
                    className="shrink-0 px-3 py-1.5 rounded-xl bg-[#25A4C0] hover:bg-[#1A7F96] text-white text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    استفد الآن
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Interactive Services Filter Strip */}
      <section aria-labelledby="services-heading">
        <div className="flex items-center justify-between mb-3">
          <h2 id="services-heading" className="text-base font-extrabold text-[#1E293B]">
            خدماتنا
          </h2>
          {selectedService !== 'الكل' && (
            <button
              type="button"
              onClick={() => onSelectService('الكل')}
              className="text-xs font-semibold text-[#25A4C0] hover:text-[#1A7F96] cursor-pointer"
            >
              عرض الكل
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="تصفية الأطباء حسب الخدمة"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4"
        >
          {serviceTabs.map((service) => {
            const isActive = selectedService === service;
            return (
              <button
                key={service}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectService(service)}
                className={`min-h-[42px] px-4 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25A4C0] cursor-pointer ${
                  isActive
                    ? 'bg-[#25A4C0] text-white shadow-sm shadow-[#25A4C0]/25'
                    : 'bg-white text-slate-600 border border-slate-200/80 hover:border-[#25A4C0]/50 hover:text-[#1A7F96]'
                }`}
              >
                {service}
              </button>
            );
          })}
        </div>
      </section>

      {/* Doctors List */}
      <section aria-labelledby="doctors-heading">
        <div className="flex items-center justify-between mb-3">
          <h2 id="doctors-heading" className="text-base font-extrabold text-[#1E293B]">
            أطباء العيادة
          </h2>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {filteredDoctors.length === 1
              ? 'طبيب واحد'
              : `${filteredDoctors.length} أطباء`}
          </span>
        </div>

        {filteredDoctors.length === 0 ? (
          <div className="rounded-2xl bg-white p-6 text-center border border-slate-100 shadow-xs">
            <p className="text-sm font-bold text-[#1E293B] mb-1">
              لم نعثر على نتائج مطابقة
            </p>
            <p className="text-xs text-slate-500 mb-4">
              جرّب البحث بكلمة أخرى أو تصفح جميع خدمات العيادة.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                onSelectService('الكل');
              }}
              className="min-h-[42px] px-5 rounded-xl bg-[#EAF7FA] text-[#1A7F96] hover:bg-[#D5EFF6] text-xs font-bold transition-colors cursor-pointer"
            >
              إعادة تعيين التصفية
            </button>
          </div>
        ) : (
          <div className="space-y-3" data-testid="doctors-list">
            {filteredDoctors.map((doctor) => {
              const isFavorite = favoriteDoctorIds.includes(doctor.id);
              return (
                <article
                  key={doctor.id}
                  className="rounded-2xl bg-white p-3.5 shadow-[0_2px_14px_rgba(15,23,42,0.05)] border border-slate-100/90 transition-shadow hover:shadow-[0_6px_20px_rgba(26,127,150,0.1)]"
                >
                  <div className="flex items-start gap-3.5">
                    <button
                      type="button"
                      onClick={() => onOpenDoctorBooking(doctor)}
                      aria-label={`عرض تفاصيل ${doctor.name} وحجز موعد`}
                      className="shrink-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25A4C0] cursor-pointer"
                    >
                      <AvatarImage
                        src={doctor.avatar}
                        alt={doctor.name}
                        className="w-20 h-20 rounded-2xl"
                        fallbackText="د"
                      />
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenDoctorBooking(doctor)}
                          className="text-right min-w-0 flex-1 focus-visible:outline-none focus-visible:underline cursor-pointer"
                        >
                          <h3 className="text-sm font-extrabold text-[#1E293B] truncate">
                            {doctor.name}
                          </h3>
                          <p className="text-xs text-[#1A7F96] font-semibold mt-0.5 line-clamp-2 leading-snug">
                            {doctor.specialty}
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => onToggleFavorite(doctor.id)}
                          aria-label={
                            isFavorite
                              ? `إزالة ${doctor.name} من المفضلة`
                              : `إضافة ${doctor.name} إلى المفضلة`
                          }
                          aria-pressed={isFavorite}
                          className={`min-w-[40px] min-h-[40px] -mt-1 -ml-1 rounded-xl flex items-center justify-center transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25A4C0] cursor-pointer ${
                            isFavorite
                              ? 'text-rose-500 bg-rose-50'
                              : 'text-slate-400 hover:text-rose-500 hover:bg-slate-50'
                          }`}
                        >
                          <Heart
                            className="w-4.5 h-4.5"
                            fill={isFavorite ? 'currentColor' : 'none'}
                            aria-hidden="true"
                          />
                        </button>
                      </div>

                      <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                        {doctor.degree}
                      </p>

                      <div className="mt-2.5 flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                        <div className="flex items-center gap-2 text-xs text-slate-600 tabular-nums">
                          <span className="inline-flex items-center gap-1 font-bold text-[#1E293B]">
                            <Star
                              className="w-3.5 h-3.5 text-amber-400 fill-amber-400"
                              aria-hidden="true"
                            />
                            {doctor.rating.toFixed(1)}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span>{doctor.experienceLabel}</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => onOpenDoctorBooking(doctor)}
                          className="min-h-[36px] px-3.5 rounded-xl bg-[#EAF7FA] hover:bg-[#25A4C0] text-[#1A7F96] hover:text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25A4C0] cursor-pointer"
                        >
                          احجز موعداً
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
