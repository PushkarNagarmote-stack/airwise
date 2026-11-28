import type { HouseholdMember, HouseholdProfile, Sensitivity } from '../types';

const MEMBER_DISPLAY: Record<
  HouseholdMember,
  { title: string; badge: string; avatar: string; bg: string; border: string; note: string }
> = {
  child: {
    title: 'Children',
    badge: 'High Respiratory Rate',
    avatar: '👶',
    bg: 'bg-amber-100 text-amber-900',
    border: 'border-amber-300',
    note: 'Children breathe more air per body weight. Prioritize indoor play when AQI exceeds 150.',
  },
  adult: {
    title: 'Adults (18–64)',
    badge: 'Standard Threshold',
    avatar: '🧑',
    bg: 'bg-teal-100 text-teal-900',
    border: 'border-teal-300',
    note: 'Limit strenuous outdoor workouts during peak morning and evening traffic windows.',
  },
  elder: {
    title: 'Seniors (60+)',
    badge: 'Cardiovascular Guard',
    avatar: '👵',
    bg: 'bg-rose-100 text-rose-900',
    border: 'border-rose-300',
    note: 'Prefer indoor gentle movement when PM2.5 is elevated; keep prescribed medication handy.',
  },
};

const SENSITIVITY_LABELS: Record<Sensitivity, string> = {
  asthma: 'Asthma Sensitive',
  heart_condition: 'Heart Condition',
  pregnancy: 'Pregnancy',
  none: 'No reported sensitivities',
};

interface FamilyHubSidebarProps {
  profile: HouseholdProfile;
  aqi: number;
  onEditSetup: () => void;
}

/** Right-hand sidebar displaying family vulnerability profiles and home/commute context. */
export function FamilyHubSidebar({ profile, aqi, onEditSetup }: FamilyHubSidebarProps) {
  return (
    <div className="lg:col-span-5 space-y-6">
      <section
        aria-labelledby="family-hub-title"
        className="bg-white border border-[#bdc9ca]/40 rounded-3xl p-6 shadow-xs"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#bdc9ca]/20">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#006d38]/10 text-[#006d38] flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                shield_person
              </span>
            </div>
            <div>
              <h2 className="text-base font-bold text-[#131b2e]" id="family-hub-title">
                Family Vulnerability Hub
              </h2>
              <p className="text-[11px] text-[#3e494a]">
                Personalized risk profiles for your household
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onEditSetup}
            className="text-xs font-semibold text-[#00626a] hover:underline flex items-center gap-0.5 cursor-pointer"
          >
            Edit{' '}
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              chevron_right
            </span>
          </button>
        </div>

        <div className="divide-y divide-[#bdc9ca]/20 mt-2">
          {profile.members.map((member) => {
            const info = MEMBER_DISPLAY[member];
            return (
              <div key={member} className="py-3.5 flex items-start gap-3">
                <div
                  className={`w-11 h-11 rounded-2xl ${info.bg} font-bold flex items-center justify-center text-lg border-2 ${info.border} shrink-0`}
                  aria-hidden="true"
                >
                  {info.avatar}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-sm font-bold text-[#131b2e]">{info.title}</span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${info.bg}`}>
                      {info.badge}
                    </span>
                  </div>
                  <p className="text-xs text-[#3e494a] mt-1 leading-relaxed">{info.note}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 pt-3 border-t border-[#bdc9ca]/20 flex flex-wrap items-center justify-between gap-2 text-xs text-[#3e494a]">
          <div className="flex flex-wrap gap-1.5">
            {profile.sensitive.map((s) => (
              <span
                key={s}
                className="text-[11px] px-2 py-0.5 rounded-md bg-[#f2f3ff] text-[#131b2e] border border-[#bdc9ca]/30 font-medium"
              >
                {SENSITIVITY_LABELS[s]}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={onEditSetup}
            className="font-semibold text-[#00626a] hover:text-[#0e7c86] flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              tune
            </span>
            Update Setup
          </button>
        </div>
      </section>

      <section
        aria-labelledby="home-context-title"
        className="bg-white border border-[#bdc9ca]/40 rounded-3xl p-5 shadow-xs flex flex-col gap-3"
      >
        <div className="flex items-center justify-between">
          <h3
            id="home-context-title"
            className="text-xs font-bold uppercase tracking-wider text-[#131b2e] flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[18px] text-[#00626a]" aria-hidden="true">
              home_health
            </span>
            Home &amp; Commute Context
          </h3>
          <span className="text-[11px] text-[#006d38] font-semibold bg-[#8af6a9]/30 px-2 py-0.5 rounded-full">
            {profile.commute === 'wfh'
              ? 'Work from Home'
              : `${profile.commute.replace('_', '-')} · ${profile.commute_km} km`}
          </span>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-[#f2f3ff] border border-[#bdc9ca]/30 text-[#131b2e]">
            AC: <strong>{profile.home.ac ? 'Yes' : 'No'}</strong>
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[#f2f3ff] border border-[#bdc9ca]/30 text-[#131b2e]">
            HEPA Purifier: <strong>{profile.home.purifier ? 'Yes' : 'No'}</strong>
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[#f2f3ff] border border-[#bdc9ca]/30 text-[#131b2e]">
            Cooking: <strong>{profile.home.cooking.toUpperCase()}</strong>
          </span>
        </div>

        <div className="flex items-center justify-between bg-[#f2f3ff]/70 p-3 rounded-2xl border border-[#bdc9ca]/20 text-xs">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px] text-[#00626a]" aria-hidden="true">
              masks
            </span>
            <div>
              <span className="font-bold text-[#131b2e] block">
                {aqi >= 150 ? 'N95 / KN95 Recommended' : 'Standard Precautions'}
              </span>
              <span className="text-[11px] text-[#3e494a]">
                {aqi >= 150
                  ? 'For anyone outside > 30 mins'
                  : 'Monitor sensitive symptoms outdoors'}
              </span>
            </div>
          </div>
          <span className="px-2 py-1 bg-white text-[#00626a] text-[11px] font-bold rounded-lg border border-[#bdc9ca]/40">
            {aqi >= 150 ? 'KN95 / FFP2' : `AQI ${aqi}`}
          </span>
        </div>
      </section>
    </div>
  );
}
