import { useEffect, useState } from 'react';
import { AirCard } from './components/AirCard';
import { Chat } from './components/Chat';
import { Onboarding } from './components/Onboarding';
import { PlanCards } from './components/PlanCards';
import { StateBanner } from './components/StateBanner';
import { usePlan } from './hooks/usePlan';
import type {
  HouseholdMember,
  HouseholdProfile,
  LanguageCode,
  LocationInput,
  PlanRequest,
  Sensitivity,
  ViewState,
} from './types';

const HEADER_LANGUAGES: Array<{ code: LanguageCode; label: string }> = [
  { code: 'en', label: 'EN' },
  { code: 'hi', label: 'हि' },
  { code: 'mr', label: 'म' },
];

const PROFILE_STORAGE_KEY = 'airwise_profile_v1';

const DEFAULT_LOCATION: LocationInput = {
  city: 'Delhi',
  locality: '',
  lat: null,
  lon: null,
};

const DEFAULT_PROFILE: HouseholdProfile = {
  members: ['adult'],
  sensitive: ['none'],
  commute: 'two_wheeler',
  commute_km: 8,
  home: { ac: false, purifier: false, cooking: 'lpg' },
  language: 'en',
};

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

function loadSavedRequest(): PlanRequest {
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return { location: DEFAULT_LOCATION, profile: DEFAULT_PROFILE };
    const parsed = JSON.parse(raw) as Partial<PlanRequest>;
    return {
      location: { ...DEFAULT_LOCATION, ...(parsed.location ?? {}) },
      profile: {
        ...DEFAULT_PROFILE,
        ...(parsed.profile ?? {}),
        home: { ...DEFAULT_PROFILE.home, ...(parsed.profile?.home ?? {}) },
      },
    };
  } catch {
    return { location: DEFAULT_LOCATION, profile: DEFAULT_PROFILE };
  }
}

