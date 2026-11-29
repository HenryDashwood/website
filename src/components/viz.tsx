"use client";

import type { CSSProperties, ReactNode } from "react";

export type Tone = "ink" | "series-1" | "series-2";

/** Optional props read statically by `src/lib/feedHtml.ts` for RSS fallbacks. */
export interface FeedFallbackProps {
  feedLabel?: string;
  feedImage?: string;
}

const toneText: Record<Tone, string> = {
  ink: "text-chart-ink",
  "series-1": "text-chart-series-1",
  "series-2": "text-chart-series-2",
};

// Italic serif for maths symbols in labels, lighter than KaTeX at small sizes
export function Sym({ children }: { children: ReactNode }) {
  return <span className="font-source-serif text-[1.08em] italic">{children}</span>;
}

// Builds an SVG path; a null point lifts the pen so out-of-range stretches are skipped
export function toPath(points: Array<[number, number] | null>) {
  let d = "";
  let pen = false;
  for (const p of points) {
    if (!p) {
      pen = false;
      continue;
    }
    d += `${pen ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)} `;
    pen = true;
  }
  return d;
}

// A chart, a quiet row of controls and a caption, sitting directly on the page
export function Figure({ children, caption }: { children: ReactNode; caption?: ReactNode }) {
  return (
    <figure className="not-prose mx-0 my-10">
      {children}
      {caption && (
        <figcaption className="mt-4 font-source-serif text-[15px] leading-normal text-chart-muted italic">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

export function Chart({
  width,
  height,
  label,
  children,
}: {
  width: number;
  height: number;
  label: string;
  children: ReactNode;
}) {
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="block h-auto w-full overflow-visible"
      role="img"
      aria-label={label}
    >
      {children}
    </svg>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step,
  format,
  tone = "ink",
  ticks = false,
  majorTicksEvery,
  onChange,
}: {
  label: ReactNode;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  tone?: Tone;
  /** Marks every step under the track, for sliders with a handful of discrete positions */
  ticks?: boolean;
  /** Draws every nth tick taller, e.g. to mark groups of steps */
  majorTicksEvery?: number;
  onChange: (value: number) => void;
}) {
  const count = Math.round((max - min) / step);
  return (
    <label className="flex min-w-0 flex-col" style={{ "--thumb": `var(--color-chart-${tone})` } as CSSProperties}>
      <span className="flex justify-between gap-2">
        <span>{label}</span>
        <span className={`tabular-nums ${toneText[tone]}`}>{format(value)}</span>
      </span>
      <span className="relative block">
        {ticks && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2">
            {Array.from({ length: count + 1 }, (_, i) => (
              <span
                key={i}
                className={`absolute w-px -translate-x-1/2 -translate-y-1/2 bg-chart-hairline ${
                  majorTicksEvery && i % majorTicksEvery !== 0 ? "h-1" : "h-2.5"
                }`}
                // The thumb is 12px wide, so its centre runs from 6px to (width - 6px)
                style={{ left: `calc(6px + (100% - 12px) * ${i / count})` }}
              />
            ))}
          </span>
        )}
        <input
          type="range"
          className="viz-range relative"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
        />
      </span>
    </label>
  );
}

export function Controls({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`mt-5 flex flex-wrap items-end gap-x-7 gap-y-2 font-mallory-book text-xs text-chart-muted [&>label]:min-w-40 [&>label]:flex-1 ${className}`}
    >
      {children}
    </div>
  );
}

// Underlined text button for presets and view toggles; the active one gets the site's amber underline
export function TextButton({
  active = false,
  disabled = false,
  onClick,
  children,
}: {
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`min-h-7 cursor-pointer font-mallory-book text-[13px] underline-offset-4 hover:text-chart-ink hover:underline disabled:cursor-default disabled:no-underline disabled:opacity-35 disabled:hover:text-chart-muted ${
        active ? "text-chart-ink underline decoration-nav-background decoration-2" : "text-chart-muted"
      }`}
    >
      {children}
    </button>
  );
}

export function GroupHeading({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`mb-0.5 text-[11px] font-bold tracking-wider uppercase ${toneText[tone]}`}>{children}</span>;
}

// Left and bottom axis lines
export function Axes({ left, top, right, bottom }: { left: number; top: number; right: number; bottom: number }) {
  return (
    <g className="stroke-chart-ink" strokeOpacity={0.55} strokeWidth={1}>
      <line x1={left} y1={top} x2={left} y2={bottom} />
      <line x1={left} y1={bottom} x2={right} y2={bottom} />
    </g>
  );
}

// Equilibrium and highlighted points: an ink dot with a ring in the page colour
export function Point({ x, y }: { x: number; y: number }) {
  return <circle cx={x} cy={y} r={4.5} className="fill-chart-ink stroke-background" strokeWidth={2} />;
}
