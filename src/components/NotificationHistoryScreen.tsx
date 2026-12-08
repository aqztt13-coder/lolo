import { useState } from 'react';
import {
  ArrowRight,
  Bell,
  BellRing,
  CalendarCheck,
  CheckCheck,
  Clock,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { NotificationItem } from '../types/clinic';
import {
  getBrowserPushPermission,
  requestBrowserPushPermission,
  showClinicPushNotification,
} from '../utils/browserPush';

interface NotificationHistoryScreenProps {
  notifications: NotificationItem[];
  onBack: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onPushPermissionChange?: (enabled: boolean) => void;
}

type FilterKey = 'all' | 'reminders' | 'bookings' | 'waitlist';

export function NotificationHistoryScreen({
  notifications,
  onBack,
  onMarkRead,
  onMarkAllRead,
  onPushPermissionChange,
}: NotificationHistoryScreenProps) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [pushState, setPushState] = useState(() => getBrowserPushPermission());

  const filtered = notifications.filter((n) => {
    if (filter === 'all') return true;
    if (filter === 'reminders') {
      return n.type === 'reminder' || n.type === 'reminder_24h' || n.type === 'reminder_2h';
    }
    if (filter === 'bookings') {
      return n.type === 'confirmation' || n.type === 'reschedule' || n.type === 'cancellation';
    }
    if (filter === 'waitlist') return n.type === 'waitlist';
    return true;
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleEnablePush = async () => {
    const res = await requestBrowserPushPermission();
    setPushState(res);
    if (res === 'granted') {
      onPushPermissionChange?.(true);
      showClinicPushNotification(
        'تم تفعيل تنبيهات عيادة لؤلؤة الابتسامة',
        'ستصلك تذكيرات قبل 24 ساعة وقبل ساعتين من كل موعد بالإضافة لإشعارات قائمة الانتظار.'
      );
    }
  };

  const getTypeIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'reminder':
      case 'reminder_24h':
      case 'reminder_2h':
        return <Clock className="w-4.5 h-4.5 text-amber-600" />;
      case 'cancellation':
        return <XCircle className="w-4.5 h-4.5 text-rose-600" />;
      case 'waitlist':
        return <BellRing className="w-4.5 h-4.5 text-emerald-600" />;
      case 'tip':
        return <Sparkles className="w-4.5 h-4.5 text-[#25A4C0]" />;
      default:
        return <CalendarCheck className="w-4.5 h-4.5 text-[#1A7F96]" />;
    }
  };

  const getTypeBadge = (type: NotificationItem['type']) => {
    switch (type) {
      case 'reminder_24h':
        return 'تذكير 24 ساعة';
      case 'reminder_2h':
        return 'تذكير قبل ساعتين';
      case 'reminder':
        return 'تذكير موعد';
      case 'confirmation':
        return 'تأكيد حجز';
      case 'reschedule':
        return 'تعديل موعد';
      case 'cancellation':
        return 'إلغاء موعد';
      case 'waitlist':
        return 'قائمة الانتظار';
      case 'tip':
        return 'نصيحة طبية';
    }
  };

  return (
    <div className="min-h-screen bg-[#F7FAFC] pb-12">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-100 px-4 h-15 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="العودة"
          className="min-w-[42px] min-h-[42px] rounded-2xl bg-[#F7FAFC] hover:bg-[#EAF7FA] text-[#1E293B] flex items-center justify-center transition-colors cursor-pointer"
        >
          <ArrowRight className="w-5 h-5" />
        </button>

        <h1 className="text-base font-extrabold text-[#1E293B]">سجل الإشعارات</h1>

        {unreadCount > 0 ? (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="text-xs font-bold text-[#25A4C0] hover:text-[#1A7F96] flex items-center gap-1 cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" />
            <span>قراءة الكل</span>
          </button>
        ) : (
          <span className="w-10" />
        )}
      </header>

      <div className="px-4 pt-4 space-y-4">
        {/* Browser Push Activation Banner */}
        <section className="rounded-2xl bg-gradient-to-l from-[#1A7F96] to-[#25A4C0] p-4 text-white shadow-md shadow-[#25A4C0]/20">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold flex items-center gap-1.5">
                <BellRing className="w-4 h-4" />
                <span>تنبيهات المتصفح الذكية</span>
              </h2>
              <p className="text-xs text-white/85 mt-1 leading-relaxed">
                {pushState === 'granted'
                  ? 'إشعارات المتصفح مفعّلة! ستتلقى تذكيرات 24 ساعة وساعتين وإشعارات المواعيد المتاحة تلقائياً.'
                  : pushState === 'denied'
                  ? 'تم حظر إشعارات المتصفح من إعدادات الجهاز. يمكنك تفعيلها من إعدادات الموقع.'
                  : 'فعّل إشعارات المتصفح لتلقي تذكير قبل 24 ساعة وقبل ساعتين من موعدك حتى خارج التطبيق.'}
              </p>
            </div>
            {pushState !== 'granted' && pushState !== 'unsupported' && (
              <button
                type="button"
                onClick={handleEnablePush}
                className="shrink-0 px-3.5 py-2 rounded-xl bg-white text-[#1A7F96] text-xs font-extrabold hover:bg-teal-50 transition-colors cursor-pointer"
              >
                تفعيل
              </button>
            )}
          </div>
        </section>

        {/* Filters */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {[
            { key: 'all', label: 'الكل' },
            { key: 'reminders', label: 'تذكيرات 24/2 ساعة' },
            { key: 'bookings', label: 'الحجوزات والتعديلات' },
            { key: 'waitlist', label: 'قائمة الانتظار' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key as FilterKey)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                filter === tab.key
                  ? 'bg-[#25A4C0] text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200/80 hover:border-[#25A4C0]/50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* History List */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center border border-slate-100">
            <Bell className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">لا توجد إشعارات في هذا القسم</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onMarkRead(item.id)}
                className={`w-full text-right rounded-2xl p-4 border transition-all cursor-pointer ${
                  item.read
                    ? 'bg-white border-slate-100'
                    : 'bg-[#F0FAFC] border-[#25A4C0]/30 shadow-xs'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white border border-slate-100 flex items-center justify-center shrink-0">
                    {getTypeIcon(item.type)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-bold text-[#1A7F96]">
                        {getTypeBadge(item.type)}
                      </span>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {item.timeLabel}
                      </span>
                    </div>
                    <h3 className="text-xs font-extrabold text-[#1E293B]">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {item.body}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
