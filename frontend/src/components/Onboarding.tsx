import { useEffect, useRef, useState } from 'react';
import type {
  CommuteMode,
  CookingFuel,
  HouseholdMember,
  HouseholdProfile,
  LanguageCode,
  LocationInput,
  Sensitivity,
} from '../types';

interface OnboardingProps {
  initialLocation: LocationInput;
  initialProfile: HouseholdProfile;
  onSubmit: (location: LocationInput, profile: HouseholdProfile) => void;
}

const CITY_SUGGESTIONS = [
  'Delhi', 'Mumbai', 'Pune', 'Bengaluru', 'Hyderabad',
  'Chennai', 'Kolkata', 'Ahmedabad', 'Jaipur', 'Lucknow', 'Noida', 'Gurugram',
];

const NEIGHBORHOODS: Array<{ label: string; city: string; locality: string }> = [
  { label: 'Indiranagar', city: 'Bengaluru', locality: 'Indiranagar' },
  { label: 'Koramangala', city: 'Bengaluru', locality: 'Koramangala' },
  { label: 'Connaught Place', city: 'Delhi', locality: 'Connaught Place' },
  { label: 'Bandra', city: 'Mumbai', locality: 'Bandra' },
  { label: 'Hinjewadi', city: 'Pune', locality: 'Hinjewadi' },
];

const MEMBER_OPTIONS: Array<{
  value: HouseholdMember;
  label: string;
  sub: string;
  icon: string;
  iconBg: string;
  iconText: string;
}> = [
  { value: 'adult', label: 'Adults (18–64)', sub: 'Standard threshold', icon: 'person', iconBg: 'bg-teal-100', iconText: 'text-teal-800' },
  { value: 'child', label: 'Children / Toddlers', sub: 'Breathes 2× air per kg', icon: 'child_care', iconBg: 'bg-amber-100', iconText: 'text-amber-800' },
  { value: 'elder', label: 'Seniors (65+)', sub: 'Cardiovascular guard', icon: 'elderly', iconBg: 'bg-rose-100', iconText: 'text-rose-700' },
];

const SENSITIVITY_OPTIONS: Array<{ value: Sensitivity; label: string; icon: string }> = [
  { value: 'asthma', label: 'Asthma / Sensitive', icon: 'pulmonology' },
  { value: 'heart_condition', label: 'Heart Condition', icon: 'cardiology' },
  { value: 'pregnancy', label: 'Pregnancy', icon: 'pregnant_woman' },
  { value: 'none', label: 'None', icon: 'check_circle' },
];

const COMMUTE_OPTIONS: Array<{ value: CommuteMode; label: string; icon: string }> = [
  { value: 'walk', label: 'Walk', icon: 'directions_walk' },
  { value: 'cycle', label: 'Cycle', icon: 'pedal_bike' },
  { value: 'two_wheeler', label: 'Two-wheeler', icon: 'two_wheeler' },
  { value: 'car', label: 'Car', icon: 'directions_car' },
  { value: 'bus', label: 'Bus', icon: 'directions_bus' },
  { value: 'metro', label: 'Metro', icon: 'train' },
  { value: 'wfh', label: 'Work from Home', icon: 'home_work' },
];

