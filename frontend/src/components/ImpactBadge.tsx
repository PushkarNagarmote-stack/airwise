import { useId, useState } from 'react';

interface ImpactBadgeProps {
  impact: string;
  basis?: string;
}

export function ImpactBadge({ impact, basis }: ImpactBadgeProps) {
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();

  return (
    <div className="space-y-1.5">
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#005229] bg-[#8af6a9]/40 px-2.5 py-0.5 rounded-full">
        <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
          eco
        </span>
        <span>{impact}</span>
      </span>

      {basis ? (
        <div>
          <button
            type="button"
            className="text-[11px] text-[#00626a] font-medium flex items-center gap-0.5 hover:underline cursor-pointer"
            aria-expanded={expanded}
            aria-controls={detailsId}
            onClick={() => setExpanded((prev) => !prev)}
          >
            <span
              className={`material-symbols-outlined text-[15px] transition-transform ${expanded ? 'rotate-90' : ''}`}
              aria-hidden="true"
            >
              chevron_right
            </span>
            {expanded ? 'Hide estimate basis' : 'How we estimated this'}
          </button>
          {expanded ? (
            <p
              id={detailsId}
              className="mt-1.5 pl-3 border-l-2 border-[#00626a]/30 text-[#3e494a] text-[11px] leading-relaxed"
            >
              {basis}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
