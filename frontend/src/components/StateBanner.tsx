import type { BannerTone } from '../types';

interface StateBannerProps {
  tone: BannerTone;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

const TONE_STYLES: Record<BannerTone, { wrap: string; iconBg: string; icon: string; label: string }> = {
  info: {
    wrap: 'bg-teal-50/80 border-teal-200 text-[#004f56]',
    iconBg: 'bg-teal-100 text-[#00626a]',
    icon: 'info',
    label: 'Notice',
  },
  warning: {
    wrap: 'bg-amber-50/90 border-amber-300/70 text-amber-950',
    iconBg: 'bg-amber-100 text-[#ab5c00]',
    icon: 'warning',
    label: 'Warning',
  },
  error: {
    wrap: 'bg-[#ffdad6]/60 border-[#ba1a1a]/30 text-[#93000a]',
    iconBg: 'bg-[#ffdad6] text-[#ba1a1a]',
    icon: 'error',
    label: 'Error',
  },
};

export function StateBanner({ tone, message, actionLabel, onAction }: StateBannerProps) {
  const style = TONE_STYLES[tone];

  return (
    <div
      className={`rounded-2xl border p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 backdrop-blur-xs shadow-xs ${style.wrap}`}
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
    >
      <div className="flex items-center gap-3">
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${style.iconBg}`}>
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            {style.icon}
          </span>
        </div>
        <span className="text-sm font-medium leading-snug">
          <span className="sr-only">{style.label}: </span>
          {message}
        </span>
      </div>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="px-4 py-1.5 rounded-xl bg-white border border-current/20 text-xs font-semibold hover:opacity-90 transition-opacity shrink-0 cursor-pointer"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
