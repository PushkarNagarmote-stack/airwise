import type { AQICategory, AirReading, PollutantName } from '../types';

interface AirCardProps {
  air: AirReading;
}

const CATEGORY_THEME: Record<
  AQICategory,
  {
    ring: string;
    badgeBg: string;
    badgeText: string;
    badgeBorder: string;
    dot: string;
    label: string;
    headline: string;
    advisory: string;
  }
> = {
  Good: {
    ring: '#006d38',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-900',
    badgeBorder: 'border-emerald-200',
    dot: 'bg-emerald-600',
    label: 'Good',
    headline: 'Air quality is clean. Great day for outdoor family activities.',
    advisory: 'Minimal air quality impact. Standard outdoor routines are safe.',
  },
  Satisfactory: {
    ring: '#0e7c86',
    badgeBg: 'bg-teal-100',
    badgeText: 'text-teal-900',
    badgeBorder: 'border-teal-200',
    dot: 'bg-teal-600',
    label: 'Satisfactory',
    headline: 'Air quality is acceptable for most households today.',
    advisory: 'Sensitive individuals should monitor for mild discomfort during prolonged exertion.',
  },
  Moderate: {
    ring: '#ca8a04',
    badgeBg: 'bg-yellow-100',
    badgeText: 'text-yellow-900',
    badgeBorder: 'border-yellow-200',
    dot: 'bg-yellow-600',
    label: 'Moderate',
    headline: 'Moderate particulate levels. Pace outdoor exertion for sensitive groups.',
    advisory: 'Children, elders, and asthma-sensitive members should take breaks indoors.',
  },
  Poor: {
    ring: '#ab5c00',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-900',
    badgeBorder: 'border-amber-200',
    dot: 'bg-amber-600',
    label: 'Poor',
    headline: "Today's air is poor. Here's how to protect your family.",
    advisory: 'Asthma & sensitive respiratory advisory active. Limit prolonged outdoor exertion.',
  },
  'Very Poor': {
    ring: '#c2410c',
    badgeBg: 'bg-orange-100',
    badgeText: 'text-orange-950',
    badgeBorder: 'border-orange-200',
    dot: 'bg-orange-600',
    label: 'Very Poor',
    headline: 'Air quality is very poor. Keep strenuous activity indoors.',
    advisory: 'High particulate load. Keep windows closed and use fitted N95 masks outside.',
  },
  Severe: {
    ring: '#ba1a1a',
    badgeBg: 'bg-rose-100',
    badgeText: 'text-rose-950',
    badgeBorder: 'border-rose-200',
    dot: 'bg-rose-600',
    label: 'Severe',
    headline: 'Severe air quality alert. Stay indoors and run filtration if available.',
    advisory: 'Minimize all outdoor exposure. Consult a doctor if anyone feels breathless.',
  },
};

const POLLUTANT_LABELS: Record<PollutantName, string> = {
  pm25: 'PM2.5',
  pm10: 'PM10',
  no2: 'NO₂',
};

function formatRelativeTime(isoTimestamp: string): { relative: string; hoursOld: number } {
  const parsed = Date.parse(isoTimestamp);
  if (Number.isNaN(parsed)) {
    return { relative: 'recently', hoursOld: 0 };
  }
  const diffMs = Math.max(0, Date.now() - parsed);
  const minutes = Math.floor(diffMs / 60_000);
  const hours = Math.floor(minutes / 60);
  if (minutes < 1) return { relative: 'just now', hoursOld: 0 };
  if (minutes < 60) return { relative: `${minutes}m ago`, hoursOld: 0 };
  if (hours < 24) {
    return { relative: `${hours} hour${hours === 1 ? '' : 's'} ago`, hoursOld: hours };
  }
  const days = Math.floor(hours / 24);
  return { relative: `${days} day${days === 1 ? '' : 's'} ago`, hoursOld: hours };
}

