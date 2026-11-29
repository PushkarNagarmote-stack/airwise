import type { HouseholdMember, HouseholdProfile, Sensitivity } from '../../types';

const MEMBER_OPTIONS: Array<{
  value: HouseholdMember;
  label: string;
  sub: string;
  icon: string;
  iconBg: string;
  iconText: string;
}> = [
  {
    value: 'adult',
    label: 'Adults (18–64)',
    sub: 'Standard threshold',
    icon: 'person',
    iconBg: 'bg-teal-100',
    iconText: 'text-teal-800',
  },
  {
    value: 'child',
    label: 'Children / Toddlers',
    sub: 'Breathes 2× air per kg',
    icon: 'child_care',
    iconBg: 'bg-amber-100',
    iconText: 'text-amber-800',
  },
  {
    value: 'elder',
    label: 'Seniors (65+)',
    sub: 'Cardiovascular guard',
    icon: 'elderly',
    iconBg: 'bg-rose-100',
    iconText: 'text-rose-700',
  },
];

const SENSITIVITY_OPTIONS: Array<{ value: Sensitivity; label: string; icon: string }> = [
  { value: 'asthma', label: 'Asthma / Sensitive', icon: 'pulmonology' },
  { value: 'heart_condition', label: 'Heart Condition', icon: 'cardiology' },
  { value: 'pregnancy', label: 'Pregnancy', icon: 'pregnant_woman' },
  { value: 'none', label: 'None', icon: 'check_circle' },
];

interface OnboardingMembersStepProps {
  profile: HouseholdProfile;
  onToggleMember: (member: HouseholdMember) => void;
  onToggleSensitivity: (sensitivity: Sensitivity) => void;
}

/** Step 2 of onboarding: household age groups and respiratory/cardiac sensitivities. */
export function OnboardingMembersStep({
  profile,
  onToggleMember,
  onToggleSensitivity,
}: OnboardingMembersStepProps) {
  return (
    <section className="bg-white rounded-2xl p-6 shadow-sm border border-[#bdc9ca]/40">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 mb-4 border-b border-[#bdc9ca]/20 gap-2">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-full bg-[#00626a]/10 text-[#00626a] font-bold text-xs flex items-center justify-center">
            2
          </span>
          <div>
            <h2 className="font-bold text-base text-[#131b2e]">Who are we protecting?</h2>
            <p className="text-xs text-[#3e494a]">
              Tap cards to activate custom vulnerability thresholds
            </p>
          </div>
        </div>
        <div className="text-xs font-semibold text-[#00626a] bg-[#00626a]/10 px-3 py-1 rounded-full self-start sm:self-auto">
          {profile.members.length} member{profile.members.length !== 1 ? 's' : ''} active
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-4">
        {MEMBER_OPTIONS.map((opt) => {
          const isActive = profile.members.includes(opt.value);
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={isActive}
              onClick={() => onToggleMember(opt.value)}
              className={`relative rounded-xl p-3.5 border-2 text-left transition-all cursor-pointer select-none hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00626a] ${
                isActive
                  ? 'border-[#00626a] bg-teal-50/40'
                  : 'border-[#bdc9ca]/30 bg-[#f2f3ff] hover:border-[#00626a]/50'
              }`}
            >
              <div className="flex items-start justify-between">
                <div
                  className={`w-10 h-10 rounded-xl ${opt.iconBg} ${opt.iconText} flex items-center justify-center`}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined text-[24px]">{opt.icon}</span>
                </div>
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                    isActive ? 'bg-[#00626a] text-white' : 'bg-[#bdc9ca]/40 text-[#3e494a]'
                  }`}
                >
                  {isActive ? 'Added' : 'Tap to add'}
                </span>
              </div>
              <div className="mt-2.5">
                <h3 className="font-bold text-sm text-[#131b2e]">{opt.label}</h3>
                <p className="text-xs text-[#3e494a]">{opt.sub}</p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-4 pt-4 border-t border-[#bdc9ca]/20">
        <p className="text-xs font-bold text-[#131b2e] mb-2">Health sensitivities (optional):</p>
        <div className="flex flex-wrap gap-2">
          {SENSITIVITY_OPTIONS.map((opt) => {
            const isActive = profile.sensitive.includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => onToggleSensitivity(opt.value)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#00626a] text-white border-[#00626a]'
                    : 'bg-[#f2f3ff] text-[#3e494a] border-[#bdc9ca]/40 hover:border-[#00626a]/40 hover:text-[#00626a]'
                }`}
              >
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  {opt.icon}
                </span>
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
