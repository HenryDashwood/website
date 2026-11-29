"use client";

import { useEffect, useMemo, useState } from "react";

import { Axes, Chart, Controls, Figure, TextButton, toPath } from "@/components/viz";

import { BINS, decodeWav, FFT_SIZE, HOP, istft, stft, stftMagnitudes, withRandomPhase } from "./stft";

// Steps 3 and 4 of Griffin-Lim, one pass, for one moment of real speech (the "i" in "times").
// New STFT: take the STFT of the candidate waveform the vote built (shown in OverlapVote). The phases
//   change, and so do the lengths: the loudness drifts away from the spectrogram.
// Swap magnitudes: keep each new angle, reset each length to the original spectrogram's value.
// Top: this moment's spectrum, target outline against the current loudness. Bottom: the first few harmonics as
// arrows, with a dashed circle at their target length.

const SRC = "/media/research/AI/audio/representing-audio-data/kokoro-sentence.wav";
const MOMENT = 2.8; // Seconds: inside the "i" of "times", the vowel the other figures zoom into
const MAX_HZ = 4000;
const DIALS = 4;
const FLOOR_DB = 60; // Show 60 dB below this moment's loudest bin

const [LEFT, RIGHT, TOP, BOTTOM] = [44, 624, 14, 150];
const DIAL_Y = 238;
const DIAL_R = 36;
const HEIGHT = 312;
const AXIS = { fontSize: 8.5 };

interface Frame {
  re: Float64Array;
  im: Float64Array;
}

interface Run {
  sampleRate: number;
  kMax: number;
  target: Float64Array; // Target magnitude per bin, for this moment
  states: [Frame, Frame, Frame]; // The guess, after measuring, after correcting
  dials: number[]; // Bins of the strongest low harmonics
}

const slice = (re: Float32Array, im: Float32Array, k: number): Frame => ({
  re: Float64Array.from(re.subarray(0, k)),
  im: Float64Array.from(im.subarray(0, k)),
});

function runGriffinLim(samples: Float32Array, sampleRate: number): Run {
  const frame = Math.round((MOMENT * sampleRate) / HOP);
  const kMax = Math.min(BINS, Math.round((MAX_HZ * FFT_SIZE) / sampleRate) + 1);
  const target = stftMagnitudes(stft(samples));
  const guess = withRandomPhase(target, 42); // Same starting guess as the demo further down
  const measured = stft(istft(guess)); // The vote builds the candidate waveform, then a new STFT of it
  const re = measured.real[frame];
  const im = measured.imag[frame];
  const corrected: Frame = { re: new Float64Array(kMax), im: new Float64Array(kMax) };
  for (let b = 0; b < kMax; b++) {
    const mag = Math.hypot(re[b], im[b]);
    const scale = mag > 1e-10 ? target.magnitudes[frame][b] / mag : 0; // Keep the angle, reset the length
    corrected.re[b] = mag > 1e-10 ? re[b] * scale : target.magnitudes[frame][b];
    corrected.im[b] = im[b] * scale;
  }
  const states: Run["states"] = [slice(guess.real[frame], guess.imag[frame], kMax), slice(re, im, kMax), corrected];

  const t = Float64Array.from(target.magnitudes[frame].subarray(0, kMax));
  const peaks: number[] = [];
  for (let b = 2; b < Math.min(kMax - 1, Math.round((1200 * FFT_SIZE) / sampleRate)); b++) {
    if (t[b] > t[b - 1] && t[b] >= t[b + 1]) peaks.push(b);
  }
  const dials = peaks
    .toSorted((a, b) => t[b] - t[a])
    .slice(0, DIALS)
    .toSorted((a, b) => a - b);
  return { sampleRate, kMax, target: t, states, dials };
}

const magAt = (f: Frame, b: number) => Math.hypot(f.re[b], f.im[b]);

