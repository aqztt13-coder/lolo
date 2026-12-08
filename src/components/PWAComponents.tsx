import { useState } from 'react';
import { CheckCircle2, Download, Share, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useI18n } from '../i18n/I18nContext';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const { t } = useI18n();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-slate-900/95 text-white px-4 py-2.5 rounded-2xl shadow-lg flex items-center gap-2.5 text-xs font-bold border border-slate-700 max-w-[92vw]"
    >
      <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
      <span>{t.offlineBanner}</span>
    </div>
  );
}

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showBrowserGuide, setShowBrowserGuide] = useState(false);
  const { t } = useI18n();

  if (isInstalled) {
    return (
      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
        <CheckCircle2 className="w-4 h-4" />
        <span>التطبيق مثبت على جهازك</span>
      </div>
    );
  }

  const handleClick = async () => {
    if (isInstallable) {
      await promptInstall();
    } else if (isIOS) {
      setShowIOSGuide(true);
    } else {
      setShowBrowserGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 text-[#1A7F96] border border-teal-200/80 text-xs font-bold hover:bg-teal-100/70 transition-colors cursor-pointer'
            : 'w-full py-3 px-4 rounded-xl bg-gradient-to-l from-[#1A7F96] to-[#25A4C0] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm hover:opacity-95 transition-opacity cursor-pointer'
        }
      >
        <Download className="w-4 h-4" />
        <span>{t.installApp}</span>
      </button>

      {(showIOSGuide || showBrowserGuide) && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-extrabold text-slate-800">
                تثبيت تطبيق عيادة لؤلؤة الابتسامة
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowIOSGuide(false);
                  setShowBrowserGuide(false);
                }}
                aria-label="إغلاق"
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {showIOSGuide ? (
              <ol className="text-sm text-slate-600 space-y-2.5 leading-relaxed list-decimal list-inside">
                <li>
                  اضغط على زر المشاركة{' '}
                  <Share className="inline w-4 h-4 text-[#25A4C0]" /> في شريط
                  متصفح Safari بالأسفل.
                </li>
                <li>اختر &quot;إضافة إلى الشاشة الرئيسية&quot; (Add to Home Screen).</li>
                <li>اضغط على &quot;إضافة&quot; لتشغيل التطبيق مثل التطبيقات الأصلية.</li>
              </ol>
            ) : (
              <p className="text-sm text-slate-600 leading-relaxed">
                يمكنك تثبيت تطبيق العيادة مباشرة من شريط عنوان المتصفح (أيقونة التثبيت) أو من قائمة المتصفح عبر خيار &quot;تثبيت التطبيق&quot; للوصول السريع والعمل حتى مع ضعف الإنترنت.
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
