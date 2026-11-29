import type { LocationInput } from '../../types';

interface OnboardingPreviewAsideProps {
  location: LocationInput;
}

/** Sticky left-hand preview card showing the selected location and why tailoring matters. */
export function OnboardingPreviewAside({ location }: OnboardingPreviewAsideProps) {
  return (
    <aside className="lg:col-span-4 lg:sticky lg:top-24 flex flex-col gap-4">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0c4046] via-[#0e7c86] to-[#043339] text-white p-6 shadow-lg border border-teal-500/20">
        <div
          className="absolute -top-12 -right-12 w-48 h-48 bg-[#2dd4bf]/20 rounded-full blur-3xl pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-8 -left-8 w-40 h-40 bg-amber-400/15 rounded-full blur-2xl pointer-events-none"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-xs font-medium text-teal-100 border border-white/10">
              <span className="material-symbols-outlined text-[14px] text-[#2dd4bf]" aria-hidden="true">
                radar
              </span>
              Live Ambient Sensor
            </span>
            <span className="text-xs text-teal-200/90 font-mono">Updated 4m ago</span>
          </div>
          <div>
            <p className="text-xs uppercase font-semibold tracking-wider text-teal-200">
              Your neighborhood snapshot
            </p>
            <h2 className="text-xl font-bold text-white tracking-tight mt-0.5">
              {location.city || 'Your City'}
              {location.locality ? `, ${location.locality}` : ''}
            </h2>
          </div>
          <div className="bg-black/25 backdrop-blur-md rounded-xl p-3.5 border border-white/10 flex items-center justify-between">
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-extrabold tracking-tight text-amber-300 font-mono">
                —
              </span>
              <div className="flex flex-col">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-200">
                  Live AQI
                </span>
                <span className="text-[11px] text-teal-200/80">Fetched after setup</span>
              </div>
            </div>
            <div
              className="h-10 w-10 rounded-full bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300"
              aria-hidden="true"
            >
              <span className="material-symbols-outlined text-[22px]">masks</span>
            </div>
          </div>
          <div className="bg-white/10 rounded-xl p-3 text-xs text-teal-50 border border-white/10">
            <div className="flex items-center gap-1.5 font-semibold text-white mb-1">
              <span className="material-symbols-outlined text-[#2dd4bf] text-[18px]" aria-hidden="true">
                verified_user
              </span>
              Why tailoring matters:
            </div>
            <p className="text-teal-100/90">
              Children and asthma sufferers face high airway constriction after 30+ mins outdoors
              even at AQI 100.
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-4 border border-[#bdc9ca]/40 shadow-sm flex items-start gap-3">
        <div
          className="w-8 h-8 rounded-lg bg-teal-50 flex items-center justify-center shrink-0 border border-teal-100"
          aria-hidden="true"
        >
          <span className="material-symbols-outlined text-[20px] text-[#00626a]">
            tips_and_updates
          </span>
        </div>
        <div className="text-xs">
          <h3 className="font-bold text-[#131b2e]">Auto-Syncing Weather &amp; Wind</h3>
          <p className="text-[#3e494a] mt-0.5">
            AirWise triangulates nearby CPCB monitoring stations for pinpoint accuracy in your
            locality.
          </p>
        </div>
      </div>
    </aside>
  );
}
