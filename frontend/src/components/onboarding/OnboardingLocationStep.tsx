import type { LocationInput } from '../../types';

const CITY_SUGGESTIONS = [
  'Delhi',
  'Mumbai',
  'Pune',
  'Bengaluru',
  'Hyderabad',
  'Chennai',
  'Kolkata',
  'Ahmedabad',
  'Jaipur',
  'Lucknow',
  'Noida',
  'Gurugram',
];

const NEIGHBORHOODS: Array<{ label: string; city: string; locality: string }> = [
  { label: 'Indiranagar', city: 'Bengaluru', locality: 'Indiranagar' },
  { label: 'Koramangala', city: 'Bengaluru', locality: 'Koramangala' },
  { label: 'Connaught Place', city: 'Delhi', locality: 'Connaught Place' },
  { label: 'Bandra', city: 'Mumbai', locality: 'Bandra' },
  { label: 'Hinjewadi', city: 'Pune', locality: 'Hinjewadi' },
];

interface OnboardingLocationStepProps {
  location: LocationInput;
  locating: boolean;
  geoStatus: string;
  hasError: boolean;
  onUseLocation: () => void;
  onLocationChange: (updater: (prev: LocationInput) => LocationInput) => void;
  onClearError: () => void;
}

/** Step 1 of onboarding: city/neighborhood selection or browser geolocation. */
export function OnboardingLocationStep({
  location,
  locating,
  geoStatus,
  hasError,
  onUseLocation,
  onLocationChange,
  onClearError,
}: OnboardingLocationStepProps) {
  return (
    <section className="bg-white rounded-2xl p-6 shadow-sm border border-[#bdc9ca]/40 hover:border-[#00626a]/40 transition-colors">
      <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#bdc9ca]/20">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-full bg-[#00626a]/10 text-[#00626a] font-bold text-xs flex items-center justify-center">
            1
          </span>
          <div>
            <h2 className="font-bold text-base text-[#131b2e]">Primary Household Location</h2>
            <p className="text-xs text-[#3e494a]">
              Calibrate neighborhood-level air dispersion models
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-[#006d38] border border-emerald-200 text-xs font-semibold">
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
          </span>
          GPS Precision
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 mb-4">
        <button
          type="button"
          onClick={onUseLocation}
          disabled={locating}
          className="inline-flex items-center justify-center gap-2 bg-[#0e7c86] text-white hover:bg-[#00626a] font-semibold text-sm px-4 py-3 rounded-xl transition-all shadow-sm shrink-0 active:scale-95 disabled:opacity-60 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            my_location
          </span>
          <span>{locating ? 'Detecting…' : 'Use Current GPS'}</span>
        </button>

        <div className="relative flex-1">
          <label htmlFor="city-input" className="sr-only">
            City or neighborhood
          </label>
          <span
            className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[#3e494a] text-[20px] pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            id="city-input"
            list="indian-cities"
            type="text"
            value={location.city}
            aria-invalid={hasError}
            onChange={(e) => {
              onClearError();
              onLocationChange((p) => ({ ...p, city: e.target.value, lat: null, lon: null }));
            }}
            placeholder="Search city or neighborhood…"
            className="w-full bg-[#f2f3ff] text-[#131b2e] font-medium text-sm pl-11 pr-4 py-3 rounded-xl border border-[#bdc9ca]/30 focus:border-[#00626a] focus:ring-2 focus:ring-[#00626a]/20 transition-all outline-none"
          />
          <datalist id="indian-cities">
            {CITY_SUGGESTIONS.map((city) => (
              <option key={city} value={city} />
            ))}
          </datalist>
        </div>
      </div>

      {geoStatus ? (
        <p role="status" className="text-xs text-[#3e494a] mb-3">
          {geoStatus}
        </p>
      ) : null}

      <div className="mb-4">
        <label htmlFor="locality-input" className="sr-only">
          Locality or neighbourhood (optional)
        </label>
        <input
          id="locality-input"
          type="text"
          value={location.locality}
          onChange={(e) => onLocationChange((p) => ({ ...p, locality: e.target.value }))}
          placeholder="Locality / neighbourhood (optional)"
          className="w-full bg-[#f2f3ff] text-[#131b2e] text-sm px-4 py-2.5 rounded-xl border border-[#bdc9ca]/30 focus:border-[#00626a] focus:ring-2 focus:ring-[#00626a]/20 transition-all outline-none"
        />
      </div>

      <div
        aria-hidden="true"
        className="relative h-32 rounded-xl overflow-hidden bg-[#eaf4f4] border border-teal-100 flex items-center justify-center mb-3"
      >
        <div className="absolute inset-0 opacity-40 bg-[radial-gradient(#0e7c86_1px,transparent_1px)] [background-size:16px_16px]" />
        <div className="absolute w-28 h-28 rounded-full bg-[#2dd4bf]/20 animate-pulse-slow border border-[#2dd4bf]/40" />
        <div className="absolute w-44 h-44 rounded-full bg-[#00626a]/10 border border-[#00626a]/20" />
        <div className="relative z-10 flex flex-col items-center animate-float">
          <div className="bg-[#00626a] text-white p-2 rounded-full shadow-md ring-4 ring-white">
            <span className="material-symbols-outlined text-[20px]">location_on</span>
          </div>
          <div className="mt-1 px-2.5 py-0.5 bg-white/90 rounded-full border border-[#00626a]/20 shadow-sm text-[11px] font-bold text-[#00626a]">
            1.5 km Monitoring Radius
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-[#3e494a] font-medium mr-1">Quick select:</span>
        {NEIGHBORHOODS.map((hood) => (
          <button
            key={hood.label}
            type="button"
            onClick={() => {
              onClearError();
              onLocationChange((p) => ({
                ...p,
                city: hood.city,
                locality: hood.locality,
                lat: null,
                lon: null,
              }));
            }}
            className={`px-2.5 py-1 text-xs rounded-lg border transition-colors font-medium cursor-pointer ${
              location.locality === hood.locality
                ? 'bg-teal-50 text-[#00626a] border-[#00626a]/40'
                : 'bg-[#f2f3ff] hover:bg-teal-50 hover:text-[#00626a] border-[#bdc9ca]/30 text-[#3e494a]'
            }`}
          >
            {hood.label}
          </button>
        ))}
      </div>
    </section>
  );
}
