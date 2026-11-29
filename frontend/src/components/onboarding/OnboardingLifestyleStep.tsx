import type { CommuteMode, CookingFuel, HouseholdProfile, LanguageCode } from '../../types';

const COMMUTE_OPTIONS: Array<{ value: CommuteMode; label: string; icon: string }> = [
  { value: 'walk', label: 'Walk', icon: 'directions_walk' },
  { value: 'cycle', label: 'Cycle', icon: 'pedal_bike' },
  { value: 'two_wheeler', label: 'Two-wheeler', icon: 'two_wheeler' },
  { value: 'car', label: 'Car', icon: 'directions_car' },
  { value: 'bus', label: 'Bus', icon: 'directions_bus' },
  { value: 'metro', label: 'Metro', icon: 'train' },
  { value: 'wfh', label: 'Work from Home', icon: 'home_work' },
];

export const ROUTINE_BLOCKS: Array<{
  id: string;
  label: string;
  time: string;
  icon: string;
  iconBg: string;
  iconText: string;
  warning: string;
  warningBg: string;
  warningText: string;
  warningBorder: string;
  tip: string;
  defaultOn: boolean;
}> = [
  {
    id: 'run',
    label: 'Morning Run / Walk',
    time: '6:00 AM – 7:30 AM',
    icon: 'directions_run',
    iconBg: 'bg-teal-100',
    iconText: 'text-teal-800',
    warning: 'Peak Fog & PM2.5',
    warningBg: 'bg-amber-50',
    warningText: 'text-amber-700',
    warningBorder: 'border-amber-200',
    tip: 'Indoor workout advised',
    defaultOn: true,
  },
  {
    id: 'school',
    label: 'School Drop-off / Bus',
    time: '7:45 AM – 8:30 AM',
    icon: 'backpack',
    iconBg: 'bg-amber-100',
    iconText: 'text-amber-900',
    warning: 'High Exhaust',
    warningBg: 'bg-orange-50',
    warningText: 'text-orange-700',
    warningBorder: 'border-orange-200',
    tip: 'Wear N95 on bike/bus',
    defaultOn: true,
  },
  {
    id: 'evening',
    label: 'Evening Play / Park',
    time: '5:30 PM – 7:00 PM',
    icon: 'park',
    iconBg: 'bg-slate-100',
    iconText: 'text-slate-600',
    warning: 'AQI Moderating',
    warningBg: 'bg-emerald-50',
    warningText: 'text-emerald-700',
    warningBorder: 'border-emerald-200',
    tip: 'Safe in green parks',
    defaultOn: false,
  },
];

const LANGUAGE_OPTIONS: Array<{ value: LanguageCode; label: string }> = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'हिन्दी (Hindi)' },
  { value: 'mr', label: 'मराठी (Marathi)' },
];

const COOKING_OPTIONS: Array<{ value: CookingFuel; label: string }> = [
  { value: 'lpg', label: 'LPG' },
  { value: 'induction', label: 'Induction / Electric' },
  { value: 'other', label: 'Other' },
];

interface OnboardingLifestyleStepProps {
  profile: HouseholdProfile;
  routineOn: Record<string, boolean>;
  onProfileChange: (updater: (prev: HouseholdProfile) => HouseholdProfile) => void;
  onToggleRoutine: (blockId: string, nextValue: boolean) => void;
  onClearError: () => void;
}

