import { ArrowLeft, ShieldCheck, CalendarCheck2, Award } from 'lucide-react';
import { CLINIC_INFO } from '../data/clinicData';
import { GlowingToothHero, ToothEmblem } from './ToothIllustration';

interface OnboardingScreenProps {
  onStart: () => void;
}

export function OnboardingScreen({ onStart }: OnboardingScreenProps) {
  return (
    <div className="min-h-screen flex flex-col bg-white overflow-hidden">
      {/* Top Half: Smooth Medical Teal Gradient + Glowing 3D SVG Tooth */}
      <div className="relative flex-1 min-h-[50vh] bg-gradient-to-br from-[#1A7F96] via-[#25A4C0] to-[#35B8D4] flex flex-col items-center justify-between px-6 pt-8 pb-16 text-white overflow-hidden">
        {/* Subtle ambient decorative circles */}
        <div
          className="pointer-events-none absolute -top-16 -left-16 w-56 h-56 rounded-full bg-white/10 blur-2xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute bottom-4 -right-12 w-48 h-48 rounded-full bg-[#0F5C6E]/25 blur-2xl"
          aria-hidden="true"
        />

        {/* Brand top title */}
        <div className="relative z-10 flex items-center gap-2.5 text-white/95">
          <span className="w-8 h-8 rounded-xl bg-white/18 backdrop-blur-sm flex items-center justify-center">
            <ToothEmblem className="w-5 h-5" variant="white" />
          </span>
          <span className="text-sm font-bold tracking-tight">
            {CLINIC_INFO.shortName}
          </span>
        </div>

        {/* Center 3D-style glowing tooth illustration */}
        <div className="relative z-10 my-auto flex flex-col items-center justify-center py-4">
          <GlowingToothHero className="w-56 h-56 drop-shadow-sm" />
        </div>

        <div className="h-2" aria-hidden="true" />
      </div>

      {/* Bottom Half: Overlapping Pure White Sheet */}
      <div className="relative z-20 -mt-10 rounded-t-[2.25rem] bg-white px-7 pt-8 pb-9 shadow-[0_-12px_40px_rgba(26,127,150,0.16)] flex flex-col items-center text-center">
        {/* Small tooth emblem */}
        <div className="w-14 h-14 rounded-2xl bg-[#EAF7FA] flex items-center justify-center mb-5 shadow-xs">
          <ToothEmblem className="w-8 h-8" />
        </div>

        <h1 className="text-[1.6rem] font-extrabold text-[#1E293B] leading-snug text-balance mb-3">
          تواصل مع نخبة أطباء الأسنان فوراً
        </h1>

        <p className="text-sm text-slate-500 leading-relaxed max-w-[310px] mb-6">
          احجز موعدك بسهولة واختر الخدمة المناسبة لابتسامة صحية ومشرقة
        </p>

        {/* Quiet 3-column clinic trust highlights (unboxed clean metadata) */}
        <div className="w-full grid grid-cols-3 gap-2 py-3.5 mb-6 border-y border-slate-100 text-xs text-slate-600">
          <div className="flex flex-col items-center gap-1">
            <Award className="w-4 h-4 text-[#25A4C0]" aria-hidden="true" />
            <span className="font-semibold text-[#1E293B]">أطباء معتمدون</span>
          </div>
          <div className="flex flex-col items-center gap-1 border-x border-slate-100">
            <CalendarCheck2 className="w-4 h-4 text-[#25A4C0]" aria-hidden="true" />
            <span className="font-semibold text-[#1E293B]">حجز فوري</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <ShieldCheck className="w-4 h-4 text-[#25A4C0]" aria-hidden="true" />
            <span className="font-semibold text-[#1E293B]">عناية متكاملة</span>
          </div>
        </div>

        {/* Primary CTA */}
        <button
          type="button"
          onClick={onStart}
          className="w-full min-h-[54px] rounded-2xl bg-gradient-to-l from-[#1A7F96] to-[#25A4C0] hover:from-[#166E82] hover:to-[#1F93AD] text-white font-bold text-base shadow-lg shadow-[#25A4C0]/30 flex items-center justify-center gap-2.5 active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25A4C0] focus-visible:ring-offset-2"
        >
          <span>ابدأ الآن</span>
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
        </button>

        <p className="mt-4 text-xs text-slate-400">
          {CLINIC_INFO.fullName}
        </p>
      </div>
    </div>
  );
}