export function App() {
  const initialRequest = loadSavedRequest();
  const [location, setLocation] = useState<LocationInput>(initialRequest.location);
  const [profile, setProfile] = useState<HouseholdProfile>(initialRequest.profile);
  const [view, setView] = useState<ViewState>('onboarding');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  const { data, errorBanner, generatePlan, clearError } = usePlan();

  useEffect(() => {
    document.documentElement.lang = profile.language;
  }, [profile.language]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  async function runPlanFetch(nextLocation: LocationInput, nextProfile: HouseholdProfile) {
    setLocation(nextLocation);
    setProfile(nextProfile);
    try {
      window.localStorage.setItem(
        PROFILE_STORAGE_KEY,
        JSON.stringify({ location: nextLocation, profile: nextProfile }),
      );
    } catch {
      // Ignore storage quota errors.
    }

    setView('loading');
    const result = await generatePlan({ location: nextLocation, profile: nextProfile });
    if (result) {
      setView('dashboard');
    } else {
      setView('onboarding');
    }
  }

  const locationLabel = location.locality
    ? `${location.locality}, ${location.city}`
    : location.city || 'Your area';

  if (view === 'onboarding') {
    return (
      <div className="min-h-screen flex flex-col">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        {!isOnline ? (
          <div className="max-w-7xl mx-auto w-full px-6 pt-4">
            <StateBanner tone="error" message="You appear to be offline." />
          </div>
        ) : null}
        {errorBanner ? (
          <div className="max-w-7xl mx-auto w-full px-6 pt-4">
            <StateBanner
              tone={errorBanner.tone}
              message={errorBanner.message}
              actionLabel={errorBanner.code === 'no_station' ? undefined : 'Retry'}
              onAction={
                errorBanner.code === 'no_station'
                  ? undefined
                  : () => void runPlanFetch(location, profile)
              }
            />
          </div>
        ) : null}
        <div id="main-content" tabIndex={-1} className="flex-1 flex flex-col">
          <Onboarding
            initialLocation={location}
            initialProfile={profile}
            onSubmit={(nextLoc, nextProfile) => void runPlanFetch(nextLoc, nextProfile)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#f6f8fc] font-['Inter'] text-[#131b2e] antialiased min-h-screen flex flex-col relative overflow-x-hidden">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Atmospheric Aura Overlay */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="animate-atmosphere absolute -top-40 right-1/4 w-[680px] h-[480px] rounded-full bg-gradient-to-br from-amber-200/25 via-orange-100/20 to-teal-50/10 blur-3xl" />
        <div className="particle-1 absolute top-28 left-[15%] w-72 h-72 rounded-full bg-teal-100/20 blur-2xl" />
        <div className="particle-2 absolute top-64 right-[8%] w-96 h-96 rounded-full bg-amber-100/30 blur-3xl" />
        <div className="particle-3 absolute top-[550px] left-[30%] w-80 h-80 rounded-full bg-emerald-50/25 blur-3xl" />
      </div>

      {/* Persistent Header */}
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

          <nav className="hidden md:flex items-center gap-1.5 bg-[#f2f3ff]/70 p-1 rounded-full border border-[#bdc9ca]/30">
            <span className="font-semibold text-sm bg-white text-[#00626a] shadow-xs px-4 py-1.5 rounded-full flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px] text-[#00626a]" aria-hidden="true">
                wb_twilight
              </span>
              <span>Today&apos;s Air</span>
            </span>
            <button
              type="button"
              onClick={() => {
                clearError();
                setView('onboarding');
              }}
              className="font-medium text-sm text-[#3e494a] hover:text-[#131b2e] px-4 py-1.5 rounded-full hover:bg-[#e2e7ff]/60 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                group
              </span>
              <span>Family Setup</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#006d38]" />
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
                    if (profile.language !== lang.code) {
                      void runPlanFetch(location, { ...profile, language: lang.code });
                    }
                  }}
                  aria-pressed={profile.language === lang.code}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                    profile.language === lang.code
                      ? 'bg-[#00626a] text-white shadow-2xs'
                      : 'text-[#3e494a] hover:text-[#131b2e]'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
            <div className="hidden sm:flex items-center gap-1.5 bg-white border border-[#bdc9ca]/50 text-[#3e494a] px-3 py-1.5 rounded-full shadow-2xs">
              <span className="relative flex h-2 w-2">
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
              onClick={() => {
                clearError();
                setView('onboarding');
              }}
              className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#00626a] to-[#0e7c86] text-white flex items-center justify-center ring-2 ring-[#00626a]/20 shadow-xs hover:opacity-95 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                family_restroom
              </span>
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" className="w-full flex-1 relative z-10 py-6 sm:py-8" tabIndex={-1}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {!isOnline ? <StateBanner tone="error" message="You appear to be offline." /> : null}

          {errorBanner ? (
            <StateBanner
              tone={errorBanner.tone}
              message={errorBanner.message}
              actionLabel={errorBanner.code === 'no_station' ? undefined : 'Retry'}
              onAction={
                errorBanner.code === 'no_station'
                  ? undefined
                  : () => void runPlanFetch(location, profile)
              }
            />
          ) : null}

          {view === 'loading' ? (
            <section
              className="bg-white border border-[#bdc9ca]/40 rounded-3xl p-6 sm:p-8 shadow-xs space-y-4"
              aria-busy="true"
              aria-live="polite"
            >
              <h1 className="text-xl sm:text-2xl font-bold text-[#131b2e]">
                Checking live air quality near {locationLabel}...
              </h1>
              <p className="text-sm text-[#3e494a]">
                Fetching live station readings and personalizing your family&apos;s plan.
              </p>
              <div className="h-44 rounded-2xl bg-[#eaedff] animate-pulse" />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="h-44 rounded-2xl bg-[#eaedff] animate-pulse" />
                <div className="h-44 rounded-2xl bg-[#eaedff] animate-pulse" />
                <div className="h-44 rounded-2xl bg-[#eaedff] animate-pulse" />
              </div>
            </section>
          ) : null}

          {view === 'dashboard' && data ? (
            <>
              {/* Atmospheric Status Banner */}
              <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-teal-500/5 border border-amber-300/40 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 backdrop-blur-xs">
                <div className="flex items-start sm:items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-[#ab5c00] flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                      thermostat_auto
                    </span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h1 className="font-bold text-[#131b2e] text-base sm:text-lg">
                        Your AirWise Daily Guide · {data.air.category} (AQI {data.air.aqi})
                      </h1>
                      {data.air.pollutants.pm25 !== null ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-[#ab5c00] text-white">
                          PM2.5: {Math.round(data.air.pollutants.pm25)} µg/m³
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs sm:text-sm text-[#3e494a] mt-0.5">{data.plan.summary}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 self-stretch sm:self-auto shrink-0">
                  <span className="text-[11px] text-[#3e494a]/90 bg-white/80 px-2.5 py-1 rounded-lg border border-[#bdc9ca]/40 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px] text-[#00626a]" aria-hidden="true">
                      sensors
                    </span>
                    {data.air.station}
                    {data.air.distance_km > 0 ? ` · ${data.air.distance_km.toFixed(1)} km` : ''} (
                    {data.air.source})
                  </span>
                </div>
              </div>

              {/* Asymmetrical 2-Column Layout */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-6">
                  <AirCard air={data.air} />
                  <PlanCards plan={data.plan} generatedBy={data.generated_by} air={data.air} />
                </div>

                {/* Right Column: Family Vulnerability Hub + Protective Gear */}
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
                        onClick={() => {
                          clearError();
                          setView('onboarding');
                        }}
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
                                <span className="text-sm font-bold text-[#131b2e]">
                                  {info.title}
                                </span>
                                <span
                                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${info.bg}`}
                                >
                                  {info.badge}
                                </span>
                              </div>
                              <p className="text-xs text-[#3e494a] mt-1 leading-relaxed">
                                {info.note}
                              </p>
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
                        onClick={() => {
                          clearError();
                          setView('onboarding');
                        }}
                        className="font-semibold text-[#00626a] hover:text-[#0e7c86] flex items-center gap-1 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          tune
                        </span>
                        Update Setup
                      </button>
                    </div>
                  </section>

                  {/* Protective Gear / Home Setup Card */}
                  <div className="bg-white border border-[#bdc9ca]/40 rounded-3xl p-5 shadow-xs flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#131b2e] flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[18px] text-[#00626a]" aria-hidden="true">
                          home_health
                        </span>
                        Home &amp; Commute Context
                      </span>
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
                            {data.air.aqi >= 150 ? 'N95 / KN95 Recommended' : 'Standard Precautions'}
                          </span>
                          <span className="text-[11px] text-[#3e494a]">
                            {data.air.aqi >= 150
                              ? 'For anyone outside > 30 mins'
                              : 'Monitor sensitive symptoms outdoors'}
                          </span>
                        </div>
                      </div>
                      <span className="px-2 py-1 bg-white text-[#00626a] text-[11px] font-bold rounded-lg border border-[#bdc9ca]/40">
                        {data.air.aqi >= 150 ? 'KN95 / FFP2' : 'AQI ' + data.air.aqi}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <Chat air={data.air} profile={profile} locationLabel={locationLabel} />
            </>
          ) : null}
        </div>
      </main>

      <footer className="w-full bg-white border-t border-[#bdc9ca]/30 py-6 mt-12 relative z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#3e494a]">
          <div className="flex items-center gap-3">
            <span className="font-bold text-[#131b2e]">AirWise</span>
            <span className="text-[#bdc9ca]">•</span>
            <span>
              AirWise provides general environmental guidance and is not medical advice.
            </span>
          </div>
          <div className="flex items-center gap-3 text-[11px]">
            <span>Live readings from public air quality APIs; impact figures are estimates.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
