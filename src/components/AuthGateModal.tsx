import { useState } from 'react';
import { ShieldCheck, Sparkles, X, Loader2 } from 'lucide-react';
import { ToothEmblem } from './ToothIllustration';

interface AuthGateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSignInWithGoogle: () => Promise<boolean>;
  reason?: string;
}

export function AuthGateModal({
  isOpen,
  onClose,
  onSignInWithGoogle,
  reason,
}: AuthGateModalProps) {
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      await onSignInWithGoogle();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm rounded-3xl bg-white shadow-2xl overflow-hidden border border-slate-100">
        <div className="bg-gradient-to-l from-[#1A7F96] to-[#35B8D4] px-5 py-5 text-white relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="absolute top-4 left-4 w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>

          <div className="w-12 h-12 rounded-2xl bg-white/18 flex items-center justify-center mb-3">
            <ToothEmblem className="w-7 h-7" variant="white" />
          </div>
          <h2 id="auth-modal-title" className="text-lg font-extrabold">
            تسجيل الدخول إلى عيادة لؤلؤة الابتسامة
          </h2>
          <p className="text-xs text-white/85 mt-1 leading-relaxed">
            {reason ||
              'سجّل دخولك بحساب Google لحفظ مواعيدك سحابياً، تلقي تذكيرات 24 ساعة وساعتين، والتواصل المباشر مع الاستقبال.'}
          </p>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-2xl bg-[#F7FAFC] p-3.5 space-y-2 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#25A4C0] shrink-0" />
              <span>حماية كاملة لسجلك الطبي ومواعيدك بتحقق آمن</span>
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#25A4C0] shrink-0" />
              <span>مزامنة فورية مع قائمة الانتظار ولوحات الأطباء والإدارة</span>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleLogin}
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-l from-[#1A7F96] to-[#25A4C0] hover:from-[#166E82] hover:to-[#1E92AC] disabled:opacity-60 text-white font-extrabold text-sm shadow-md shadow-[#25A4C0]/25 flex items-center justify-center gap-2.5 transition-all cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4.5 h-4.5 animate-spin" />
                <span>جارٍ تسجيل الدخول...</span>
              </>
            ) : (
              <>
                <svg className="w-4.5 h-4.5 bg-white rounded-full p-0.5" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z" />
                  <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-3l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1C3.3 21.3 7.3 24 12 24z" />
                  <path fill="#FBBC05" d="M5.3 14.2c-.2-.7-.4-1.4-.4-2.2s.1-1.5.4-2.2V6.7H1.3C.5 8.3 0 10.1 0 12s.5 3.7 1.3 5.3l4-3.1z" />
                  <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C17.9 1.2 15.2 0 12 0 7.3 0 3.3 2.7 1.3 6.7l4 3.1c.9-2.9 3.6-5 6.7-5z" />
                </svg>
                <span>المتابعة عبر حساب Google</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[40px] rounded-xl text-xs font-bold text-slate-500 hover:text-slate-700 transition-colors cursor-pointer"
          >
            متابعة التصفح كزائر
          </button>
        </div>
      </div>
    </div>
  );
}
