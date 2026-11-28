import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ApiError, sendChat } from '../api/client';
import type { AirReading, ChatMessage, HouseholdProfile } from '../types';

interface ChatProps {
  air: AirReading;
  profile: HouseholdProfile;
  locationLabel: string;
}

const SUGGESTED_QUESTIONS = [
  'Is it safe to jog today?',
  'What window hours are cleanest today?',
  'Do children need N95 masks outdoors?',
  "Precautions for asthma sufferers today",
];

export function Chat({ air, profile, locationLabel }: ChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const chatInputId = useId();

  useEffect(() => {
    if (typeof messagesEndRef.current?.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, sending]);

  async function submitQuestion(rawQuestion: string) {
    const trimmed = rawQuestion.trim();
    if (!trimmed || sending) return;
    const userMsg: ChatMessage = { id: `user-${Date.now()}`, role: 'user', text: trimmed };
    setMessages((p) => [...p, userMsg]);
    setInput('');
    setError(null);
    setSending(true);
    try {
      const response = await sendChat({ message: trimmed, profile, air });
      setMessages((p) => [...p, { id: `assistant-${Date.now()}`, role: 'assistant', text: response.reply }]);
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === 'rate_limited'
          ? 'Too many requests. Try again in a minute.'
          : "Couldn't answer right now. Try again.",
      );
    } finally {
      setSending(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void submitQuestion(input);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter') { e.preventDefault(); void submitQuestion(input); }
  }

  const greeting = useMemo(
    () =>
      `👋 Hello! ${locationLabel}'s PM2.5 is currently at ${air.pollutants.pm25 !== null ? `${Math.round(air.pollutants.pm25)} µg/m³` : 'measured'} (AQI ${air.aqi} — ${air.category}). I've tailored suggestions for your household. What would you like to know?`,
    [locationLabel, air],
  );

  return (
    <section
      aria-labelledby="assistant-dock-title"
      className="bg-white border border-[#bdc9ca]/40 rounded-3xl shadow-sm p-6 sm:p-7 relative overflow-hidden"
    >
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-[#bdc9ca]/20">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#00626a] to-[#0e7c86] text-white flex items-center justify-center shadow-sm">
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">smart_toy</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-[#131b2e]" id="assistant-dock-title">AirWise Intelligent Assistant</h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0e7c86] text-white">AI Powered</span>
            </div>
            <p className="text-xs text-[#3e494a]">Instant, science-backed guidance calibrated to {locationLabel} readings</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-amber-900 bg-amber-50 border border-amber-200/60 px-3 py-1.5 rounded-xl">
          <span className="material-symbols-outlined text-[15px] text-amber-700" aria-hidden="true">verified_user</span>
          <span>Guidance only · Consult your physician for medical emergencies</span>
        </div>
      </div>

      {/* Chat stream */}
      <div
        className="py-4 space-y-3.5 max-h-[320px] overflow-y-auto pr-1"
        aria-live="polite"
        aria-label="Chat conversation"
      >
        {/* Greeting */}
        <div className="flex flex-col items-start gap-1 max-w-2xl">
          <div className="bg-[#f2f3ff] text-[#131b2e] rounded-2xl rounded-tl-sm px-4 py-3 text-sm leading-relaxed border border-[#bdc9ca]/20 shadow-sm">
            {greeting}
          </div>
          <span className="text-[10px] text-[#3e494a] pl-2">AirWise Engine · {air.source}</span>
        </div>

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col gap-1 ${msg.role === 'user' ? 'items-end ml-auto max-w-xl' : 'items-start max-w-2xl'}`}
          >
            <div
              className={`rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                msg.role === 'user'
                  ? 'bg-[#00626a] text-white rounded-tr-sm font-medium'
                  : 'bg-[#f2f3ff] text-[#131b2e] rounded-tl-sm border border-[#bdc9ca]/20'
              }`}
            >
              {msg.text}
            </div>
            <span className={`text-[10px] text-[#3e494a] ${msg.role === 'user' ? 'pr-1' : 'pl-2'}`}>
              {msg.role === 'user' ? 'You' : `AirWise · calibrated to ${locationLabel}`}
            </span>
          </div>
        ))}

        {sending && (
          <div className="flex flex-col items-start gap-1 max-w-2xl">
            <div className="bg-[#f2f3ff] text-[#3e494a] rounded-2xl rounded-tl-sm px-4 py-3 text-sm border border-[#bdc9ca]/20 shadow-sm animate-pulse">
              Checking today's readings…
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5" role="alert">
            <span className="material-symbols-outlined text-[18px] shrink-0">error</span>
            {error}
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggestion chips */}
      <div className="pt-2 pb-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
          <span className="text-[11px] text-[#3e494a] font-medium shrink-0 flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]">tips_and_updates</span> Suggested:
          </span>
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={sending}
              onClick={() => void submitQuestion(q)}
              className="shrink-0 px-3.5 py-1.5 rounded-full bg-[#f2f3ff] hover:bg-[#eaedff] text-[#131b2e] border border-[#bdc9ca]/30 font-medium text-xs transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Input */}
      <form
        onSubmit={handleFormSubmit}
        className="flex items-center gap-2 bg-[#f2f3ff] rounded-2xl p-1.5 pl-4 border border-[#bdc9ca]/30 focus-within:ring-2 focus-within:ring-[#00626a] focus-within:bg-white transition-all shadow-sm"
      >
        <label htmlFor={chatInputId} className="sr-only">Ask AirWise a question</label>
        <input
          id={chatInputId}
          type="text"
          maxLength={500}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={sending}
          placeholder="Ask about outdoor sports, air purifiers, masks, or stroller walks…"
          className="flex-1 bg-transparent text-sm text-[#131b2e] placeholder:text-[#3e494a]/70 border-0 focus:outline-none focus:ring-0 py-2"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label="Send question"
          className="w-10 h-10 rounded-xl bg-[#00626a] text-white hover:bg-[#0e7c86] hover:shadow transition-all flex items-center justify-center shrink-0 disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[20px]">send</span>
        </button>
      </form>
    </section>
  );
}
