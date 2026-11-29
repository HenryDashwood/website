"use client";

import { useMemo, useState } from "react";

import { Chart, Controls, Figure, Slider, TextButton, toPath } from "@/components/viz";

// The "glue" step of Griffin-Lim (the inverse STFT) as a weighted vote.
// A steady wave is cut into Hann-windowed snippets, each starting a quarter-window after the last,
// so every instant sits inside exactly four snippets. Each snippet carries the right loudness but a
// guessed phase, so the four disagree about what the wave is doing at any instant. Overlap-add settles
// it: at each instant, average the four claims, weighting each by its window squared (trust the middle).

const CYCLES = 3; // Wave cycles per window
const HOP = 0.25; // Window length is 1, so 75% overlap, as in a real STFT (1024 / 256)
const T_MAX = 2; // Visible stretch of time, in window lengths
const FRAMES = Array.from({ length: 11 }, (_, m) => -0.75 + HOP * m); // Start times of every snippet that touches [0, 2]

const [X0, X1] = [74, 520];
const STRIP = { top: 10, bottom: 46 };
const LANE_TOP = 62;
const LANE_H = 44;
const LANE_AMP = 15;
const OUT = { top: LANE_TOP + 4 * LANE_H + 18, height: 92 };
const OUT_MID = OUT.top + OUT.height / 2;
const OUT_AMP = OUT.height / 2 - 6;
const HEIGHT = OUT.top + OUT.height + 8;
const VOTE = { x: 588, top: LANE_TOP + 12, bottom: LANE_TOP + 4 * LANE_H - 12 };
const AXIS = { fontSize: 9 };

const toX = (t: number) => X0 + (t / T_MAX) * (X1 - X0);
const hann = (u: number) => (u >= 0 && u < 1 ? 0.5 - 0.5 * Math.cos(2 * Math.PI * u) : 0);
const voteY = (v: number) => (VOTE.top + VOTE.bottom) / 2 - (v * (VOTE.bottom - VOTE.top)) / 2;

// Small seeded generator so the server and the browser draw the same guesses
function guesses(seed: number) {
  let a = seed >>> 0;
  return FRAMES.map(() => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1; // Uniform in [-1, 1)
  });
}

// Alternate the two series colours; literal class names so Tailwind picks them up
const STROKE = ["stroke-chart-series-1", "stroke-chart-series-2"];
const FILL = ["fill-chart-series-1", "fill-chart-series-2"];

