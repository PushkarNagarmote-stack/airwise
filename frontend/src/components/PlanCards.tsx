import { useMemo, useState } from 'react';
import type { AirReading, DailyPlan, PlanItem } from '../types';
import { ImpactBadge } from './ImpactBadge';
import { StateBanner } from './StateBanner';

interface PlanCardsProps {
  plan: DailyPlan;
  generatedBy: 'gemini' | 'fallback';
  air?: AirReading;
}

interface SectionConfig {
  key: 'routine' | 'indoor_air' | 'swaps';
  heading: string;
  items: PlanItem[];
  icon: string;
  actionVerb: string;
}

export function PlanCards({ plan, generatedBy, air }: PlanCardsProps) {
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);

  const sections: SectionConfig[] = useMemo(
    () => [
      {
        key: 'routine',
        heading: 'Routine',
        items: plan.routine,
        icon: 'schedule',
        actionVerb: 'Add to Routine',
      },
      {
        key: 'indoor_air',
        heading: 'Indoor Air',
        items: plan.indoor_air,
        icon: 'air_purifier_gen',
        actionVerb: 'Mark Applied',
      },
      {
        key: 'swaps',
        heading: 'Greener Swaps',
        items: plan.swaps,
        icon: 'eco',
        actionVerb: 'Commit Swap',
      },
    ],
    [plan],
  );

  const totalItems = sections.reduce((acc, sec) => acc + sec.items.length, 0);
  const completedCount = sections.reduce(
    (acc, sec) =>
      acc + sec.items.filter((_, idx) => Boolean(checkedIds[`plan-check-${sec.key}-${idx}`])).length,
    0,
  );
  const progressPct = totalItems > 0 ? Math.round((completedCount / totalItems) * 100) : 0;

  async function handleCopyPlan() {
    const header = air
      ? `AirWise Daily Plan — ${air.station} (AQI ${air.aqi} · ${air.category})`
      : 'AirWise Daily Plan';
    const lines = [
      header,
      plan.summary,
      '',
      ...sections.flatMap((sec) => [
        `${sec.heading}:`,
        ...sec.items.map((item) => `- ${item.title}: ${item.action} (${item.impact})`),
        '',
      ]),
      `Health note: ${plan.caution}`,
    ];
    try {
      await navigator.clipboard?.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable in non-secure context.
    }
  }

  return (
    <section aria-labelledby="plan-section-title" className="space-y-4">
      {generatedBy === 'fallback' ? (
        <StateBanner
          tone="info"
          message="Basic plan (AI unavailable) — Showing a basic plan while our assistant is unavailable."
        />
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="plan-section-title"
            className="text-lg font-bold text-[#131b2e] flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-[#00626a] text-[22px]" aria-hidden="true">
              checklist
            </span>
            Today&apos;s Targeted Action Plan
          </h2>
          <p className="text-xs text-[#3e494a] mt-0.5">{plan.summary}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyPlan()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00626a] bg-white border border-[#00626a]/30 hover:bg-teal-50 px-3 py-1.5 rounded-full transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              {copied ? 'check' : 'share'}
            </span>
            <span>{copied ? 'Copied!' : 'Share Plan'}</span>
          </button>
          <span className="text-xs font-semibold text-[#006d38] bg-[#8af6a9]/40 px-2.5 py-1 rounded-full">
            {completedCount}/{totalItems} Done
          </span>
        </div>
      </div>

      {/* Action progress bar */}
      <div className="bg-white border border-[#bdc9ca]/40 rounded-2xl px-4 py-3 flex items-center gap-3">
        <span className="text-xs font-semibold text-[#131b2e] shrink-0">
          Protection Progress
        </span>
        <div
          className="flex-1 h-2 bg-[#eaedff] rounded-full overflow-hidden"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Daily action plan completion"
        >
          <div
            className="h-full bg-gradient-to-r from-[#00626a] to-[#006d38] transition-all duration-300 rounded-full"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <span className="text-xs font-bold text-[#006d38] tabular-nums">{progressPct}%</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {sections.map((section) => (
          <section
            key={section.key}
            aria-labelledby={`section-heading-${section.key}`}
            className="space-y-3"
          >
            <h3
              id={`section-heading-${section.key}`}
              className="text-xs font-bold uppercase tracking-wider text-[#00626a] flex items-center gap-1.5 px-1"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {section.icon}
              </span>
              <span>{section.heading}</span>
            </h3>

            <div className="space-y-3">
              {section.items.map((item, idx) => {
                const checkId = `plan-check-${section.key}-${idx}`;
                const isChecked = Boolean(checkedIds[checkId]);
                return (
                  <article
                    key={checkId}
                    className="bg-white border border-[#bdc9ca]/40 rounded-2xl p-4 flex flex-col justify-between hover:shadow-md transition-all group"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#00626a] bg-[#98f0fb]/30 px-2 py-0.5 rounded-md">
                          <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                            {section.icon}
                          </span>
                          {section.heading}
                        </span>
                      </div>

                      <h4 className="font-bold text-sm text-[#131b2e] group-hover:text-[#00626a] transition-colors leading-snug">
                        {item.title}
                      </h4>
                      <p className="text-xs text-[#131b2e] leading-relaxed">{item.action}</p>
                      <p className="text-[11px] text-[#3e494a] leading-relaxed">{item.why}</p>

                      <ImpactBadge impact={item.impact} basis={item.impact_basis} />
                    </div>

                    <div className="pt-3 mt-3 border-t border-[#bdc9ca]/20">
                      <input
                        id={checkId}
                        type="checkbox"
                        className="sr-only action-checkbox"
                        checked={isChecked}
                        onChange={() =>
                          setCheckedIds((prev) => ({ ...prev, [checkId]: !prev[checkId] }))
                        }
                      />
                      <label
                        htmlFor={checkId}
                        className="cursor-pointer w-full text-center py-1.5 px-3 rounded-xl border border-[#00626a]/30 text-xs font-semibold text-[#00626a] hover:bg-[#0e7c86]/10 transition-all flex items-center justify-center gap-1 select-none"
                      >
                        <span className="material-symbols-outlined text-[16px] check-icon hidden" aria-hidden="true">
                          check_circle
                        </span>
                        <span className="material-symbols-outlined text-[16px] plus-icon" aria-hidden="true">
                          add
                        </span>
                        <span>{isChecked ? 'Added' : section.actionVerb}</span>
                      </label>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <aside
        className="bg-amber-50/80 border border-amber-200/70 rounded-2xl p-4 flex items-start gap-2.5 text-xs text-amber-950"
        aria-label="Health caution"
      >
        <span className="material-symbols-outlined text-[18px] text-amber-700 shrink-0 mt-0.5" aria-hidden="true">
          verified_user
        </span>
        <p className="m-0 leading-relaxed">
          <strong>Health note:</strong> {plan.caution}
        </p>
      </aside>
    </section>
  );
}
