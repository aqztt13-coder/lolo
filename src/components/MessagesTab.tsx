import { useEffect, useRef, useState } from 'react';
import { Phone, Send } from 'lucide-react';
import { CLINIC_INFO, QUICK_CHAT_PROMPTS } from '../data/clinicData';
import type { ChatMessage } from '../types/clinic';
import { ToothEmblem } from './ToothIllustration';

interface MessagesTabProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
}

export function MessagesTab({ messages, onSendMessage }: MessagesTabProps) {
  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    onSendMessage(cleaned);
    setDraft('');
  };

  return (
    <div className="flex flex-col h-[calc(100vh-76px)] bg-[#F7FAFC]">
      {/* Reception Header */}
      <header className="bg-white border-b border-slate-100 px-4 py-3.5 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-[#EAF7FA] flex items-center justify-center shrink-0">
            <ToothEmblem className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-extrabold text-[#1E293B] truncate">
              استقبال {CLINIC_INFO.shortName}
            </h1>
            <p className="text-[11px] text-[#1A7F96] font-semibold">
              رد فوري للاستفسارات والمواعيد
            </p>
          </div>
        </div>

        <a
          href={`tel:${CLINIC_INFO.phone.replace(/\s+/g, '')}`}
          aria-label="الاتصال باستقبال العيادة"
          className="min-w-[42px] min-h-[42px] rounded-xl bg-[#EAF7FA] hover:bg-[#25A4C0] text-[#1A7F96] hover:text-white flex items-center justify-center transition-colors shrink-0"
        >
          <Phone className="w-4.5 h-4.5" aria-hidden="true" />
        </a>
      </header>

      {/* Messages Feed */}
      <div
        className="flex-1 overflow-y-auto px-4 py-4 space-y-3"
        data-testid="chat-messages-list"
      >
        <div className="text-center text-[11px] text-slate-400 font-medium py-1">
          {CLINIC_INFO.hours}
        </div>

        {messages.map((msg) => {
          const isPatient = msg.sender === 'patient';
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${
                isPatient ? 'items-start' : 'items-end'
              }`}
            >
              <div
                className={`max-w-[84%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-2xs ${
                  isPatient
                    ? 'bg-[#25A4C0] text-white rounded-tr-sm'
                    : 'bg-white text-[#1E293B] border border-slate-100 rounded-tl-sm'
                }`}
              >
                <p>{msg.text}</p>
                <span
                  className={`block mt-1.5 text-[10px] tabular-nums ${
                    isPatient ? 'text-white/80' : 'text-slate-400'
                  }`}
                >
                  {msg.timeLabel}
                </span>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Quick Prompts + Composer */}
      <div className="bg-white border-t border-slate-100 px-4 pt-3 pb-4 space-y-2.5 shrink-0">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {QUICK_CHAT_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => onSendMessage(prompt)}
              className="min-h-[36px] px-3 rounded-xl bg-[#F0FAFC] hover:bg-[#DCF3F9] text-[#1A7F96] text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors"
            >
              {prompt}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <label htmlFor="reception-chat-input" className="sr-only">
            اكتب رسالتك إلى استقبال العيادة
          </label>
          <input
            id="reception-chat-input"
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="اكتب استفسارك لاستقبال العيادة..."
            className="flex-1 h-12 px-4 rounded-2xl bg-[#F7FAFC] border border-slate-200 text-sm text-[#1E293B] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#25A4C0]"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label="إرسال الرسالة"
            className="min-w-[48px] min-h-[48px] rounded-2xl bg-[#25A4C0] hover:bg-[#1A7F96] disabled:bg-slate-200 disabled:text-slate-400 text-white flex items-center justify-center transition-colors shrink-0"
          >
            <Send className="w-5 h-5" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