export default function OverlapVote() {
  const [instant, setInstant] = useState(0.14);
  const [errorDeg, setErrorDeg] = useState(120);
  const [seed, setSeed] = useState(7);

  const phases = useMemo(() => guesses(seed).map((u) => (u * (errorDeg * Math.PI)) / 180), [seed, errorDeg]);

  // What snippet m claims the wave is at time t (its own phase, full loudness)
  const claim = (m: number, t: number) => Math.sin(2 * Math.PI * CYCLES * t + phases[m]);

  // Overlap-add: weighted average of every snippet's claim, weight = window squared
  const glued = (t: number) => {
    let num = 0;
    let den = 0;
    FRAMES.forEach((s, m) => {
      const w = hann(t - s);
      num += w * w * claim(m, t);
      den += w * w;
    });
    return num / den;
  };

  const covering = FRAMES.flatMap((s, m) => (instant >= s && instant < s + 1 ? [m] : []));
  const weights = covering.map((m) => hann(instant - FRAMES[m]) ** 2);
  const total = weights.reduce((a, b) => a + b, 0);
  const shares = weights.map((w) => w / total);
  const claims = covering.map((m) => claim(m, instant));
  const vote = glued(instant);
  const truth = Math.sin(2 * Math.PI * CYCLES * instant);

  const { outPath, truthPath } = useMemo(() => {
    const out: [number, number][] = [];
    const tru: [number, number][] = [];
    for (let i = 0; i <= 480; i++) {
      const t = (i / 480) * T_MAX;
      let num = 0;
      let den = 0;
      FRAMES.forEach((s, m) => {
        const w = hann(t - s);
        num += w * w * Math.sin(2 * Math.PI * CYCLES * t + phases[m]);
        den += w * w;
      });
      out.push([toX(t), OUT_MID - (num / den) * OUT_AMP]);
      tru.push([toX(t), OUT_MID - Math.sin(2 * Math.PI * CYCLES * t) * OUT_AMP]);
    }
    return { outPath: toPath(out), truthPath: toPath(tru) };
  }, [phases]);

  // A snippet's claimed wave, drawn in short pieces whose opacity follows the window: faint at the edges
  const lanePieces = (m: number, mid: number) => {
    const s = FRAMES[m];
    const pieces = [];
    const n = 48;
    for (let i = 0; i < n; i++) {
      const a = Math.max(s + i / n, 0);
      const b = Math.min(s + (i + 1) / n, T_MAX);
      if (b <= a) continue;
      const pts: [number, number][] = [];
      for (let j = 0; j <= 4; j++) {
        const t = a + ((b - a) * j) / 4;
        pts.push([toX(t), mid - claim(m, t) * LANE_AMP]);
      }
      pieces.push(
        <path
          key={i}
          d={toPath(pts)}
          fill="none"
          className={STROKE[m % 2]}
          strokeOpacity={0.12 + 0.88 * hann((a + b) / 2 - s)}
          strokeWidth={1.6}
        />
      );
    }
    return pieces;
  };

  const cx = toX(instant);

  return (
    <Figure>
      <Chart width={640} height={HEIGHT} label="Overlapping snippets with guessed phases, voting on one waveform">
        {/* Every snippet's window, with the four covering the instant highlighted */}
        <text x={X0 - 8} y={(STRIP.top + STRIP.bottom) / 2 + 3} textAnchor="end" className="viz-axis" style={AXIS}>
          snippets
        </text>
        {FRAMES.map((s, m) => {
          const pts: Array<[number, number] | null> = [];
          for (let i = 0; i <= 60; i++) {
            const t = s + i / 60;
            pts.push(t < 0 || t > T_MAX ? null : [toX(t), STRIP.bottom - hann(t - s) * (STRIP.bottom - STRIP.top)]);
          }
          const on = covering.includes(m);
          return (
            <path
              key={m}
              d={toPath(pts)}
              fill="none"
              className={on ? STROKE[m % 2] : "stroke-chart-hairline"}
              strokeWidth={on ? 1.8 : 1}
              strokeOpacity={on ? 1 : 0.7}
            />
          );
        })}

        {/* The four snippets covering the instant, one lane each */}
        {covering.map((m, i) => {
          const mid = LANE_TOP + LANE_H * (i + 0.5);
          return (
            <g key={m}>
              <line x1={X0} y1={mid} x2={X1} y2={mid} className="stroke-chart-hairline" strokeWidth={0.5} />
              <text x={X0 - 8} y={mid - 2} textAnchor="end" className={FILL[m % 2]} style={AXIS}>
                snippet {m + 1}
              </text>
              <text x={X0 - 8} y={mid + 9} textAnchor="end" className="viz-axis" style={AXIS}>
                say {Math.round(shares[i] * 100)}%
              </text>
              {lanePieces(m, mid)}
              <circle
                cx={cx}
                cy={mid - claims[i] * LANE_AMP}
                r={3.5}
                className={`${FILL[m % 2]} stroke-background`}
                strokeWidth={1.5}
              />
            </g>
          );
        })}

        {/* The vote: each claim sized by its say, and the weighted average */}
        <text x={VOTE.x} y={LANE_TOP + 2} textAnchor="middle" className="viz-axis" style={AXIS}>
          the vote
        </text>
        <line x1={VOTE.x} y1={VOTE.top} x2={VOTE.x} y2={VOTE.bottom} className="stroke-chart-hairline" />
        <line
          x1={VOTE.x - 24}
          y1={voteY(truth)}
          x2={VOTE.x + 24}
          y2={voteY(truth)}
          className="stroke-chart-muted"
          strokeDasharray="3 2"
          strokeWidth={1}
        />
        {covering.map((m, i) => (
          <circle
            key={m}
            cx={VOTE.x - 9 + 6 * i}
            cy={voteY(claims[i])}
            r={2 + 7 * shares[i]}
            className={FILL[m % 2]}
            fillOpacity={0.75}
          />
        ))}
        <line
          x1={VOTE.x - 24}
          y1={voteY(vote)}
          x2={VOTE.x + 24}
          y2={voteY(vote)}
          className="stroke-chart-ink"
          strokeWidth={2.2}
        />
        <text x={VOTE.x + 28} y={voteY(vote) + 3} className="fill-chart-ink" style={AXIS}>
          vote
        </text>

        {/* The glued result against the original */}
        <text x={X0 - 8} y={OUT_MID + 3} textAnchor="end" className="viz-axis" style={AXIS}>
          result
        </text>
        <line x1={X0} y1={OUT_MID} x2={X1} y2={OUT_MID} className="stroke-chart-hairline" strokeWidth={0.5} />
        <path d={truthPath} fill="none" className="stroke-chart-muted" strokeDasharray="4 3" strokeWidth={1.1} />
        <path d={outPath} fill="none" className="stroke-chart-ink" strokeWidth={2.2} />
        <circle
          cx={cx}
          cy={OUT_MID - vote * OUT_AMP}
          r={4}
          className="fill-chart-ink stroke-background"
          strokeWidth={2}
        />

        {/* The instant being voted on */}
        <line
          x1={cx}
          y1={STRIP.top - 4}
          x2={cx}
          y2={OUT.top + OUT.height}
          className="stroke-chart-ink"
          strokeOpacity={0.45}
          strokeDasharray="2 3"
        />
      </Chart>

      <Controls>
        <Slider
          label="Instant"
          value={instant}
          min={0.01}
          max={1.99}
          step={0.005}
          format={(v) => v.toFixed(2)}
          onChange={setInstant}
        />
        <Slider
          label="How wrong the phase guesses are"
          value={errorDeg}
          min={0}
          max={180}
          step={1}
          tone="series-2"
          format={(v) => `up to ${v}°`}
          onChange={setErrorDeg}
        />
        <TextButton onClick={() => setSeed((s) => s + 1)}>New guesses</TextButton>
      </Controls>
    </Figure>
  );
}
