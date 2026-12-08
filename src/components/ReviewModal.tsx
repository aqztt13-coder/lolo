import { useState } from 'react';
import { Loader2, Star, X } from 'lucide-react';
import type { Appointment } from '../types/clinic';

interface ReviewModalProps {
  appointment: Appointment;
  onClose: () => void;
  onSubmit: (rating: number, comment: string) => Promise<void>;
}

export function ReviewModal({ appointment, onClose, onSubmit }: ReviewModalProps) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (comment.trim().length < 3) {
      setError('يرجى كتابة تعليق مختصر عن تجربتك (3 أحرف على الأقل).');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(rating, comment.trim());
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'تعذر حفظ التقييم حالياً. يرجى المحاولة مجدداً.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
      className="fixed inset-0 z-50 max-w-md mx-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full rounded-3xl bg-white p-6 shadow-2xl border border-slate-100">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 id="review-modal-title" className="text-base font-extrabold text-[#1E293B]">
              تقييم الزيارة الطبية
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {appointment.doctorName} · {appointment.service}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-9 h-9 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="text-center py-2">
            <p className="text-xs font-bold text-slate-600 mb-2">
              ما مدى رضاك عن الرعاية المقدمة؟
            </p>
            <div className="flex items-center justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`تقييم ${star} من 5`}
                  className="p-1 transition-transform active:scale-90 cursor-pointer"
                >
                  <Star
                    className={`w-8 h-8 ${
                      star <= rating
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-slate-200'
                    }`}
                  />
                </button>
              ))}
            </div>
            <p className="text-xs font-extrabold text-[#1A7F96] mt-1.5">
              {rating === 5
                ? 'ممتاز جداً'
                : rating === 4
                ? 'جيد جداً'
                : rating === 3
                ? 'جيد'
                : rating === 2
                ? 'مقبول'
                : 'يحتاج تحسين'}
            </p>
          </div>

          <div>
            <label htmlFor="review-comment" className="block text-xs font-bold text-slate-700 mb-1.5">
              شاركنا رأيك لمساعدة المراجعين الآخرين
            </label>
            <textarea
              id="review-comment"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="اكتب ملاحظتك حول جودة العلاج وتعامل الطبيب..."
              className="w-full p-3.5 rounded-xl bg-[#F7FAFC] border border-slate-200 text-sm text-[#1E293B] resize-none focus:outline-none focus:ring-2 focus:ring-[#25A4C0]"
            />
          </div>

          {error && (
            <p className="text-xs font-bold text-rose-600 bg-rose-50 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] rounded-2xl bg-gradient-to-l from-[#1A7F96] to-[#25A4C0] text-white text-sm font-extrabold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جارٍ حفظ التقييم...</span>
              </>
            ) : (
              <span>إرسال التقييم</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
