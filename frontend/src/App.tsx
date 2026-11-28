import { useCallback, useEffect, useState } from 'react';
import { AirCard } from './components/AirCard';
import { Chat } from './components/Chat';
import { DashboardHeader } from './components/DashboardHeader';
import { FamilyHubSidebar } from './components/FamilyHubSidebar';
import { Onboarding } from './components/Onboarding';
import { PlanCards } from './components/PlanCards';
import { StateBanner } from './components/StateBanner';
import { usePlan } from './hooks/usePlan';
import type {
  HouseholdProfile,
  LanguageCode,
  LocationInput,
  PlanRequest,
  ViewState,
} from './types';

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
  const [initialRequest] = useState<PlanRequest>(() => loadSavedRequest());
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

  const runPlanFetch = useCallback(
    async (nextLocation: LocationInput, nextProfile: HouseholdProfile) => {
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
      setView(result ? 'dashboard' : 'onboarding');
    },
    [generatePlan],
  );

  const handleOpenSetup = useCallback(() => {
    clearError();
    setView('onboarding');
  }, [clearError]);

  const handleLanguageChange = useCallback(
    (lang: LanguageCode) => {
      void runPlanFetch(location, { ...profile, language: lang });
    },
    [location, profile, runPlanFetch],
  );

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

      <DashboardHeader
        language={profile.language}
        locationLabel={locationLabel}
        onLanguageChange={handleLanguageChange}
        onOpenSetup={handleOpenSetup}
      />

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

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-6">
                  <AirCard air={data.air} />
                  <PlanCards plan={data.plan} generatedBy={data.generated_by} air={data.air} />
                </div>

                <FamilyHubSidebar
                  profile={profile}
                  aqi={data.air.aqi}
                  onEditSetup={handleOpenSetup}
                />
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
            <span className="text-[#bdc9ca]" aria-hidden="true">
              •
            </span>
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