/** Step 3 of onboarding: commute mode, outdoor windows, home air setup, and language. */
export function OnboardingLifestyleStep({
  profile,
  routineOn,
  onProfileChange,
  onToggleRoutine,
  onClearError,
}: OnboardingLifestyleStepProps) {
  return (
    <section className="bg-white rounded-2xl p-6 shadow-sm border border-[#bdc9ca]/40">
      <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#bdc9ca]/20">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-full bg-[#00626a]/10 text-[#00626a] font-bold text-xs flex items-center justify-center">
            3
          </span>
          <div>
            <h2 className="font-bold text-base text-[#131b2e]">Key Daily Outdoor Windows</h2>
            <p className="text-xs text-[#3e494a]">
              Toggle routines to receive proactive ventilation &amp; mask recommendations
            </p>
          </div>
        </div>
      </div>

      <div className="mb-4">
        <p className="text-xs font-bold text-[#131b2e] mb-2">Primary commute mode:</p>
        <div className="flex flex-wrap gap-2">
          {COMMUTE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              aria-pressed={profile.commute === opt.value}
              onClick={() => onProfileChange((p) => ({ ...p, commute: opt.value }))}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                profile.commute === opt.value
                  ? 'bg-[#00626a] text-white border-[#00626a]'
                  : 'bg-[#f2f3ff] text-[#3e494a] border-[#bdc9ca]/40 hover:border-[#00626a]/40'
              }`}
            >
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                {opt.icon}
              </span>
              {opt.label}
            </button>
          ))}
        </div>

        {profile.commute !== 'wfh' ? (
          <div className="mt-3">
            <label htmlFor="commute-km" className="text-xs font-medium text-[#3e494a] block mb-1">
              One-way distance (km)
            </label>
            <input
              id="commute-km"
              type="number"
              min={0}
              max={200}
              step={1}
              value={profile.commute_km}
              onChange={(e) => {
                onClearError();
                onProfileChange((p) => ({
                  ...p,
                  commute_km: e.target.value === '' ? 0 : +e.target.value,
                }));
              }}
              className="w-32 bg-[#f2f3ff] text-[#131b2e] text-sm px-4 py-2.5 rounded-xl border border-[#bdc9ca]/30 focus:border-[#00626a] focus:ring-2 focus:ring-[#00626a]/20 transition-all outline-none"
            />
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
        {ROUTINE_BLOCKS.map((block) => {
          const isOn = routineOn[block.id] ?? false;
          return (
            <div
              key={block.id}
              onClick={() => onToggleRoutine(block.id, !isOn)}
              role="checkbox"
              aria-checked={isOn}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  onToggleRoutine(block.id, !isOn);
                }
              }}
              className={`rounded-xl p-3.5 flex flex-col justify-between transition-all hover:shadow-sm cursor-pointer select-none border-2 outline-none focus-visible:ring-2 focus-visible:ring-[#00626a] ${
                isOn
                  ? 'border-[#00626a]/40 bg-teal-50/20'
                  : 'border-[#bdc9ca]/30 bg-[#f2f3ff] opacity-75'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-8 h-8 rounded-lg ${block.iconBg} ${block.iconText} flex items-center justify-center`}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined text-[18px]">{block.icon}</span>
                  </div>
                  <div>
                    <span className="font-bold text-sm text-[#131b2e] block">{block.label}</span>
                    <span className="text-xs text-[#3e494a] font-mono">{block.time}</span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={isOn}
                  readOnly
                  tabIndex={-1}
                  aria-hidden="true"
                  className="rounded text-[#00626a] w-4 h-4 border-[#bdc9ca] pointer-events-none"
                />
              </div>
              <div className="mt-3 pt-2.5 border-t border-[#bdc9ca]/20 flex items-center justify-between text-xs">
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${block.warningBg} ${block.warningText} px-2 py-0.5 rounded-md border ${block.warningBorder}`}
                >
                  <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                    warning
                  </span>
                  {block.warning}
                </span>
                <span className="text-[11px] text-[#3e494a]">{block.tip}</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
        <div className="bg-[#f2f3ff] rounded-xl p-3 border border-[#bdc9ca]/30">
          <p className="text-xs font-bold text-[#131b2e] mb-2">Home air setup:</p>
          <div className="flex flex-col gap-2">
            {(
              [
                { key: 'ac', label: 'Air conditioner (AC)', icon: 'ac_unit' },
                { key: 'purifier', label: 'Air purifier (HEPA)', icon: 'air_purifier_gen' },
              ] as const
            ).map(({ key, label, icon }) => (
              <label key={key} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={key === 'ac' ? profile.home.ac : profile.home.purifier}
                  onChange={(e) =>
                    onProfileChange((p) => ({
                      ...p,
                      home: { ...p.home, [key]: e.target.checked },
                    }))
                  }
                  className="rounded text-[#00626a] w-4 h-4 border-[#bdc9ca]"
                />
                <span className="material-symbols-outlined text-[16px] text-[#3e494a]" aria-hidden="true">
                  {icon}
                </span>
                <span className="text-xs font-medium text-[#131b2e]">{label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="bg-[#f2f3ff] rounded-xl p-3 border border-[#bdc9ca]/30">
          <p className="text-xs font-bold text-[#131b2e] mb-2">Cooking fuel:</p>
          <div className="flex flex-col gap-2">
            {COOKING_OPTIONS.map((opt) => (
              <label key={opt.value} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="cooking"
                  value={opt.value}
                  checked={profile.home.cooking === opt.value}
                  onChange={() =>
                    onProfileChange((p) => ({ ...p, home: { ...p.home, cooking: opt.value } }))
                  }
                  className="text-[#00626a] w-4 h-4 border-[#bdc9ca]"
                />
                <span className="text-xs font-medium text-[#131b2e]">{opt.label}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-3">
        <label htmlFor="language-select" className="text-xs font-bold text-[#131b2e] block mb-1">
          Plan language
        </label>
        <select
          id="language-select"
          value={profile.language}
          onChange={(e) =>
            onProfileChange((p) => ({ ...p, language: e.target.value as LanguageCode }))
          }
          className="bg-[#f2f3ff] text-[#131b2e] text-sm px-4 py-2.5 rounded-xl border border-[#bdc9ca]/30 focus:border-[#00626a] focus:ring-2 focus:ring-[#00626a]/20 transition-all outline-none"
        >
          {LANGUAGE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
    </section>
  );
}
