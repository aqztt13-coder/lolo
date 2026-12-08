import {
  CalendarDays,
  Home,
  MessageCircle,
  Plus,
  User,
} from 'lucide-react';
import type { AppTab } from '../types/clinic';

interface BottomNavProps {
  activeTab: AppTab;
  upcomingCount: number;
  onSelectTab: (tab: AppTab) => void;
  onOpenQuickBook: () => void;
}

export function BottomNav({
  activeTab,
  upcomingCount,
  onSelectTab,
  onOpenQuickBook,
}: BottomNavProps) {
  return (
    <nav
      aria-label="التنقل الرئيسي"
      className="fixed bottom-0 left-0 right-0 z-40 max-w-md mx-auto bg-white/95 backdrop-blur-md border-t border-slate-100 shadow-[0_-6px_24px_rgba(15,23,42,0.06)]"
    >
      <div className="grid grid-cols-5 items-center h-[68px] px-2">
        {/* الرئيسية */}
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          aria-current={activeTab === 'home' ? 'page' : undefined}
          className={`min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25A4C0] ${
            activeTab === 'home'
              ? 'text-[#25A4C0]'
              : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <Home className="w-5 h-5" aria-hidden="true" />
          <span className="text-[11px] font-bold whitespace-nowrap">
            الرئيسية
          </span>
        </button>

        {/* مواعيدي */}
        <button
          type="button"
          onClick={() => onSelectTab('appointments')}
          aria-current={activeTab === 'appointments' ? 'page' : undefined}
          className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25A4C0] ${
            activeTab === 'appointments'
              ? 'text-[#25A4C0]'
              : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <div className="relative">
            <CalendarDays className="w-5 h-5" aria-hidden="true" />
            {upcomingCount > 0 && (
              <span className="absolute -top-1.5 -left-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[#25A4C0] text-white text-[9px] font-extrabold flex items-center justify-center tabular-nums">
                {upcomingCount}
              </span>
            )}
          </div>
          <span className="text-[11px] font-bold whitespace-nowrap">
            مواعيدي
          </span>
        </button>

        {/* Center Floating + Quick Booking Button */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={onOpenQuickBook}
            aria-label="حجز موعد سريع"
            className="w-14 h-14 -mt-7 rounded-2xl bg-gradient-to-br from-[#1A7F96] via-[#25A4C0] to-[#35B8D4] hover:from-[#166E82] hover:to-[#29A8C4] text-white shadow-lg shadow-[#25A4C0]/35 flex items-center justify-center ring-4 ring-[#F7FAFC] active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A7F96]"
          >
            <Plus className="w-7 h-7 stroke-[2.5]" aria-hidden="true" />
          </button>
        </div>

        {/* الرسائل */}
        <button
          type="button"
          onClick={() => onSelectTab('messages')}
          aria-current={activeTab === 'messages' ? 'page' : undefined}
          className={`min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25A4C0] ${
            activeTab === 'messages'
              ? 'text-[#25A4C0]'
              : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <MessageCircle className="w-5 h-5" aria-hidden="true" />
          <span className="text-[11px] font-bold whitespace-nowrap">
            الرسائل
          </span>
        </button>

        {/* حسابي */}
        <button
          type="button"
          onClick={() => onSelectTab('profile')}
          aria-current={activeTab === 'profile' ? 'page' : undefined}
          className={`min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25A4C0] ${
            activeTab === 'profile'
              ? 'text-[#25A4C0]'
              : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <User className="w-5 h-5" aria-hidden="true" />
          <span className="text-[11px] font-bold whitespace-nowrap">حسابي</span>
        </button>
      </div>
    </nav>
  );
}