const ROUTINE_BLOCKS: Array<{ id: string; label: string; time: string; icon: string; iconBg: string; iconText: string; warning: string; warningBg: string; warningText: string; warningBorder: string; tip: string; defaultOn: boolean }> = [
  { id: 'run', label: 'Morning Run / Walk', time: '6:00 AM – 7:30 AM', icon: 'directions_run', iconBg: 'bg-teal-100', iconText: 'text-teal-800', warning: 'Peak Fog & PM2.5', warningBg: 'bg-amber-50', warningText: 'text-amber-700', warningBorder: 'border-amber-200', tip: 'Indoor workout advised', defaultOn: true },
  { id: 'school', label: 'School Drop-off / Bus', time: '7:45 AM – 8:30 AM', icon: 'backpack', iconBg: 'bg-amber-100', iconText: 'text-amber-900', warning: 'High Exhaust', warningBg: 'bg-orange-50', warningText: 'text-orange-700', warningBorder: 'border-orange-200', tip: 'Wear N95 on bike/bus', defaultOn: true },
  { id: 'evening', label: 'Evening Play / Park', time: '5:30 PM – 7:00 PM', icon: 'park', iconBg: 'bg-slate-100', iconText: 'text-slate-600', warning: 'AQI Moderating', warningBg: 'bg-emerald-50', warningText: 'text-emerald-700', warningBorder: 'border-emerald-200', tip: 'Safe in green parks', defaultOn: false },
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
    if (!hasMountedRef.current) { hasMountedRef.current = true; return; }
    headingRef.current?.focus();
  }, [step]);

  function validateStep(): string {
    if (step === 0) {
      if (!location.city.trim() && location.lat === null) return 'Please enter a city or use your current location.';
    }
    if (step === 1 && profile.members.length === 0) return 'Please select at least one household member.';
    if (step === 2 && profile.commute !== 'wfh') {
      if (Number.isNaN(profile.commute_km) || profile.commute_km < 0 || profile.commute_km > 200)
        return 'Commute distance must be between 0 and 200 km.';
    }
    return '';
  }

  function handleNext() {
    const err = validateStep();
    if (err) { setStepError(err); return; }
    setStepError('');
    if (step < 2) setStep((p) => (p + 1) as 0 | 1 | 2);
  }

  function handleBack() {
    setStepError('');
    if (step > 0) setStep((p) => (p - 1) as 0 | 1 | 2);
  }

  function handleFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step < 2) { handleNext(); return; }
    const err = validateStep();
    if (err) { setStepError(err); return; }
    setStepError('');
    onSubmit(location, { ...profile, commute_km: profile.commute === 'wfh' ? 0 : profile.commute_km });
  }

  function handleUseLocation() {
    if (!navigator.geolocation) { setGeoStatus('Browser location unavailable. Please enter your city.'); return; }
    setLocating(true); setGeoStatus('Requesting location…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation((p) => ({ ...p, lat: +pos.coords.latitude.toFixed(4), lon: +pos.coords.longitude.toFixed(4) }));
        setGeoStatus(`Using coordinates (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}).`);
        setStepError(''); setLocating(false);
      },
      () => { setGeoStatus('Could not access location. Please enter your city instead.'); setLocating(false); },
      { timeout: 8000 },
    );
  }

  function toggleMember(member: HouseholdMember) {
    setStepError('');
    setProfile((p) => ({
      ...p,
      members: p.members.includes(member) ? p.members.filter((m) => m !== member) : [...p.members, member],
    }));
  }

  function toggleSensitivity(opt: Sensitivity) {
    setProfile((p) => {
      if (opt === 'none') return { ...p, sensitive: p.sensitive.includes('none') ? [] : ['none'] };
      const without = p.sensitive.filter((s) => s !== 'none');
      return { ...p, sensitive: without.includes(opt) ? without.filter((s) => s !== opt) : [...without, opt] };
    });
  }

  function pickNeighborhood(hood: (typeof NEIGHBORHOODS)[0]) {
    setLocation((p) => ({ ...p, city: hood.city, locality: hood.locality, lat: null, lon: null }));
    setStepError('');
  }

  const stepTitles = ['Location', 'Members', 'Lifestyle'];

  return (
    <div className="bg-[#faf8ff] font-['Inter'] text-[#131b2e] antialiased min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 w-full z-50 bg-white/80 backdrop-blur-md border-b border-[#bdc9ca]/40">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#00626a] to-[#2dd4bf] flex items-center justify-center shadow-sm text-white">
              <span className="material-symbols-outlined text-[22px]">air</span>
            </div>
            <span className="font-bold text-lg text-[#131b2e] tracking-tight">AirWise</span>
            <span className="hidden sm:inline-block px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase bg-[#8af6a9]/50 text-[#00723b] rounded-full border border-[#8af6a9]">
              Family Hub
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-1 bg-[#f2f3ff]/70 p-1 rounded-full border border-[#bdc9ca]/30">
            <span className="font-medium text-sm text-[#3e494a] hover:text-[#131b2e] px-4 py-1.5 rounded-full cursor-default">
              Today's Air
            </span>
            <span className="bg-[#0e7c86] text-white font-semibold text-sm shadow-sm px-4 py-1.5 rounded-full flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px]">health_and_safety</span>
              <span>Family Setup</span>
            </span>
          </nav>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-[#f2f3ff] text-[#131b2e] px-3 py-1.5 rounded-full border border-[#bdc9ca]/40 shadow-sm">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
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
          {/* Title + stepper */}
          <div className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#bdc9ca]/30">
            <div>
              <div className="flex items-center gap-2 text-[#00626a] font-semibold text-xs tracking-wider uppercase mb-1">
                <span className="material-symbols-outlined text-[16px] text-[#2dd4bf]">spa</span>
                Personalized Air Guard
              </div>
              <h1 ref={headingRef} tabIndex={-1} className="text-2xl sm:text-3xl font-extrabold text-[#131b2e] tracking-tight outline-none">
                Family Safety &amp; Routine Setup
              </h1>
              <p className="text-[#3e494a] text-sm mt-1 max-w-xl">
                Fine-tune sensitivity zones and daily outdoor windows. We generate your personalized air protection plan.
              </p>
            </div>
            {/* Stepper */}
            <nav aria-label="Setup steps" className="bg-white/90 backdrop-blur-md p-1.5 rounded-2xl border border-[#bdc9ca]/40 shadow-sm flex items-center gap-2 self-start">
              {stepTitles.map((title, idx) => (
                <div key={title} className="flex items-center gap-2">
                  {idx > 0 && <div className="w-3 h-0.5 bg-[#bdc9ca]/40" />}
                  <div
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                      idx < step
                        ? 'bg-[#8af6a9]/40 text-[#00723b]'
                        : idx === step
                          ? 'bg-[#0e7c86] text-white shadow-sm'
                          : 'text-[#3e494a]'
                    }`}
                  >
                    {idx < step ? (
                      <span className="material-symbols-outlined text-[16px] text-[#006d38]">check_circle</span>
                    ) : (
                      <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${idx === step ? 'bg-white text-[#0e7c86]' : 'bg-[#bdc9ca]/60 text-white'}`}>{idx + 1}</span>
                    )}
                    <span>{`${idx + 1}. ${title}`}</span>
                  </div>
                </div>
              ))}
            </nav>
          </div>

          {/* Two-pane layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT: Ambient snapshot card */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 flex flex-col gap-4">
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0c4046] via-[#0e7c86] to-[#043339] text-white p-6 shadow-lg border border-teal-500/20">
                <div className="absolute -top-12 -right-12 w-48 h-48 bg-[#2dd4bf]/20 rounded-full blur-3xl pointer-events-none"></div>
                <div className="absolute -bottom-8 -left-8 w-40 h-40 bg-amber-400/15 rounded-full blur-2xl pointer-events-none"></div>
                <div className="relative z-10 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-xs font-medium text-teal-100 border border-white/10">
                      <span className="material-symbols-outlined text-[14px] text-[#2dd4bf]">radar</span>
                      Live Ambient Sensor
                    </span>
                    <span className="text-xs text-teal-200/90 font-mono">Updated 4m ago</span>
                  </div>
                  <div>
                    <p className="text-xs uppercase font-semibold tracking-wider text-teal-200">Your neighborhood snapshot</p>
                    <h2 className="text-xl font-bold text-white tracking-tight mt-0.5">
                      {location.city || 'Your City'}
                      {location.locality ? `, ${location.locality}` : ''}
                    </h2>
                  </div>
                  <div className="bg-black/25 backdrop-blur-md rounded-xl p-3.5 border border-white/10 flex items-center justify-between">
                    <div className="flex items-baseline gap-2">
                      <span className="text-4xl font-extrabold tracking-tight text-amber-300 font-mono">—</span>
                      <div className="flex flex-col">
                        <span className="text-xs font-bold uppercase tracking-wider text-amber-200">Live AQI</span>
                        <span className="text-[11px] text-teal-200/80">Fetched after setup</span>
                      </div>
                    </div>
                    <div className="h-10 w-10 rounded-full bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
                      <span className="material-symbols-outlined text-[22px]">masks</span>
                    </div>
                  </div>
                  <div className="bg-white/10 rounded-xl p-3 text-xs text-teal-50 border border-white/10">
                    <div className="flex items-center gap-1.5 font-semibold text-white mb-1">
                      <span className="material-symbols-outlined text-[#2dd4bf] text-[18px]">verified_user</span>
                      Why tailoring matters:
                    </div>
                    <p className="text-teal-100/90">
                      Children and asthma sufferers face high airway constriction after 30+ mins outdoors even at AQI 100.
                    </p>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl p-4 border border-[#bdc9ca]/40 shadow-sm flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-teal-50 flex items-center justify-center shrink-0 border border-teal-100">
                  <span className="material-symbols-outlined text-[20px] text-[#00626a]">tips_and_updates</span>
                </div>
                <div className="text-xs">
                  <h3 className="font-bold text-[#131b2e]">Auto-Syncing Weather &amp; Wind</h3>
                  <p className="text-[#3e494a] mt-0.5">AirWise triangulates nearby CPCB monitoring stations for pinpoint accuracy in your locality.</p>
                </div>
              </div>
            </aside>

            {/* RIGHT: Form */}
            <div className="lg:col-span-8 flex flex-col gap-6">
              <form id="family-setup-form" onSubmit={handleFormSubmit} noValidate className="space-y-6">

                {/* STEP 0: Location */}
                {step === 0 && (
                  <section className="bg-white rounded-2xl p-6 shadow-sm border border-[#bdc9ca]/40 hover:border-[#00626a]/40 transition-colors">
                    <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#bdc9ca]/20">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-full bg-[#00626a]/10 text-[#00626a] font-bold text-xs flex items-center justify-center">1</span>
                        <div>
                          <h3 className="font-bold text-base text-[#131b2e]">Primary Household Location</h3>
                          <p className="text-xs text-[#3e494a]">Calibrate neighborhood-level air dispersion models</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-[#006d38] border border-emerald-200 text-xs font-semibold">
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600"></span>
                        </span>
                        GPS Precision
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 mb-4">
                      <button
                        type="button"
                        onClick={handleUseLocation}
                        disabled={locating}
                        className="inline-flex items-center justify-center gap-2 bg-[#0e7c86] text-white hover:bg-[#00626a] font-semibold text-sm px-4 py-3 rounded-xl transition-all shadow-sm shrink-0 active:scale-95 disabled:opacity-60"
                      >
                        <span className="material-symbols-outlined text-[18px]">my_location</span>
                        <span>{locating ? 'Detecting…' : 'Use Current GPS'}</span>
                      </button>
                      <div className="relative flex-1">
                        <label htmlFor="city-input" className="sr-only">
                          City or neighborhood
                        </label>
                        <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[#3e494a] text-[20px] pointer-events-none" aria-hidden="true">search</span>
                        <input
                          id="city-input"
                          list="indian-cities"
                          type="text"
                          value={location.city}
                          aria-invalid={Boolean(stepError)}
                          onChange={(e) => { setStepError(''); setLocation((p) => ({ ...p, city: e.target.value, lat: null, lon: null })); }}
                          placeholder="Search city or neighborhood…"
                          className="w-full bg-[#f2f3ff] text-[#131b2e] font-medium text-sm pl-11 pr-4 py-3 rounded-xl border border-[#bdc9ca]/30 focus:border-[#00626a] focus:ring-2 focus:ring-[#00626a]/20 transition-all outline-none"
                        />
                        <datalist id="indian-cities">
                          {CITY_SUGGESTIONS.map((c) => <option key={c} value={c} />)}
                        </datalist>
                      </div>
                    </div>
                    {geoStatus && <p role="status" className="text-xs text-[#3e494a] mb-3">{geoStatus}</p>}
                    {/* Locality */}
                    <div className="mb-4">
                      <label htmlFor="locality-input" className="sr-only">
                        Locality or neighbourhood (optional)
                      </label>
                      <input
                        id="locality-input"
                        type="text"
                        value={location.locality}
                        onChange={(e) => setLocation((p) => ({ ...p, locality: e.target.value }))}
                        placeholder="Locality / neighbourhood (optional)"
                        className="w-full bg-[#f2f3ff] text-[#131b2e] text-sm px-4 py-2.5 rounded-xl border border-[#bdc9ca]/30 focus:border-[#00626a] focus:ring-2 focus:ring-[#00626a]/20 transition-all outline-none"
                      />
                    </div>
                    {/* Map placeholder */}
                    <div className="relative h-32 rounded-xl overflow-hidden bg-[#eaf4f4] border border-teal-100 flex items-center justify-center mb-3">
                      <div className="absolute inset-0 opacity-40 bg-[radial-gradient(#0e7c86_1px,transparent_1px)] [background-size:16px_16px]"></div>
                      <div className="absolute w-28 h-28 rounded-full bg-[#2dd4bf]/20 animate-pulse-slow border border-[#2dd4bf]/40"></div>
                      <div className="absolute w-44 h-44 rounded-full bg-[#00626a]/10 border border-[#00626a]/20"></div>
                      <div className="relative z-10 flex flex-col items-center animate-float">
                        <div className="bg-[#00626a] text-white p-2 rounded-full shadow-md ring-4 ring-white">
                          <span className="material-symbols-outlined text-[20px]">location_on</span>
                        </div>
                        <div className="mt-1 px-2.5 py-0.5 bg-white/90 rounded-full border border-[#00626a]/20 shadow-sm text-[11px] font-bold text-[#00626a]">
                          1.5 km Monitoring Radius
                        </div>
                      </div>
                    </div>
                    {/* Quick picks */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-[#3e494a] font-medium mr-1">Quick select:</span>
                      {NEIGHBORHOODS.map((n) => (
                        <button
                          key={n.label}
                          type="button"
                          onClick={() => pickNeighborhood(n)}
                          className={`px-2.5 py-1 text-xs rounded-lg border transition-colors font-medium ${
                            location.locality === n.locality
                              ? 'bg-teal-50 text-[#00626a] border-[#00626a]/40'
                              : 'bg-[#f2f3ff] hover:bg-teal-50 hover:text-[#00626a] border-[#bdc9ca]/30 text-[#3e494a]'
                          }`}
                        >
                          {n.label}
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {/* STEP 1: Members */}
                {step === 1 && (
                  <section className="bg-white rounded-2xl p-6 shadow-sm border border-[#bdc9ca]/40">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 mb-4 border-b border-[#bdc9ca]/20 gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-full bg-[#00626a]/10 text-[#00626a] font-bold text-xs flex items-center justify-center">2</span>
                        <div>
                          <h3 className="font-bold text-base text-[#131b2e]">Who are we protecting?</h3>
                          <p className="text-xs text-[#3e494a]">Tap cards to activate custom vulnerability thresholds</p>
                        </div>
                      </div>
                      <div className="text-xs font-semibold text-[#00626a] bg-[#00626a]/10 px-3 py-1 rounded-full self-start sm:self-auto">
                        {profile.members.length} member{profile.members.length !== 1 ? 's' : ''} active
                      </div>
                    </div>
                    {/* Member cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-4">
                      {MEMBER_OPTIONS.map((opt) => {
                        const isActive = profile.members.includes(opt.value);
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={isActive}
                            onClick={() => toggleMember(opt.value)}
                            className={`relative rounded-xl p-3.5 border-2 text-left transition-all cursor-pointer select-none hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00626a] ${
                              isActive
                                ? 'border-[#00626a] bg-teal-50/40'
                                : 'border-[#bdc9ca]/30 bg-[#f2f3ff] hover:border-[#00626a]/50'
                            }`}
                          >
                            <div className="flex items-start justify-between">
                              <div className={`w-10 h-10 rounded-xl ${opt.iconBg} ${opt.iconText} flex items-center justify-center`}>
                                <span className="material-symbols-outlined text-[24px]">{opt.icon}</span>
                              </div>
                              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${isActive ? 'bg-[#00626a] text-white' : 'bg-[#bdc9ca]/40 text-[#3e494a]'}`}>
                                {isActive ? 'Added' : 'Tap to add'}
                              </span>
                            </div>
                            <div className="mt-2.5">
                              <h4 className="font-bold text-sm text-[#131b2e]">{opt.label}</h4>
                              <p className="text-xs text-[#3e494a]">{opt.sub}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {/* Sensitivity */}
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
                              onClick={() => toggleSensitivity(opt.value)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                                isActive
                                  ? 'bg-[#00626a] text-white border-[#00626a]'
                                  : 'bg-[#f2f3ff] text-[#3e494a] border-[#bdc9ca]/40 hover:border-[#00626a]/40 hover:text-[#00626a]'
                              }`}
                            >
                              <span className="material-symbols-outlined text-[14px]">{opt.icon}</span>
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </section>
                )}

                {/* STEP 2: Lifestyle */}
                {step === 2 && (
                  <section className="bg-white rounded-2xl p-6 shadow-sm border border-[#bdc9ca]/40">
                    <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#bdc9ca]/20">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-full bg-[#00626a]/10 text-[#00626a] font-bold text-xs flex items-center justify-center">3</span>
                        <div>
                          <h3 className="font-bold text-base text-[#131b2e]">Key Daily Outdoor Windows</h3>
                          <p className="text-xs text-[#3e494a]">Toggle routines to receive proactive ventilation &amp; mask recommendations</p>
                        </div>
                      </div>
                    </div>

                    {/* Commute */}
                    <div className="mb-4">
                      <p className="text-xs font-bold text-[#131b2e] mb-2">Primary commute mode:</p>
                      <div className="flex flex-wrap gap-2">
                        {COMMUTE_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={profile.commute === opt.value}
                            onClick={() => setProfile((p) => ({ ...p, commute: opt.value }))}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                              profile.commute === opt.value
                                ? 'bg-[#00626a] text-white border-[#00626a]'
                                : 'bg-[#f2f3ff] text-[#3e494a] border-[#bdc9ca]/40 hover:border-[#00626a]/40'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[14px]">{opt.icon}</span>
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      {profile.commute !== 'wfh' && (
                        <div className="mt-3">
                          <label htmlFor="commute-km" className="text-xs font-medium text-[#3e494a] block mb-1">One-way distance (km)</label>
                          <input
                            id="commute-km"
                            type="number"
                            min={0} max={200} step={1}
                            value={profile.commute_km}
                            onChange={(e) => { setStepError(''); setProfile((p) => ({ ...p, commute_km: e.target.value === '' ? 0 : +e.target.value })); }}
                            className="w-32 bg-[#f2f3ff] text-[#131b2e] text-sm px-4 py-2.5 rounded-xl border border-[#bdc9ca]/30 focus:border-[#00626a] focus:ring-2 focus:ring-[#00626a]/20 transition-all outline-none"
                          />
                        </div>
                      )}
                    </div>

                    {/* Routine schedule blocks */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
                      {ROUTINE_BLOCKS.map((block) => {
                        const isOn = routineOn[block.id] ?? false;
                        return (
                          <div
                            key={block.id}
                            onClick={() => setRoutineOn((p) => ({ ...p, [block.id]: !isOn }))}
                            role="checkbox"
                            aria-checked={isOn}
                            tabIndex={0}
                            onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') setRoutineOn((p) => ({ ...p, [block.id]: !isOn })); }}
                            className={`rounded-xl p-3.5 flex flex-col justify-between transition-all hover:shadow-sm cursor-pointer select-none border-2 outline-none focus-visible:ring-2 focus-visible:ring-[#00626a] ${
                              isOn ? 'border-[#00626a]/40 bg-teal-50/20' : 'border-[#bdc9ca]/30 bg-[#f2f3ff] opacity-75'
                            }`}
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex items-center gap-2">
                                <div className={`w-8 h-8 rounded-lg ${block.iconBg} ${block.iconText} flex items-center justify-center`}>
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
                                className="rounded text-[#00626a] w-4 h-4 border-[#bdc9ca] pointer-events-none"
                              />
                            </div>
                            <div className="mt-3 pt-2.5 border-t border-[#bdc9ca]/20 flex items-center justify-between text-xs">
                              <span className={`inline-flex items-center gap-1 font-semibold ${block.warningBg} ${block.warningText} px-2 py-0.5 rounded-md border ${block.warningBorder}`}>
                                <span className="material-symbols-outlined text-[13px]">warning</span>
                                {block.warning}
                              </span>
                              <span className="text-[11px] text-[#3e494a]">{block.tip}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Home & cooking */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                      <div className="bg-[#f2f3ff] rounded-xl p-3 border border-[#bdc9ca]/30">
                        <p className="text-xs font-bold text-[#131b2e] mb-2">Home air setup:</p>
                        <div className="flex flex-col gap-2">
                          {[{ key: 'ac', label: 'Air conditioner (AC)', icon: 'ac_unit' }, { key: 'purifier', label: 'Air purifier (HEPA)', icon: 'air_purifier_gen' }].map(({ key, label, icon }) => (
                            <label key={key} className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={key === 'ac' ? profile.home.ac : profile.home.purifier}
                                onChange={(e) => setProfile((p) => ({ ...p, home: { ...p.home, [key]: e.target.checked } }))}
                                className="rounded text-[#00626a] w-4 h-4 border-[#bdc9ca]"
                              />
                              <span className="material-symbols-outlined text-[16px] text-[#3e494a]">{icon}</span>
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
                                onChange={() => setProfile((p) => ({ ...p, home: { ...p.home, cooking: opt.value } }))}
                                className="text-[#00626a] w-4 h-4 border-[#bdc9ca]"
                              />
                              <span className="text-xs font-medium text-[#131b2e]">{opt.label}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Language */}
                    <div className="mt-3">
                      <label htmlFor="language-select" className="text-xs font-bold text-[#131b2e] block mb-1">Plan language</label>
                      <select
                        id="language-select"
                        value={profile.language}
                        onChange={(e) => setProfile((p) => ({ ...p, language: e.target.value as LanguageCode }))}
                        className="bg-[#f2f3ff] text-[#131b2e] text-sm px-4 py-2.5 rounded-xl border border-[#bdc9ca]/30 focus:border-[#00626a] focus:ring-2 focus:ring-[#00626a]/20 transition-all outline-none"
                      >
                        {LANGUAGE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    </div>
                  </section>
                )}

                {/* Error */}
                {stepError && (
                  <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5 flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px] shrink-0">error</span>
                    {stepError}
                  </p>
                )}

                {/* CTA */}
                <div className="pt-2 flex flex-col items-stretch gap-3">
                  {step < 2 ? (
                    <div className="flex gap-3">
                      {step > 0 && (
                        <button type="button" onClick={handleBack} className="flex-1 py-3.5 px-6 rounded-2xl border border-[#bdc9ca]/50 text-[#131b2e] font-semibold text-sm hover:bg-[#f2f3ff] transition-all">
                          ← Back
                        </button>
                      )}
                      <button type="submit" className="flex-1 relative group overflow-hidden inline-flex items-center justify-center gap-2 bg-gradient-to-r from-[#00626a] via-[#0e7c86] to-[#006d38] text-white font-bold text-base py-3.5 px-8 rounded-2xl shadow-lg hover:shadow-xl transition-all active:scale-[0.99]">
                        <span className="absolute top-0 -left-[100%] w-1/2 h-full bg-gradient-to-r from-transparent via-white/25 to-transparent skew-x-12 group-hover:left-[200%] transition-all duration-1000"></span>
                        Continue →
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex gap-3">
                        <button type="button" onClick={handleBack} className="py-3.5 px-6 rounded-2xl border border-[#bdc9ca]/50 text-[#131b2e] font-semibold text-sm hover:bg-[#f2f3ff] transition-all shrink-0">
                          ← Back
                        </button>
                        <button type="submit" className="flex-1 relative group overflow-hidden inline-flex items-center justify-center gap-3 bg-gradient-to-r from-[#00626a] via-[#0e7c86] to-[#006d38] text-white font-bold text-base py-4 px-8 rounded-2xl shadow-lg hover:shadow-xl transition-all active:scale-[0.99]">
                          <span className="absolute top-0 -left-[100%] w-1/2 h-full bg-gradient-to-r from-transparent via-white/25 to-transparent skew-x-12 group-hover:left-[200%] transition-all duration-1000"></span>
                          <span className="material-symbols-outlined text-[22px] text-[#2dd4bf]">auto_awesome</span>
                          Activate Family Air Protection Plan
                          <span className="material-symbols-outlined text-[20px] group-hover:translate-x-1 transition-transform">arrow_forward</span>
                        </button>
                      </div>
                      <p className="flex items-center justify-center gap-2 text-xs text-[#3e494a] font-medium">
                        <span className="material-symbols-outlined text-[16px] text-[#006d38]">verified_user</span>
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
            <span className="material-symbols-outlined text-[18px] text-[#00626a]">eco</span>
            <span>© 2025 AirWise. Calm, clear air quality guidance for families.</span>
          </div>
          <span>Air Quality Index Standard: US-EPA &amp; CPCB</span>
        </div>
      </footer>
    </div>
  );
}