export function AirCard({ air }: AirCardProps) {
  const theme = CATEGORY_THEME[air.category];
  const { relative, hoursOld } = formatRelativeTime(air.measured_at);
  const radius = 66;
  const circumference = 2 * Math.PI * radius;
  const clampedRatio = Math.min(1, Math.max(0.05, air.aqi / 500));
  const strokeDashoffset = circumference * (1 - clampedRatio);

  const secondaryPollutants: Array<{ key: PollutantName; value: number | null }> = [
    { key: 'pm25', value: air.pollutants.pm25 },
    { key: 'pm10', value: air.pollutants.pm10 },
    { key: 'no2', value: air.pollutants.no2 },
  ];

  const dominantVal = air.pollutants[air.dominant];

  return (
    <section
      aria-labelledby="hero-aqi-title"
      className="bg-white border border-[#bdc9ca]/40 rounded-3xl p-6 sm:p-8 shadow-xs relative overflow-hidden"
    >
      <div className="absolute -right-16 -top-16 w-64 h-64 bg-amber-50/60 rounded-full blur-2xl pointer-events-none" />

      {air.is_stale ? (
        <div
          role="status"
          className="mb-5 flex items-center gap-2.5 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs font-medium text-amber-900"
        >
          <span className="material-symbols-outlined text-[18px] text-amber-700 shrink-0" aria-hidden="true">
            schedule
          </span>
          <span>
            This reading is from {hoursOld >= 3 ? `${hoursOld} hours ago` : relative}. Conditions may
            have changed.
          </span>
        </div>
      ) : null}

      {/* Top metadata bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold border flex items-center gap-1.5 ${theme.badgeBg} ${theme.badgeText} ${theme.badgeBorder}`}
          >
            <span className={`w-2 h-2 rounded-full ${theme.dot}`} />
            {theme.label} · Air Quality Index
          </span>
          <span className="text-xs text-[#3e494a]">{air.station}</span>
        </div>
        <span className="text-xs text-[#3e494a] flex items-center gap-1 bg-[#f2f3ff] px-2.5 py-1 rounded-full">
          <span className="material-symbols-outlined text-[14px] text-[#006d38]" aria-hidden="true">
            sync
          </span>
          Updated {relative}
        </span>
      </div>

      {/* Gauge + Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center pt-2">
        {/* Radial SVG Meter */}
        <div className="sm:col-span-5 flex flex-col items-center justify-center relative">
          <div
            className="relative w-48 h-48 flex items-center justify-center"
            role="img"
            aria-label={`Air quality index ${air.aqi}, ${air.category}`}
          >
            <svg className="w-full h-full -rotate-90" viewBox="0 0 160 160" aria-hidden="true">
              <circle cx="80" cy="80" fill="none" r={radius} stroke="#eaedff" strokeLinecap="round" strokeWidth="12" />
              <circle
                cx="80"
                cy="80"
                fill="none"
                r="54"
                stroke="#dae2fd"
                strokeDasharray="2,6"
                strokeWidth="2"
              />
              <circle
                className="gauge-animated transition-all duration-1000 ease-out"
                cx="80"
                cy="80"
                fill="none"
                r={radius}
                stroke={theme.ring}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                strokeWidth="12"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center" aria-hidden="true">
              <span className="text-5xl font-extrabold tracking-tight text-[#131b2e]">
                {air.aqi}
              </span>
              <span className="text-xs font-bold uppercase tracking-widest mt-0.5" style={{ color: theme.ring }}>
                {air.category} AQI
              </span>
              <span className="text-[11px] text-[#3e494a]">
                {POLLUTANT_LABELS[air.dominant]}
                {dominantVal !== null ? ` · ${Math.round(dominantVal)} µg/m³` : ''}
              </span>
            </div>
          </div>
          <div className="w-full max-w-[210px] mt-2 flex justify-between text-[10px] font-medium text-[#3e494a]/80">
            <span className="text-emerald-700">0 Good</span>
            <span className="text-yellow-600">100</span>
            <span className="font-bold" style={{ color: theme.ring }}>
              {air.aqi}
            </span>
            <span className="text-rose-700">500</span>
          </div>
        </div>

        {/* Right Breakdown */}
        <div className="sm:col-span-7 flex flex-col justify-center space-y-3.5">
          <div>
            <h2
              id="hero-aqi-title"
              className="text-xl sm:text-2xl font-bold tracking-tight text-[#131b2e] leading-snug"
            >
              {theme.headline}
            </h2>
            <p className="text-xs sm:text-sm text-[#3e494a] mt-1.5 leading-relaxed">
              Source: <strong>{air.source}</strong>
              {air.distance_km > 0 ? ` · ${air.distance_km.toFixed(1)} km from you` : ''}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2" aria-label="Measured pollutant concentrations">
            {secondaryPollutants.map(({ key, value }) => (
              <div
                key={key}
                className={`p-2.5 rounded-xl border ${
                  key === air.dominant
                    ? 'bg-teal-50/60 border-[#00626a]/30'
                    : 'bg-[#f2f3ff]/80 border-[#bdc9ca]/30'
                }`}
              >
                <span className="text-[10px] uppercase font-bold text-[#3e494a] tracking-wider block">
                  {POLLUTANT_LABELS[key]}
                  {key === air.dominant ? ' ★' : ''}
                </span>
                <span className="text-sm font-bold text-[#131b2e]">
                  {value !== null ? `${Math.round(value)} µg/m³` : 'N/A'}
                </span>
              </div>
            ))}
          </div>

          <div className="bg-amber-50 border border-amber-200/80 text-amber-900 rounded-xl p-3 flex items-start gap-2.5">
            <span className="material-symbols-outlined text-[19px] shrink-0 text-amber-700 mt-0.5" aria-hidden="true">
              medical_information
            </span>
            <p className="text-xs leading-relaxed font-medium">{theme.advisory}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
