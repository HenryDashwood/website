"use client";

import { useState } from "react";

import { Chart, Controls, Figure, Point, Slider, toPath } from "@/components/viz";

// Geometric picture of Griffin-Lim as alternating projections between two constraint sets:
//   Set A (blue circle): all STFTs that have our exact target magnitudes.
//   Set B (terracotta line): all "consistent" STFTs that actually come from a real waveform.
// Starting at a random phase on Set A, each iteration projects orthogonally onto Set B
// (iSTFT -> STFT: consistent phase, drifted magnitudes), then back onto Set A (keep phase,
// restore target magnitudes), zigzagging into an intersection where both constraints hold.

// Zoomed in on one crossing: the circle is much bigger than the chart, its centre is off the bottom
// edge, and only a stretch of its arc shows. The arc meets the line at about 35°, which makes each
// iteration close about a third of the remaining gap, so every step is a visible jump.
const [W, H] = [310, 234];
const [CX, CY, R] = [-177, 450, 500]; // Blue circle: target magnitudes
const LINE_Y = 40; // Terracotta line: consistent STFTs
// Server and browser can disagree in the last float digit of trig results, which breaks hydration
const round2 = (v: number) => Math.round(v * 100) / 100;
const INTERSECT_DX = round2(Math.sqrt(R * R - (CY - LINE_Y) ** 2));
const IX_RIGHT = CX + INTERSECT_DX;

const TOTAL_STEPS = 10; // 5 full iterations (each iteration = 2 half-steps)
const AXIS = { fontSize: 9 };

interface StepPoint {
  x: number;
  y: number;
  kind: "start" | "consistent" | "magnitudes";
  iter: number;
}

// Precompute the exact alternating-projection path starting from a random point on the circle
const PATH: StepPoint[] = (() => {
  const startAngle = 0.489; // On the arc, below and right of the crossing (an arbitrary random phase)
  const pts: StepPoint[] = [
    { x: CX + R * Math.cos(startAngle), y: CY - R * Math.sin(startAngle), kind: "start", iter: 0 },
  ];
  for (let iter = 1; iter <= TOTAL_STEPS / 2; iter++) {
    const prev = pts[pts.length - 1];
    // Half-step A: project vertically onto the consistent-STFT line (iSTFT -> STFT)
    const onLine = { x: prev.x, y: LINE_Y, kind: "consistent" as const, iter };
    pts.push(onLine);
    // Half-step B: project radially back onto the target-magnitude circle (restore magnitudes)
    const dx = onLine.x - CX;
    const dy = onLine.y - CY;
    const dist = Math.hypot(dx, dy);
    pts.push({
      x: CX + (dx / dist) * R,
      y: CY + (dy / dist) * R,
      kind: "magnitudes",
      iter,
    });
  }
  return pts.map((p) => ({ ...p, x: round2(p.x), y: round2(p.y) }));
})();

export default function GriffinLimLoop() {
  const [step, setStep] = useState(TOTAL_STEPS);
  const current = PATH[step];
  const visible = PATH.slice(0, step + 1);

  return (
    <Figure>
      <div className="mx-auto max-w-md">
        <Chart
          width={W}
          height={H}
          label="Alternating projections diagram, zoomed in on one crossing, showing Griffin-Lim zigzagging between target magnitudes and consistent STFTs"
        >
          <defs>
            <clipPath id="griffin-lim-loop-clip">
              <rect x={0} y={0} width={W} height={H} />
            </clipPath>
          </defs>

          <g clipPath="url(#griffin-lim-loop-clip)">
            {/* Set A: target magnitudes (blue circle, only a stretch of its arc in view) */}
            <circle cx={CX} cy={CY} r={R} fill="none" className="stroke-chart-series-1" strokeWidth={1.6} />
            {/* Set B: consistent STFTs (terracotta line) */}
            <line x1={0} y1={LINE_Y} x2={W} y2={LINE_Y} className="stroke-chart-series-2" strokeWidth={1.6} />
          </g>
          <text x={238} y={205} textAnchor="end" className="viz-axis fill-chart-series-1!" style={AXIS}>
            STFTs with target magnitudes
          </text>
          {/* Below the line, left of the arc: the one corner the zigzag never visits */}
          <text x={4} y={LINE_Y + 14} className="viz-axis fill-chart-series-2!" style={AXIS}>
            <tspan>Consistent STFTs</tspan>
            <tspan x={4} dy={11}>
              (real waveforms)
            </tspan>
          </text>
          <text x={4} y={H - 8} className="viz-axis" style={{ fontSize: 8 }}>
            zoomed in on one crossing
          </text>

          {/* Target intersection reached by this run */}
          <circle cx={IX_RIGHT} cy={LINE_Y} r={4} fill="none" className="stroke-chart-ink" strokeWidth={1.2} />

          {/* Zigzag segments drawn up to the current step */}
          {visible.slice(1).map((pt, i) => {
            const prev = visible[i];
            const isLatest = i === visible.length - 2;
            const segPath = toPath([
              [prev.x, prev.y],
              [pt.x, pt.y],
            ]);
            return (
              <path
                key={i}
                d={segPath}
                fill="none"
                className={pt.kind === "consistent" ? "stroke-chart-series-2" : "stroke-chart-series-1"}
                strokeDasharray={isLatest ? undefined : "3 2"}
                strokeOpacity={isLatest ? 1 : 0.65}
                strokeWidth={isLatest ? 1.8 : 1.15}
              />
            );
          })}

          {/* Earlier visited points */}
          {visible.slice(0, -1).map((pt, i) => (
            <circle
              key={i}
              cx={pt.x}
              cy={pt.y}
              r={2.5}
              className={pt.kind === "consistent" ? "fill-chart-series-2" : "fill-chart-series-1"}
              fillOpacity={0.7}
            />
          ))}

          {/* Start label */}
          <text x={PATH[0].x + 7} y={PATH[0].y + 12} className="viz-axis" style={{ fontSize: 8.5 }}>
            start
          </text>

          {/* Active point */}
          <Point x={current.x} y={current.y} />
        </Chart>

        <Controls>
          <Slider
            label="Step through the loop"
            value={step}
            min={0}
            max={TOTAL_STEPS}
            step={1}
            tone={current.kind === "consistent" ? "series-2" : "series-1"}
            format={(v) =>
              v === 0
                ? "Start"
                : v % 2 === 1
                  ? `Iter ${Math.ceil(v / 2)} · iSTFT → STFT`
                  : `Iter ${v / 2} · restore magnitudes`
            }
            onChange={setStep}
          />
        </Controls>
      </div>
    </Figure>
  );
}
