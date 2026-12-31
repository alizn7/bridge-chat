'use client';

import { useState } from 'react';
import { dayNumber, num, shortDay } from '@/lib/format';

export default function DailyChart({ days }: { days: Array<{ day: string; count: number }> }) {
  const max = Math.max(...days.map((d) => d.count));
  const peak = max > 0 ? days.findIndex((d) => d.count === max) : -1;
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? peak;
  const at = (day: string) => `${day}T12:00:00`;

  return (
    <figure>
      <div className="flex h-[236px] items-end gap-[6px] border-b-2 border-line pt-9 sm:gap-4" onMouseLeave={() => setHover(null)}>
        {days.map((d, i) => (
          <button
            key={d.day}
            type="button"
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            onClick={() => setHover(i)}
            aria-label={`${shortDay(at(d.day))}، ${num(d.count)} پیام`}
            className="relative flex h-full flex-1 items-end justify-center"
          >
            {shown === i && (
              <span
                className="absolute z-10 mb-1.5 whitespace-nowrap rounded-xl bg-[#08282f] px-2.5 py-1 text-[13px] text-white dark:bg-white dark:text-[#08282f]"
                style={{ bottom: `${max ? (d.count / max) * 100 : 0}%` }}
              >
                {num(d.count)} پیام
              </span>
            )}
            <span
              className={`w-full max-w-6 rounded-t-md transition-colors ${i === peak ? 'bg-coral' : hover === i ? 'bg-teal dark:bg-amber' : 'bg-lagoon'}`}
              style={{ height: max ? `max(${(d.count / max) * 100}%, 3px)` : '3px' }}
            />
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-[6px] text-center text-[13px] text-muted sm:gap-4" aria-hidden="true">
        {days.map((d) => (
          <span key={d.day} className="flex-1">
            {dayNumber(at(d.day))}
          </span>
        ))}
      </div>
      <figcaption className="mt-3 text-sm text-muted">
        {shortDay(at(days[0].day))} تا {shortDay(at(days[days.length - 1].day))}
      </figcaption>
    </figure>
  );
}
