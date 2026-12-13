import React from 'react';
import { Bot, Send } from 'lucide-react';
import { UnarFox } from '../../UnarFox';

const QUICK_PROMPTS = [
  'ამიხსენი ეს ვიდეო მარტივი სიტყვებით',
  'მომეცი პრაქტიკული მაგალითი ჩემს პროექტზე',
  'რა არის მთავარი აზრი ამ მასალაში?',
];

export function AiMentorChatPanel({
  messages,
  sending,
  input,
  setInput,
  sendMessage,
  isQuotaExhausted,
  status,
  endRef,
}) {
  return (
    <div className="space-y-4">
      <div className="bg-[#F4F4F6] rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 space-y-3.5 max-h-[380px] overflow-y-auto">
        {messages.length === 0 ? (
          <div className="py-6 text-center space-y-3">
            <UnarFox
              variant="mentor"
              size={120}
              className="mx-auto max-sm:!w-[90px] max-sm:!h-[90px]"
            />
            <p className="text-xs font-medium text-[#464555] max-w-md mx-auto leading-relaxed">
              დაუსვით ნებისმიერი კითხვა ვიდეოზე, მის შინაარსზე ან თქვენს არჩეულ პროექტზე:
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={isQuotaExhausted}
                  onClick={() => sendMessage(q)}
                  className="px-3.5 py-2 rounded-full bg-white hover:bg-[#EEEEF2] border border-[#E2E8F0] hover:border-[#7C3AED]/40 text-[11px] font-semibold text-[#0B0719] shadow-xs transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, idx) => {
            const isLastModel = !sending && m.role !== 'user' && idx === messages.map((x) => x.role !== 'user').lastIndexOf(true);
            return (
              <div key={idx} className={`flex items-end gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {m.role !== 'user' && (
                  isLastModel ? (
                    <UnarFox
                      variant="mentor"
                      size={48}
                      className="shrink-0 max-sm:!w-[38px] max-sm:!h-[38px]"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-xl bg-[#7C3AED] text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Bot className="w-4 h-4" />
                    </div>
                  )
                )}
                <div
                  className={`max-w-[88%] sm:max-w-[82%] px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#7C3AED] text-white rounded-br-sm shadow-sm font-medium'
                      : 'bg-white text-[#0B0719] border border-[#E2E8F0] rounded-bl-sm shadow-xs'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            );
          })
        )}
        {sending && (
          <div className="flex items-center gap-2.5 justify-start">
            <UnarFox
              variant="thinking"
              size={84}
              className="shrink-0 max-sm:!w-[64px] max-sm:!h-[64px]"
            />
            <div className="px-4 py-3 rounded-2xl bg-white border border-[#E2E8F0] flex items-center gap-2 text-xs font-medium text-[#464555]">
              <span>AI მენტორი ფიქრობს...</span>
              <span className="inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED] animate-bounce [animation-delay:-0.2s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED] animate-bounce [animation-delay:-0.1s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED] animate-bounce" />
              </span>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {isQuotaExhausted && (
        <div className="px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
          დღიური AI კვოტა ამოიწურა ({status.remainingToday}/{status.dailyLimitPerUser}). კვოტა განახლდება ღამის 12:00 საათზე.
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          disabled={isQuotaExhausted}
          onChange={(e) => setInput(e.target.value)}
          placeholder={isQuotaExhausted ? 'დღიური კვოტა ამოიწურა — სცადეთ ხვალ' : 'დაწერეთ კითხვა ვიდეოს ან თქვენი პროექტის შესახებ...'}
          className="flex-1 min-w-0 px-3.5 sm:px-4 py-3 rounded-full bg-[#F4F4F6] border border-[#E2E8F0] text-xs text-[#0B0719] focus:outline-none focus:border-totc-cyan disabled:opacity-60 disabled:cursor-not-allowed"
        />
        <button
          type="submit"
          disabled={sending || !input.trim() || isQuotaExhausted}
          className="px-4 sm:px-5 py-3 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] hover:brightness-110 text-white text-xs font-extrabold disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 shrink-0 cursor-pointer shadow-md"
        >
          <Send className="w-3.5 h-3.5" />
          <span>გაგზავნა</span>
        </button>
      </form>
    </div>
  );
}

export default AiMentorChatPanel;
