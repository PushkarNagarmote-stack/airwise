import { useEffect, useRef, useState } from 'react';
import type {
  HouseholdMember,
  HouseholdProfile,
  LocationInput,
  Sensitivity,
} from '../types';
import { OnboardingLifestyleStep, ROUTINE_BLOCKS } from './onboarding/OnboardingLifestyleStep';
import { OnboardingLocationStep } from './onboarding/OnboardingLocationStep';
import { OnboardingMembersStep } from './onboarding/OnboardingMembersStep';
import { OnboardingPreviewAside } from './onboarding/OnboardingPreviewAside';

interface OnboardingProps {
  initialLocation: LocationInput;
  initialProfile: HouseholdProfile;
  onSubmit: (location: LocationInput, profile: HouseholdProfile) => void;
}

const STEP_TITLES = ['Location', 'Members', 'Lifestyle'] as const;

/** Three-step guided family onboarding wizard for location, members, and lifestyle. */
export function Onboarding({ initialLocation, initialProfile, onSubmit }: OnboardingProps) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [location, setLocation] = useState<LocationInput>(initialLocation);
  const [profile, setProfile] = useState<HouseholdProfile>(initialProfile);
  const [geoStatus, setGeoStatus] = useState('');
  const [locating, setLocating] = useState(false);
  const [stepError, setStepError] = useState('');
  const [routineOn, setRoutineOn] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(ROUTINE_BLOCKS.map((b) => [b.id, b.defaultOn])),
  );
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  function validateStep(): string {
    if (step === 0 && !location.city.trim() && location.lat === null) {
      return 'Please enter a city or use your current location.';
    }
    if (step === 1 && profile.members.length === 0) {
      return 'Please select at least one household member.';
    }
    if (
      step === 2 &&
      profile.commute !== 'wfh' &&
      (Number.isNaN(profile.commute_km) || profile.commute_km < 0 || profile.commute_km > 200)
    ) {
      return 'Commute distance must be between 0 and 200 km.';
    }
    return '';
  }

  function handleNext() {
    const err = validateStep();
    if (err) {
      setStepError(err);
      return;
    }
    setStepError('');
    if (step < 2) setStep((p) => (p + 1) as 0 | 1 | 2);
  }

  function handleBack() {
    setStepError('');
    if (step > 0) setStep((p) => (p - 1) as 0 | 1 | 2);
  }

  function handleFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step < 2) {
      handleNext();
      return;
    }
    const err = validateStep();
    if (err) {
      setStepError(err);
      return;
    }
    setStepError('');
    onSubmit(location, {
      ...profile,
      commute_km: profile.commute === 'wfh' ? 0 : profile.commute_km,
    });
  }

  function handleUseLocation() {
    if (!navigator.geolocation) {
      setGeoStatus('Browser location unavailable. Please enter your city.');
      return;
    }
    setLocating(true);
    setGeoStatus('Requesting location…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation((p) => ({
          ...p,
          lat: +pos.coords.latitude.toFixed(4),
          lon: +pos.coords.longitude.toFixed(4),
        }));
        setGeoStatus(
          `Using coordinates (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}).`,
        );
        setStepError('');
        setLocating(false);
      },
      () => {
        setGeoStatus('Could not access location. Please enter your city instead.');
        setLocating(false);
      },
      { timeout: 8000 },
    );
  }

  function toggleMember(member: HouseholdMember) {
    setStepError('');
    setProfile((p) => ({
      ...p,
      members: p.members.includes(member)
        ? p.members.filter((m) => m !== member)
        : [...p.members, member],
    }));
  }

  function toggleSensitivity(opt: Sensitivity) {
    setProfile((p) => {
      if (opt === 'none') {
        return { ...p, sensitive: p.sensitive.includes('none') ? [] : ['none'] };
      }
      const without = p.sensitive.filter((s) => s !== 'none');
      return {
        ...p,
        sensitive: without.includes(opt) ? without.filter((s) => s !== opt) : [...without, opt],
      };
    });
  }

  return (
    <div className="bg-[#faf8ff] font-['Inter'] text-[#131b2e] antialiased min-h-screen flex flex-col">
      <header className="sticky top-0 w-full z-50 bg-white/80 backdrop-blur-md border-b border-[#bdc9ca]/40">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#00626a] to-[#2dd4bf] flex items-center justify-center shadow-sm text-white"
              aria-hidden="true"
            >
              <span className="material-symbols-outlined text-[22px]">air</span>
            </div>
            <span className="font-bold text-lg text-[#131b2e] tracking-tight">AirWise</span>
            <span className="hidden sm:inline-block px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase bg-[#8af6a9]/50 text-[#00723b] rounded-full border border-[#8af6a9]">
              Family Hub
            </span>
          </div>
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1 bg-[#f2f3ff]/70 p-1 rounded-full border border-[#bdc9ca]/30"
          >
            <span className="font-medium text-sm text-[#3e494a] px-4 py-1.5 rounded-full cursor-default">
              Today&apos;s Air
            </span>
            <span
              aria-current="page"
              className="bg-[#0e7c86] text-white font-semibold text-sm shadow-sm px-4 py-1.5 rounded-full flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                health_and_safety
              </span>
              <span>Family Setup</span>
            </span>
          </nav>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-[#f2f3ff] text-[#131b2e] px-3 py-1.5 rounded-full border border-[#bdc9ca]/40 shadow-sm">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
              </span>
              <span className="font-medium text-xs text-[#131b2e]">
                {location.city || 'Your city'}
                {location.locality ? `, ${location.locality}` : ''}
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 bg-gradient-to-b from-[#faf8ff] via-[#f4f7fc] to-[#f2f3ff]/50 py-6">
        <div className="max-w-7xl mx-auto px-6">
          <div className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#bdc9ca]/30">
            <div>
              <div className="flex items-center gap-2 text-[#00626a] font-semibold text-xs tracking-wider uppercase mb-1">
                <span className="material-symbols-outlined text-[16px] text-[#2dd4bf]" aria-hidden="true">
                  spa
                </span>
                Personalized Air Guard
              </div>
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="text-2xl sm:text-3xl font-extrabold text-[#131b2e] tracking-tight outline-none"
              >
                Family Safety &amp; Routine Setup
              </h1>
              <p className="text-[#3e494a] text-sm mt-1 max-w-xl">
                Fine-tune sensitivity zones and daily outdoor windows. We generate your
                personalized air protection plan.
              </p>
            </div>

            <nav
              aria-label="Setup steps"
              className="bg-white/90 backdrop-blur-md p-1.5 rounded-2xl border border-[#bdc9ca]/40 shadow-sm flex items-center gap-2 self-start"
            >
              {STEP_TITLES.map((title, idx) => (
                <div key={title} className="flex items-center gap-2">
                  {idx > 0 ? <div className="w-3 h-0.5 bg-[#bdc9ca]/40" aria-hidden="true" /> : null}
                  <div
                    aria-current={idx === step ? 'step' : undefined}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                      idx < step
                        ? 'bg-[#8af6a9]/40 text-[#00723b]'
                        : idx === step
                          ? 'bg-[#0e7c86] text-white shadow-sm'
                          : 'text-[#3e494a]'
                    }`}
                  >
                    {idx < step ? (
                      <span
                        className="material-symbols-outlined text-[16px] text-[#006d38]"
                        aria-hidden="true"
                      >
                        check_circle
                      </span>
                    ) : (
                      <span
                        className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                          idx === step ? 'bg-white text-[#0e7c86]' : 'bg-[#bdc9ca]/60 text-white'
                        }`}
                      >
                        {idx + 1}
                      </span>
                    )}
                    <span>{`${idx + 1}. ${title}`}</span>
                  </div>
                </div>
              ))}
            </nav>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <OnboardingPreviewAside location={location} />

            <div className="lg:col-span-8 flex flex-col gap-6">
              <form id="family-setup-form" onSubmit={handleFormSubmit} noValidate className="space-y-6">
                {step === 0 ? (
                  <OnboardingLocationStep
                    location={location}
                    locating={locating}
                    geoStatus={geoStatus}
                    hasError={Boolean(stepError)}
                    onUseLocation={handleUseLocation}
                    onLocationChange={setLocation}
                    onClearError={() => setStepError('')}
                  />
                ) : null}

                {step === 1 ? (
                  <OnboardingMembersStep
                    profile={profile}
                    onToggleMember={toggleMember}
                    onToggleSensitivity={toggleSensitivity}
                  />
                ) : null}

                {step === 2 ? (
                  <OnboardingLifestyleStep
                    profile={profile}
                    routineOn={routineOn}
                    onProfileChange={setProfile}
                    onToggleRoutine={(id, next) =>
                      setRoutineOn((p) => ({ ...p, [id]: next }))
                    }
                    onClearError={() => setStepError('')}
                  />
                ) : null}

                {stepError ? (
                  <p
                    role="alert"
                    className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5 flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                      error
                    </span>
                    {stepError}
                  </p>
                ) : null}

                <div className="pt-2 flex flex-col items-stretch gap-3">
                  {step < 2 ? (
                    <div className="flex gap-3">
                      {step > 0 ? (
                        <button
                          type="button"
                          onClick={handleBack}
                          className="flex-1 py-3.5 px-6 rounded-2xl border border-[#bdc9ca]/50 text-[#131b2e] font-semibold text-sm hover:bg-[#f2f3ff] transition-all cursor-pointer"
                        >
                          ← Back
                        </button>
                      ) : null}
                      <button
                        type="submit"
                        className="flex-1 relative group overflow-hidden inline-flex items-center justify-center gap-2 bg-gradient-to-r from-[#00626a] via-[#0e7c86] to-[#006d38] text-white font-bold text-base py-3.5 px-8 rounded-2xl shadow-lg hover:shadow-xl transition-all active:scale-[0.99] cursor-pointer"
                      >
                        <span className="absolute top-0 -left-[100%] w-1/2 h-full bg-gradient-to-r from-transparent via-white/25 to-transparent skew-x-12 group-hover:left-[200%] transition-all duration-1000" />
                        Continue →
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={handleBack}
                          className="py-3.5 px-6 rounded-2xl border border-[#bdc9ca]/50 text-[#131b2e] font-semibold text-sm hover:bg-[#f2f3ff] transition-all shrink-0 cursor-pointer"
                        >
                          ← Back
                        </button>
                        <button
                          type="submit"
                          className="flex-1 relative group overflow-hidden inline-flex items-center justify-center gap-3 bg-gradient-to-r from-[#00626a] via-[#0e7c86] to-[#006d38] text-white font-bold text-base py-4 px-8 rounded-2xl shadow-lg hover:shadow-xl transition-all active:scale-[0.99] cursor-pointer"
                        >
                          <span className="absolute top-0 -left-[100%] w-1/2 h-full bg-gradient-to-r from-transparent via-white/25 to-transparent skew-x-12 group-hover:left-[200%] transition-all duration-1000" />
                          <span className="material-symbols-outlined text-[22px] text-[#2dd4bf]" aria-hidden="true">
                            auto_awesome
                          </span>
                          Activate Family Air Protection Plan
                          <span
                            className="material-symbols-outlined text-[20px] group-hover:translate-x-1 transition-transform"
                            aria-hidden="true"
                          >
                            arrow_forward
                          </span>
                        </button>
                      </div>
                      <p className="flex items-center justify-center gap-2 text-xs text-[#3e494a] font-medium">
                        <span className="material-symbols-outlined text-[16px] text-[#006d38]" aria-hidden="true">
                          verified_user
                        </span>
                        No data stored · Plan generated locally · AI-powered guidance
                      </p>
                    </>
                  )}
                </div>
              </form>
            </div>
          </div>
        </div>
      </main>

      <footer className="w-full bg-[#f2f3ff] border-t border-[#bdc9ca]/30 py-6 mt-auto">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[#3e494a] text-xs">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-[#00626a]" aria-hidden="true">
              eco
            </span>
            <span>© 2026 AirWise. Calm, clear air quality guidance for families.</span>
          </div>
          <span>Air Quality Index Standard: US-EPA &amp; CPCB</span>
        </div>
      </footer>
    </div>
  );
}