export default function MeasureCorrect() {
  const [run, setRun] = useState<Run | null>(null);
  const [step, setStep] = useState(1);

  useEffect(() => {
    let cancelled = false;
    fetch(SRC)
      .then((r) => r.arrayBuffer())
      .then((buf) => {
        const { samples, sampleRate } = decodeWav(buf);
        const result = runGriffinLim(samples, sampleRate);
        if (!cancelled) setRun(result);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const kind = (["guess", "measure", "correct"] as const)[step];

  const view = useMemo(() => {
    if (!run) return null;
    const peakDb = 20 * Math.log10(Math.max(...run.target));
    const xOf = (b: number) => LEFT + (b / (run.kMax - 1)) * (RIGHT - LEFT);
    const yOf = (m: number) => {
      const db = 20 * Math.log10(Math.max(m, 1e-9)) - peakDb;
      return BOTTOM - (Math.max(db + FLOOR_DB, 0) / FLOOR_DB) * (BOTTOM - TOP);
    };
    const state = run.states[step];
    const targetPath = toPath(Array.from(run.target, (m, b) => [xOf(b), yOf(m)]));
    const currentPts: Array<[number, number]> = Array.from({ length: run.kMax }, (_, b) => [
      xOf(b),
      yOf(magAt(state, b)),
    ]);
    const currentArea = `${toPath([[xOf(0), BOTTOM], ...currentPts, [xOf(run.kMax - 1), BOTTOM]])}Z`;

    return { xOf, targetPath, currentArea };
  }, [run, step]);

  const fill = kind === "measure" ? "fill-chart-series-2" : "fill-chart-series-1";
  const stroke = kind === "measure" ? "stroke-chart-series-2" : "stroke-chart-series-1";
  const hz = (b: number) => (run ? Math.round((b * run.sampleRate) / FFT_SIZE) : 0);

  return (
    <Figure>
      <Chart
        width={640}
        height={HEIGHT}
        label="One moment's spectrum and harmonic arrows across Griffin-Lim's measure and correct steps"
      >
        <Axes left={LEFT} top={TOP} right={RIGHT} bottom={BOTTOM} />
        {[0, 1000, 2000, 3000, 4000].map((f) => {
          const x = LEFT + (f / MAX_HZ) * (RIGHT - LEFT);
          return (
            <text key={f} x={x} y={BOTTOM + 12} textAnchor="middle" className="viz-axis" style={AXIS}>
              {f === 0 ? "0" : `${f / 1000} kHz`}
            </text>
          );
        })}
        <text x={LEFT - 6} y={TOP + 4} textAnchor="end" className="viz-axis" style={AXIS}>
          loud
        </text>
        <text x={LEFT - 6} y={BOTTOM} textAnchor="end" className="viz-axis" style={AXIS}>
          quiet
        </text>

        {view && run && (
          <>
            <path d={view.currentArea} className={fill} fillOpacity={0.35} />
            <path d={view.targetPath} fill="none" className="stroke-chart-ink" strokeWidth={1.1} />
            {run.dials.map((b, i) => (
              <text key={b} x={view.xOf(b)} y={TOP - 3} textAnchor="middle" className="viz-axis" style={AXIS}>
                {i + 1}
              </text>
            ))}

            {run.dials.map((b, i) => {
              const cx = LEFT + ((i + 0.5) / DIALS) * (RIGHT - LEFT);
              const scale = DIAL_R / run.target[b]; // Dashed circle = target length, the same size on every dial
              const now = run.states[step];
              const before = step > 0 ? run.states[step - 1] : null;
              const tip = (f: Frame) => [cx + f.re[b] * scale, DIAL_Y - f.im[b] * scale] as const;
              const [x1, y1] = tip(now);
              const ratio = magAt(now, b) / run.target[b];
              return (
                <g key={b}>
                  <circle
                    cx={cx}
                    cy={DIAL_Y}
                    r={DIAL_R}
                    fill="none"
                    className="stroke-chart-ink"
                    strokeOpacity={0.5}
                    strokeDasharray="3 3"
                  />
                  <circle cx={cx} cy={DIAL_Y} r={1.5} className="fill-chart-ink" />
                  {before && (
                    <line
                      x1={cx}
                      y1={DIAL_Y}
                      x2={tip(before)[0]}
                      y2={tip(before)[1]}
                      className="stroke-chart-hairline"
                      strokeWidth={2}
                    />
                  )}
                  <line x1={cx} y1={DIAL_Y} x2={x1} y2={y1} className={stroke} strokeWidth={2.4} />
                  <circle cx={x1} cy={y1} r={3} className={fill} />
                  <text x={cx} y={DIAL_Y + DIAL_R + 16} textAnchor="middle" className="viz-axis" style={AXIS}>
                    {i + 1} · {hz(b)} Hz
                  </text>
                  <text
                    x={cx}
                    y={DIAL_Y + DIAL_R + 28}
                    textAnchor="middle"
                    className={kind === "measure" ? "fill-chart-series-2" : "viz-axis"}
                    style={AXIS}
                  >
                    {Math.round(ratio * 100)}% of target length
                  </text>
                </g>
              );
            })}
          </>
        )}
        {!run && (
          <text x={(LEFT + RIGHT) / 2} y={(TOP + BOTTOM) / 2} textAnchor="middle" className="viz-axis" style={AXIS}>
            loading…
          </text>
        )}
      </Chart>

      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 font-mallory-book text-[11px] text-chart-muted">
        <span className="text-chart-ink">— the original spectrogram</span>
        <span className={kind === "measure" ? "text-chart-series-2" : "text-chart-series-1"}>
          ■ {kind === "measure" ? "new STFT of the candidate waveform" : "magnitudes from the original spectrogram"}
        </span>
        <span>grey arrow: before this step</span>
      </div>

      <Controls>
        {(["Random phases", "New STFT", "Swap magnitudes back"] as const).map((label, i) => (
          <TextButton key={label} active={step === i} onClick={() => setStep(i)}>
            {label}
          </TextButton>
        ))}
      </Controls>
    </Figure>
  );
}
