import type { LanguageCode } from '../types';

const HEADER_LANGUAGES: Array<{ code: LanguageCode; label: string; fullName: string }> = [
  { code: 'en', label: 'EN', fullName: 'English' },
  { code: 'hi', label: 'हि', fullName: 'Hindi' },
  { code: 'mr', label: 'म', fullName: 'Marathi' },
];

interface DashboardHeaderProps {
  language: LanguageCode;
  locationLabel: string;
  onLanguageChange: (language: LanguageCode) => void;
  onOpenSetup: () => void;
}

/** Persistent top navigation bar for the AirWise dashboard view. */
export function DashboardHeader({
  language,
  locationLabel,
  onLanguageChange,
  onOpenSetup,
}: DashboardHeaderProps) {
  return (
    <header className="sticky top-0 w-full z-40 bg-white/85 backdrop-blur-md border-b border-[#bdc9ca]/40 shadow-xs">
      <div className="h-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-tr from-[#0e7c86] to-[#00626a] text-white shadow-sm ring-2 ring-[#00626a]/10">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              air
            </span>
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-lg text-[#131b2e] tracking-tight leading-none">
                AirWise
              </span>
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800 tracking-wide">
                LIVE
              </span>
            </div>
            <span className="text-[11px] text-[#3e494a] leading-none hidden sm:inline-block">
              Family Air Intelligence
            </span>
          </div>
        </div>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-1.5 bg-[#f2f3ff]/70 p-1 rounded-full border border-[#bdc9ca]/30"
        >
          <span
            aria-current="page"
            className="font-semibold text-sm bg-white text-[#00626a] shadow-xs px-4 py-1.5 rounded-full flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px] text-[#00626a]" aria-hidden="true">
              wb_twilight
            </span>
            <span>Today&apos;s Air</span>
          </span>
          <button
            type="button"
            onClick={onOpenSetup}
            className="font-medium text-sm text-[#3e494a] hover:text-[#131b2e] px-4 py-1.5 rounded-full hover:bg-[#e2e7ff]/60 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              group
            </span>
            <span>Family Setup</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#006d38]" aria-hidden="true" />
          </button>
        </nav>

        <div className="flex items-center gap-2.5">
          <div
            className="flex items-center bg-[#f2f3ff] rounded-full p-0.5 border border-[#bdc9ca]/40"
            role="group"
            aria-label="Plan language"
          >
            {HEADER_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => {
                  if (language !== lang.code) {
                    onLanguageChange(lang.code);
                  }
                }}
                aria-pressed={language === lang.code}
                aria-label={`${lang.fullName} (${lang.label})`}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                  language === lang.code
                    ? 'bg-[#00626a] text-white shadow-2xs'
                    : 'text-[#3e494a] hover:text-[#131b2e]'
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>
          <div className="hidden sm:flex items-center gap-1.5 bg-white border border-[#bdc9ca]/50 text-[#3e494a] px-3 py-1.5 rounded-full shadow-2xs">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#874700] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#ab5c00]" />
            </span>
            <span className="material-symbols-outlined text-[15px] text-[#00626a] ml-0.5" aria-hidden="true">
              location_on
            </span>
            <span className="text-xs font-medium text-[#131b2e]">{locationLabel}</span>
          </div>
          <button
            type="button"
            aria-label="Edit family profile"
            onClick={onOpenSetup}
            className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#00626a] to-[#0e7c86] text-white flex items-center justify-center ring-2 ring-[#00626a]/20 shadow-xs hover:opacity-95 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              family_restroom
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
