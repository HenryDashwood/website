"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import { Axes, Chart, Controls, Figure, Slider, TextButton, toPath } from "@/components/viz";

import {
  BINS,
  type ComplexFrames,
  decodeWav,
  encodeWav,
  FFT_SIZE,
  HOP,
  istft,
  melRoundTrip,
  spectralError,
  stft,
  type StftMagnitudes,
  stftMagnitudes,
  withRandomPhase,
} from "./stft";

// Griffin-Lim, step by step, all views kept in sync by one slider through 32 iterations:
// - Real data for one moment of speech (the "i" in "times"): the target spectrogram, this moment's spectrum, and four
//   of its harmonics as arrows. "New STFT" steps show the candidate waveform measured back into spectra: the arrows
//   turn and their lengths drift. "Swap magnitudes back" steps animate a lookup: this moment's column lifts out of the
//   spectrogram onto the spectrum, the harmonics' values drop to their dials, and every length is reset.
// - The geometric picture: the curve is every grid with the target magnitudes, the line every grid that comes from a
//   real waveform, and each step jumps to the nearest point on the other one. This part is a cartoon of a space with
//   hundreds of thousands of dimensions, not computed from the data.
// - The whole clip: how far the candidate's spectrogram is from the original's at each iteration, 30 ms of its
//   waveform against the original, and the candidate itself to listen to.
// A toggle switches the target between the full linear spectrogram and an 80-band mel spectrogram stretched back out
// to 513 bins, as a text-to-speech model would supply it.

const SRC = "/media/research/AI/audio/representing-audio-data/kokoro-sentence.wav";
const MOMENT = 2.8; // Seconds: inside the "i" of "times", the vowel the other figures zoom into
const ZOOM = { start: 2.79, length: 0.03 }; // Seconds of waveform shown in the zoom
const MAX_HZ = 1500; // Spectrum and spectrogram range: low enough that the harmonics stand apart
const ITERS = 32;
const STEPS = ITERS * 3; // Each iteration: the vote (inverse STFT), a new STFT, then a magnitude swap
const DIALS = 4;
const FLOOR_DB = 60; // Show 60 dB below the loudest value
const ANIM_MS = 3600;

// Layout: the code and a small progress panel side by side, then one stage that shows whichever view the step
// is about: the candidate waveform for the vote, or the spectra (spectrogram, spectrum, dials) for the STFT and swap.
const STAGE_H = 230;
const SG = { left: 30, right: 168, top: 16, bottom: 196 }; // Target spectrogram (stage)
const [LEFT, RIGHT, TOP, BOTTOM] = [214, 446, 16, 196]; // This moment's spectrum (stage)
const DIAL_R = 28;
const DIAL_POS: Array<[number, number]> = [
  [512, 58],
  [598, 58],
  [512, 160],
  [598, 160],
];
const WAVE = { left: 40, right: 624, top: 24, bottom: 200 }; // 30 ms of waveform (stage)
const PROGRESS = { width: 260, height: 280 }; // The progress panel, as tall as the code beside it
const ERR = { left: 30, right: 222, top: 186, bottom: 256 }; // Mismatch over iterations (progress panel)
const AXIS = { fontSize: 8.5 };

// The loop as Python (from the Griffin-Lim notebook); each slider step highlights the line it runs
const CODE = [
  "n_fft, hop = 1024, 256",
  "X_true = stft(audio, n_fft, hop)",
  "A = np.abs(X_true)",
  "",
  "def griffin_lim(A, length, n_iter, seed=0):",
  "    rng = np.random.default_rng(seed)",
  "    X = A * np.exp(2j * np.pi * rng.random(A.shape))",
  "    for _ in range(n_iter):",
  "        y = istft(X, length, n_fft, hop)",
  "        P = stft(y, n_fft, hop)",
  "        X = A * np.exp(1j * np.angle(P))",
  "    return istft(X, length, n_fft, hop)",
];

// The geometric cartoon, in its own coordinates, then placed in the progress panel at SCALE
const [GW, GH] = [310, 234];
const [GCX, GCY, GR] = [-177, 450, 500]; // The magnitudes curve: a big circle, centre off the edge
const LINE_Y = 40; // The consistent line
const SCALE = 0.58;
const [ZX, ZY] = [40, 18];
const zx = (x: number) => ZX + x * SCALE;
const zy = (y: number) => ZY + y * SCALE;
// Server and browser can disagree in the last float digit of trig results, which breaks hydration
const round2 = (v: number) => Math.round(v * 100) / 100;
const CROSS_X = round2(GCX + Math.sqrt(GR * GR - (GCY - LINE_Y) ** 2));

// The zigzag: from a point on the curve, drop straight onto the line, then back along the radius to the curve
const PATH: Array<[number, number]> = (() => {
  const start = 0.489; // An arbitrary random-phase starting point, below and right of the crossing
  const pts: Array<[number, number]> = [[GCX + GR * Math.cos(start), GCY - GR * Math.sin(start)]];
  for (let i = 0; i < ITERS; i++) {
    const [x] = pts[pts.length - 1];
    pts.push([x, LINE_Y]);
    const [dx, dy] = [x - GCX, LINE_Y - GCY];
    const d = Math.hypot(dx, dy);
    pts.push([GCX + (dx / d) * GR, GCY + (dy / d) * GR]);
  }
  return pts.map(([x, y]) => [round2(x), round2(y)]);
})();

type Source = "linear" | "mel";

interface Frame {
  re: Float64Array;
  im: Float64Array;
}

// One Griffin-Lim run from one target spectrogram
interface SourceRun {
  spectrogram: Float32Array[]; // Target magnitudes, every frame, bins up to MAX_HZ
  target: Float64Array; // Target magnitude per bin, for this moment
  states: Frame[]; // This moment, at every step: the guess, then new STFT / swapped back for each iteration
  waves: Float32Array[]; // The candidate waveform built at the start of each iteration
  errors: number[]; // Each candidate's mismatch against the original spectrogram
  image: string | null;
}

interface Base {
  samples: Float32Array;
  sampleRate: number;
  kMax: number;
  frame: number;
  linear: StftMagnitudes;
  dials: number[]; // Bins of the strongest low harmonics in the original
}

const slice = (re: Float32Array, im: Float32Array, k: number): Frame => ({
  re: Float64Array.from(re.subarray(0, k)),
  im: Float64Array.from(im.subarray(0, k)),
});

function runSource(base: Base, target: StftMagnitudes): SourceRun {
  const { frame, kMax } = base;
  let current: ComplexFrames = withRandomPhase(target, 42);
  const states: Frame[] = [slice(current.real[frame], current.imag[frame], kMax)];
  const waves: Float32Array[] = [];
  const errors: number[] = [];

  for (let i = 0; i < ITERS; i++) {
    const candidate = istft(current); // The vote builds a new candidate waveform...
    const measured = stft(candidate); // ...then a new STFT of it
    waves.push(candidate);
    errors.push(spectralError(base.linear.magnitudes, measured));
    states.push(slice(measured.real[frame], measured.imag[frame], kMax));
    const real: Float32Array[] = [];
    const imag: Float32Array[] = [];
    measured.real.forEach((r, f) => {
      const outRe = new Float32Array(BINS);
      const outIm = new Float32Array(BINS);
      for (let b = 0; b < BINS; b++) {
        const mag = Math.hypot(r[b], measured.imag[f][b]);
        const scale = mag > 1e-10 ? target.magnitudes[f][b] / mag : 0; // Keep the angle, reset the length
        outRe[b] = mag > 1e-10 ? r[b] * scale : target.magnitudes[f][b];
        outIm[b] = measured.imag[f][b] * scale;
      }
      real.push(outRe);
      imag.push(outIm);
    });
    current = { real, imag, length: base.samples.length };
    states.push(slice(current.real[frame], current.imag[frame], kMax));
  }

  const spectrogram = target.magnitudes.map((m) => m.slice(0, kMax));
  return {
    spectrogram,
    target: Float64Array.from(target.magnitudes[frame].subarray(0, kMax)),
    states,
    waves,
    errors,
    image: spectrogramImage(spectrogram, kMax),
  };
}

function prepare(samples: Float32Array, sampleRate: number): Base {
  const frame = Math.round((MOMENT * sampleRate) / HOP);
  const kMax = Math.round((MAX_HZ * FFT_SIZE) / sampleRate) + 1;
  const linear = stftMagnitudes(stft(samples));
  const t = linear.magnitudes[frame];
  const peaks: number[] = [];
  for (let b = 2; b < Math.min(kMax - 1, Math.round((1200 * FFT_SIZE) / sampleRate)); b++) {
    if (t[b] > t[b - 1] && t[b] >= t[b + 1]) peaks.push(b);
  }
  const dials = peaks
    .toSorted((a, b) => t[b] - t[a])
    .slice(0, DIALS)
    .toSorted((a, b) => a - b);
  return { samples, sampleRate, kMax, frame, linear, dials };
}

const magAt = (f: Frame, b: number) => Math.hypot(f.re[b], f.im[b]);
const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);
const ease = (v: number) => v * v * (3 - 2 * v); // Smoothstep: slow in, slow out
const phase = (p: number, from: number, to: number) => ease(clamp01((p - from) / (to - from)));

// Draws a spectrogram once into an image, using loudness as an alpha mask so the colour can change live
function spectrogramImage(spectrogram: Float32Array[], kMax: number): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = spectrogram.length;
  canvas.height = kMax;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "white";
  let peak = 0;
  for (const col of spectrogram) for (const v of col) peak = Math.max(peak, v);
  const peakDb = 20 * Math.log10(peak);
  spectrogram.forEach((col, f) => {
    for (let b = 0; b < kMax; b++) {
      ctx.globalAlpha = clamp01((20 * Math.log10(Math.max(col[b], 1e-9)) - peakDb + FLOOR_DB) / FLOOR_DB);
      ctx.fillRect(f, kMax - 1 - b, 1, 1);
    }
  });
  return canvas.toDataURL();
}

export default function GriffinLimSteps() {
  const maskId = useId();
  const [base, setBase] = useState<Base | null>(null);
  const [runs, setRuns] = useState<Partial<Record<Source, SourceRun>>>({});
  const [source, setSource] = useState<Source>("linear");
  const [step, setStep] = useState(1);
  const [playing, setPlaying] = useState(0); // Bumped to start the lookup animation; 0 means none
  const [progress, setProgress] = useState(1); // 0 -> 1 through the lookup animation
  const [listening, setListening] = useState<"original" | "candidate" | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const blobUrl = useRef<string | null>(null);

  // Load the recording, run Griffin-Lim on the linear spectrogram, then (after a paint) on the mel one
  useEffect(() => {
    let live = true;
    let melTimer: ReturnType<typeof setTimeout> | undefined;
    fetch(SRC)
      .then((r) => r.arrayBuffer())
      .then((buf) => {
        if (!live) return;
        const { samples, sampleRate } = decodeWav(buf);
        const b = prepare(samples, sampleRate);
        const linear = runSource(b, b.linear);
        setBase(b);
        setRuns({ linear });
        melTimer = setTimeout(() => {
          if (!live) return;
          const mel = runSource(b, melRoundTrip(b.linear, sampleRate, 80));
          setRuns((r) => ({ ...r, mel }));
        }, 50);
      })
      .catch(() => {});
    return () => {
      live = false;
      clearTimeout(melTimer);
      if (blobUrl.current) URL.revokeObjectURL(blobUrl.current);
    };
  }, []);

  // Advance the lookup animation frame by frame while it plays
  useEffect(() => {
    if (playing === 0) return;
    let raf = 0;
    let start = -1;
    const tick = (now: number) => {
      if (start < 0) start = now;
      const p = Math.min((now - start) / ANIM_MS, 1);
      setProgress(p);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const run = runs[source] ?? null;
  const iteration = Math.ceil(step / 3); // 0 at the start, before any waveform has been built
  const kind = step === 0 ? "guess" : step % 3 === 1 ? "vote" : step % 3 === 2 ? "measure" : "swap";
  // Where this step sits in the per-step data (run.states and the cartoon's PATH): the guess, then for iteration k the
  // grid after its new STFT at 2k - 1 and after its swap at 2k. The vote doesn't change the grid, so it shows 2k - 2.
  const at = step === 0 ? 0 : 2 * iteration - (kind === "vote" ? 2 : kind === "measure" ? 1 : 0);

  // Play the original, or the candidate built at the start of `iter` from `src`'s run
  const listen = (track: "original" | "candidate", iter = iteration, src = source) => {
    const el = audioRef.current;
    const r = runs[src];
    if (!el || !base) return;
    if (track === "candidate" && (!r || iter < 1)) return;
    if (blobUrl.current) URL.revokeObjectURL(blobUrl.current);
    blobUrl.current =
      track === "candidate" && r
        ? URL.createObjectURL(new Blob([encodeWav(r.waves[iter - 1], base.sampleRate)], { type: "audio/wav" }))
        : null;
    el.src = blobUrl.current ?? SRC;
    void el.play().catch(() => {});
    setListening(track);
  };
  const toggleListen = (track: "original" | "candidate") => {
    if (listening === track) {
      audioRef.current?.pause();
      setListening(null);
    } else listen(track);
  };

  // Arriving at a swap step starts the lookup; reduced motion jumps straight to the end
  const show = (s: number) => {
    setStep(s);
    const animate = s > 0 && s % 3 === 0 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setProgress(animate ? 0 : 1);
    setPlaying((n) => (animate ? n + 1 : 0));
    // Keep listening to the candidate as it changes
    const next = Math.ceil(s / 3);
    if (listening === "candidate" && next !== iteration) {
      if (next < 1) {
        audioRef.current?.pause();
        setListening(null);
      } else listen("candidate", next);
    }
  };

  const switchSource = (next: Source) => {
    setSource(next);
    if (listening === "candidate") listen("candidate", iteration, next);
  };

  const voting = kind === "vote";
  const measured = voting ? iteration - 1 : iteration; // The latest candidate whose STFT has been taken
  const measuring = kind === "measure";
  const swapping = kind === "swap";
  // The lookup, in four beats: the column lights up; the whole column lifts out of the spectrogram and lands on the
  // spectrum as its outline (low frequencies first); the four harmonics' values drop from it to their dials; then
  // every length moves to its looked-up value (and the cartoon's point moves back onto the curve).
  const highlight = swapping ? phase(progress, 0, 0.12) : 0;
  const lift = (b: number, k: number) => phase(progress, 0.12 + 0.12 * (b / k), 0.4 + 0.12 * (b / k));
  const fly = (i: number) => phase(progress, 0.55 + 0.05 * i, 0.75 + 0.05 * i);
  const grow = swapping ? phase(progress, 0.8, 1) : 1;
  // The target outline: hidden on the STFT steps; on a swap it appears as the lifted column lands
  const outline = measuring ? 0 : swapping ? phase(progress, 0.4, 0.52) : 1;

  // The magnitude shown for bin b: during a swap, part-way from the measured length to the target length
  const shownMag = (b: number) => {
    if (!run) return 0;
    if (!swapping) return magAt(run.states[at], b);
    const from = magAt(run.states[at - 1], b);
    return from + (run.target[b] - from) * grow;
  };

  const xSg = (f: number) => (run ? SG.left + (f / (run.spectrogram.length - 1)) * (SG.right - SG.left) : 0);
  const ySg = (b: number) => (base ? SG.bottom - (b / (base.kMax - 1)) * (SG.bottom - SG.top) : 0);

  const spectrum = useMemo(() => {
    if (!run || !base) return null;
    const peakDb = 20 * Math.log10(Math.max(...run.target));
    const xOf = (b: number) => LEFT + (b / (base.kMax - 1)) * (RIGHT - LEFT);
    const dbOf = (m: number) => 20 * Math.log10(Math.max(m, 1e-9)) - peakDb; // 0 at this moment's loudest bin
    const yOf = (m: number) => BOTTOM - (Math.max(dbOf(m) + FLOOR_DB, 0) / FLOOR_DB) * (BOTTOM - TOP);
    return { xOf, yOf, dbOf, targetPath: toPath(Array.from(run.target, (m, b) => [xOf(b), yOf(m)])) };
  }, [run, base]);

  const areaPath = (() => {
    if (!run || !spectrum || !base) return "";
    const pts = Array.from(
      { length: base.kMax },
      (_, b) => [spectrum.xOf(b), spectrum.yOf(shownMag(b))] as [number, number]
    );
    return `${toPath([[spectrum.xOf(0), BOTTOM], ...pts, [spectrum.xOf(base.kMax - 1), BOTTOM]])}Z`;
  })();

  // Mismatch over iterations, for both sources
  const maxError = Math.max(0.6, runs.linear?.errors[0] ?? 0, runs.mel?.errors[0] ?? 0);
  const errX = (k: number) => ERR.left + ((k - 1) / (ITERS - 1)) * (ERR.right - ERR.left);
  const errY = (e: number) => ERR.bottom - (e / maxError) * (ERR.bottom - ERR.top);
  const errPath = (r?: SourceRun) => (r ? toPath(r.errors.map((e, i) => [errX(i + 1), errY(e)])) : "");

  // 30 ms of the waveform: the current candidate against the original
  const wave = useMemo(() => {
    if (!base) return null;
    const from = Math.round(ZOOM.start * base.sampleRate);
    const count = Math.round(ZOOM.length * base.sampleRate);
    const peak = Math.max(...base.samples.subarray(from, from + count).map(Math.abs));
    const mid = (WAVE.top + WAVE.bottom) / 2;
    return (y: Float32Array) =>
      toPath(
        Array.from(y.subarray(from, from + count), (v, i) => [
          WAVE.left + (i / (count - 1)) * (WAVE.right - WAVE.left),
          mid - (v / peak) * ((WAVE.bottom - WAVE.top) / 2 - 4),
        ])
      );
  }, [base]);

  const hz = (b: number) => (base ? Math.round((b * base.sampleRate) / FFT_SIZE) : 0);
  // Measured colour fades into the target colour as the lengths are swapped back
  const blueAmount = measuring ? 0 : swapping ? grow : 1; // The guess and the vote still hold the target lengths

  // The cartoon's current point: during a swap it travels back along the radius as the lengths are reset
  const [px, py] = (() => {
    if (!swapping) return PATH[at];
    const [[ax, ay], [bx, by]] = [PATH[at - 1], PATH[at]];
    return [ax + (bx - ax) * grow, ay + (by - ay) * grow];
  })();
  const trail = [...PATH.slice(0, swapping ? at : at + 1), [px, py] as [number, number]];
  const targetName = source === "linear" ? "original spectrogram" : "mel spectrogram, stretched back";

  const spectraOpacity = voting ? 0 : 1;
  const fade = { transition: "opacity 300ms ease" };

  return (
    <Figure>
      <audio ref={audioRef} preload="none" onEnded={() => setListening(null)} />

      {/* Context: the code being run, and where the loop has got to overall */}
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_260px] sm:items-start">
        <div
          role="code"
          className="w-0 min-w-full overflow-x-auto rounded-sm border border-chart-hairline/50 py-2 font-code text-[11px] leading-[22px] text-chart-ink"
        >
          {CODE.map((line, i) => (
            <div
              key={i}
              className={`border-l-2 px-3 whitespace-pre transition-[background-color,border-color] ${
                i === { guess: 6, vote: 8, measure: 9, swap: 10 }[kind]
                  ? "border-nav-background bg-nav-background/25"
                  : i === 2 && swapping // The swap looks its magnitudes up in A
                    ? "border-nav-background/40 bg-nav-background/10"
                    : "border-transparent"
              }`}
            >
              {line || " "}
            </div>
          ))}
        </div>

        <div className="mx-auto w-full max-w-[260px]">
          <Chart
            width={PROGRESS.width}
            height={PROGRESS.height}
            label="Progress: the zigzag between consistent grids and grids with the right magnitudes, and the mismatch with the original spectrogram over iterations"
          >
            <defs>
              <clipPath id="griffin-lim-steps-clip">
                <rect x={zx(0)} y={zy(0)} width={GW * SCALE} height={GH * SCALE} />
              </clipPath>
            </defs>
            <text x={0} y={10} className="viz-axis" style={AXIS}>
              {iteration === 0 ? "before the first iteration" : `iteration ${iteration} of ${ITERS}`}
            </text>

            {/* The geometric picture, in grey: it moves a little each step */}
            <g clipPath="url(#griffin-lim-steps-clip)">
              <circle
                cx={zx(GCX)}
                cy={zy(GCY)}
                r={GR * SCALE}
                fill="none"
                className="stroke-chart-muted"
                strokeWidth={1.2}
              />
              <line
                x1={zx(0)}
                y1={zy(LINE_Y)}
                x2={zx(GW)}
                y2={zy(LINE_Y)}
                className="stroke-chart-muted"
                strokeWidth={1.2}
              />
            </g>
            <text x={zx(GW)} y={zy(LINE_Y) - 4} textAnchor="end" className="viz-axis" style={AXIS}>
              consistent
            </text>
            <text x={zx(250)} y={zy(205)} textAnchor="end" className="viz-axis" style={AXIS}>
              right magnitudes
            </text>
            {trail.slice(1).map(([x, y], i) => {
              const [x0, y0] = trail[i];
              return (
                <line
                  key={i}
                  x1={zx(x0)}
                  y1={zy(y0)}
                  x2={zx(x)}
                  y2={zy(y)}
                  className="stroke-chart-muted"
                  strokeOpacity={i === trail.length - 2 ? 1 : 0.5}
                  strokeWidth={1}
                />
              );
            })}
            <circle cx={zx(CROSS_X)} cy={zy(LINE_Y)} r={3} fill="none" className="stroke-chart-muted" />
            <circle cx={zx(px)} cy={zy(py)} r={3.5} className="fill-chart-ink" />

            {/* Mismatch with the original spectrogram, as a sparkline */}
            <Axes left={ERR.left} top={ERR.top} right={ERR.right} bottom={ERR.bottom} />
            {[0, 0.5].map((e) => (
              <text key={e} x={ERR.left - 4} y={errY(e) + 3} textAnchor="end" className="viz-axis" style={AXIS}>
                {e * 100}%
              </text>
            ))}
            {[1, ITERS].map((k) => (
              <text key={k} x={errX(k)} y={ERR.bottom + 11} textAnchor="middle" className="viz-axis" style={AXIS}>
                {k}
              </text>
            ))}
            <text x={0} y={ERR.top - 8} className="viz-axis" style={AXIS}>
              mismatch with the original
            </text>
            {(["mel", "linear"] as const).map((s) =>
              runs[s] ? (
                <path
                  key={s}
                  d={errPath(runs[s])}
                  fill="none"
                  className="stroke-chart-muted"
                  strokeOpacity={s === source ? 1 : 0.35}
                  strokeDasharray={s === "mel" ? "3 2" : undefined}
                  strokeWidth={1.2}
                />
              ) : null
            )}
            {run && measured >= 1 && (
              <>
                <circle cx={errX(measured)} cy={errY(run.errors[measured - 1])} r={3.5} className="fill-chart-ink" />
                <text x={ERR.right + 4} y={errY(run.errors[measured - 1]) + 3} className="fill-chart-ink" style={AXIS}>
                  {Math.round(run.errors[measured - 1] * 100)}%
                </text>
              </>
            )}
          </Chart>
        </div>
      </div>

      {/* The stage: one view at a time, chosen by what this step changes */}
      <div className="mt-4">
        <Chart
          width={640}
          height={STAGE_H}
          label={
            voting
              ? "The new candidate waveform built by the vote, against the original, 30 ms of the i in times"
              : "The target spectrogram, this moment's spectrum and four of its harmonics as arrows"
          }
        >
          {/* Waveform view: the vote's output */}
          <g style={{ ...fade, opacity: 1 - spectraOpacity }} aria-hidden={!voting}>
            <line
              x1={WAVE.left}
              y1={(WAVE.top + WAVE.bottom) / 2}
              x2={WAVE.right}
              y2={(WAVE.top + WAVE.bottom) / 2}
              className="stroke-chart-hairline"
              strokeWidth={0.5}
            />
            {wave && base && (
              <path d={wave(base.samples)} fill="none" className="stroke-chart-muted" strokeDasharray="3 2" />
            )}
            {wave && run && iteration >= 1 && (
              <path d={wave(run.waves[iteration - 1])} fill="none" className="stroke-chart-series-2" strokeWidth={2} />
            )}
            <text x={WAVE.left} y={WAVE.bottom + 18} className="viz-axis" style={AXIS}>
              30 ms of the “i” in “times”
            </text>
          </g>

          {/* Spectra view: the measurement and the swap */}
          <g style={{ ...fade, opacity: spectraOpacity }} aria-hidden={voting}>
            {/* The target spectrogram only takes part in the swap, so it's faint otherwise */}
            <g style={{ ...fade, opacity: swapping ? 1 : 0.2 }}>
              {run?.image && (
                <>
                  <mask id={maskId}>
                    <image
                      href={run.image}
                      x={SG.left}
                      y={SG.top}
                      width={SG.right - SG.left}
                      height={SG.bottom - SG.top}
                      preserveAspectRatio="none"
                    />
                  </mask>
                  <rect
                    x={SG.left}
                    y={SG.top}
                    width={SG.right - SG.left}
                    height={SG.bottom - SG.top}
                    mask={`url(#${maskId})`}
                    className="fill-chart-series-1"
                  />
                </>
              )}
              <Axes left={SG.left} top={SG.top} right={SG.right} bottom={SG.bottom} />
              <text
                x={(SG.left + SG.right) / 2}
                y={SG.bottom + 12}
                textAnchor="middle"
                className="viz-axis"
                style={AXIS}
              >
                {targetName}
              </text>
              <text x={SG.left - 4} y={SG.top + 4} textAnchor="end" className="viz-axis" style={AXIS}>
                {MAX_HZ / 1000}k
              </text>
              <text x={SG.left - 4} y={SG.bottom} textAnchor="end" className="viz-axis" style={AXIS}>
                0
              </text>
              {run && base && (
                <rect
                  x={xSg(base.frame) - 2}
                  y={SG.top}
                  width={4}
                  height={SG.bottom - SG.top}
                  fill="none"
                  className="stroke-chart-ink"
                  strokeOpacity={0.35 + 0.65 * highlight}
                  strokeWidth={1 + highlight}
                />
              )}
            </g>

            {/* This moment's spectrum */}
            <Axes left={LEFT} top={TOP} right={RIGHT} bottom={BOTTOM} />
            {[0, 500, 1000, 1500].map((f) => (
              <text
                key={f}
                x={LEFT + (f / MAX_HZ) * (RIGHT - LEFT)}
                y={BOTTOM + 12}
                textAnchor="middle"
                className="viz-axis"
                style={AXIS}
              >
                {f === 0 ? "0" : f < 1000 ? `${f} Hz` : `${f / 1000} kHz`}
              </text>
            ))}
            <text x={LEFT - 6} y={TOP + 4} textAnchor="end" className="viz-axis" style={AXIS}>
              loud
            </text>
            <text x={LEFT - 6} y={BOTTOM} textAnchor="end" className="viz-axis" style={AXIS}>
              quiet
            </text>

            {run && spectrum && base && (
              <>
                <path d={areaPath} className="fill-chart-series-2" fillOpacity={0.35 * (1 - blueAmount)} />
                <path d={areaPath} className="fill-chart-series-1" fillOpacity={0.35 * blueAmount} />
                {outline > 0 && (
                  <path
                    d={spectrum.targetPath}
                    fill="none"
                    className="stroke-chart-ink"
                    strokeOpacity={outline}
                    strokeWidth={1.1}
                  />
                )}
                {base.dials.map((b, i) => {
                  const [x, y] = [spectrum.xOf(b), spectrum.yOf(shownMag(b))]; // On the peak as currently shown
                  return (
                    <g key={b}>
                      <circle cx={x} cy={y} r={3.5} className="fill-background stroke-chart-ink" strokeWidth={1.4} />
                      <text x={x} y={y - 7} textAnchor="middle" className="fill-chart-ink" style={AXIS}>
                        {i + 1}
                      </text>
                    </g>
                  );
                })}

                {/* Harmonic arrows */}
                {base.dials.map((b, i) => {
                  const [cx, cy] = DIAL_POS[i];
                  const scale = DIAL_R / run.target[b]; // Dashed circle = target length, the same size on every dial
                  const now = run.states[at];
                  const angle = Math.atan2(now.im[b], now.re[b]);
                  const len = shownMag(b) * scale;
                  const [x1, y1] = [cx + len * Math.cos(angle), cy - len * Math.sin(angle)];
                  const before = measuring || swapping ? run.states[at - 1] : null; // The vote leaves the grid alone
                  const arrived = swapping && fly(i) >= 1 ? 1 - grow * 0.6 : 0;
                  const blue = blueAmount > 0.5;
                  return (
                    <g key={b}>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={DIAL_R}
                        fill="none"
                        className={arrived > 0 ? "stroke-chart-series-1" : "stroke-chart-ink"}
                        strokeOpacity={0.5 + 0.5 * arrived}
                        strokeWidth={1 + arrived}
                        strokeDasharray="3 3"
                      />
                      <circle cx={cx} cy={cy} r={1.5} className="fill-chart-ink" />
                      {before && (
                        <line
                          x1={cx}
                          y1={cy}
                          x2={cx + magAt(before, b) * scale * Math.cos(Math.atan2(before.im[b], before.re[b]))}
                          y2={cy - magAt(before, b) * scale * Math.sin(Math.atan2(before.im[b], before.re[b]))}
                          className="stroke-chart-hairline"
                          strokeWidth={2}
                        />
                      )}
                      <line
                        x1={cx}
                        y1={cy}
                        x2={x1}
                        y2={y1}
                        className={blue ? "stroke-chart-series-1" : "stroke-chart-series-2"}
                        strokeWidth={2.4}
                      />
                      <circle cx={x1} cy={y1} r={3} className={blue ? "fill-chart-series-1" : "fill-chart-series-2"} />
                      <text x={cx} y={cy + DIAL_R + 12} textAnchor="middle" className="viz-axis" style={AXIS}>
                        {i + 1} · {hz(b)} Hz
                      </text>
                      <text
                        x={cx}
                        y={cy + DIAL_R + 23}
                        textAnchor="middle"
                        className={measuring ? "fill-chart-series-2" : "viz-axis"}
                        style={AXIS}
                      >
                        {Math.round((shownMag(b) / run.target[b]) * 100)}%
                      </text>
                    </g>
                  );
                })}

                {/* The whole column, lifted out of the spectrogram and laid onto the spectrum as its outline */}
                {swapping && progress < 1 && (
                  <path
                    d={toPath(
                      Array.from({ length: base.kMax }, (_, b) => {
                        const t = lift(b, base.kMax);
                        // On the spectrogram: the column as a thin vertical trace that bulges right where it's loud
                        const loud = clamp01((spectrum.dbOf(run.target[b]) + FLOOR_DB) / FLOOR_DB);
                        const [x0, y0] = [xSg(base.frame) + 2 + loud * 22, ySg(b)];
                        const [x1, y1] = [spectrum.xOf(b), spectrum.yOf(run.target[b])];
                        return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
                      })
                    )}
                    fill="none"
                    className="stroke-chart-series-1"
                    strokeWidth={1.8}
                    strokeOpacity={highlight * (1 - phase(progress, 0.85, 1))}
                  />
                )}

                {/* The four harmonics' looked-up values, dropping from the outline to their dials */}
                {swapping &&
                  base.dials.map((b, i) => {
                    const t = fly(i);
                    if (t <= 0 || t >= 1) return null;
                    const [x0, y0] = [spectrum.xOf(b), spectrum.yOf(run.target[b])];
                    const [x2, y2] = [DIAL_POS[i][0], DIAL_POS[i][1] - DIAL_R];
                    const [xc, yc] = [(x0 + x2) / 2, Math.min(y0, y2) - 16]; // Control point: a small hop
                    const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * xc + t ** 2 * x2;
                    const y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * yc + t ** 2 * y2;
                    return <circle key={b} cx={x} cy={y} r={4.5} className="fill-chart-series-1 stroke-background" />;
                  })}
              </>
            )}
          </g>

          {!run && (
            <text x={320} y={STAGE_H / 2} textAnchor="middle" className="viz-axis" style={AXIS}>
              {source === "mel" ? "running Griffin-Lim on the mel spectrogram…" : "loading…"}
            </text>
          )}
        </Chart>
      </div>

      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 font-mallory-book text-[11px] text-chart-muted">
        {voting ? (
          <>
            <span className="text-chart-series-2">— candidate waveform, iteration {iteration}</span>
            <span>- - original</span>
          </>
        ) : (
          <>
            {outline > 0 && <span className="text-chart-ink">— magnitudes in the {targetName}</span>}
            <span className={blueAmount > 0.5 ? "text-chart-series-1" : "text-chart-series-2"}>
              ■ {blueAmount > 0.5 ? `magnitudes from the ${targetName}` : "new STFT of the candidate waveform"}
            </span>
            <span>grey arrow: before this step</span>
          </>
        )}
      </div>

      <Controls>
        <Slider
          label="Step through the loop"
          value={step}
          min={0}
          max={STEPS}
          step={1}
          tone={measuring ? "series-2" : "series-1"}
          ticks
          majorTicksEvery={3}
          format={(v) =>
            v === 0
              ? "Start · random phases"
              : `Iter ${Math.ceil(v / 3)} · ${["swap magnitudes back", "inverse STFT (the vote)", "new STFT"][v % 3]}`
          }
          onChange={show}
        />
        <span className="flex gap-4">
          <TextButton disabled={step === 0} onClick={() => show(step - 1)}>
            ← Previous
          </TextButton>
          <TextButton disabled={step === STEPS} onClick={() => show(step + 1)}>
            Next →
          </TextButton>
        </span>
      </Controls>
      <Controls className="mt-2">
        <span>Target:</span>
        <TextButton active={source === "linear"} onClick={() => switchSource("linear")}>
          Linear spectrogram
        </TextButton>
        <TextButton active={source === "mel"} onClick={() => switchSource("mel")}>
          Mel spectrogram
        </TextButton>
        <span className="ml-auto">Listen:</span>
        <TextButton active={listening === "original"} onClick={() => toggleListen("original")}>
          {listening === "original" ? "❚❚" : "▶"} Original
        </TextButton>
        <TextButton
          active={listening === "candidate"}
          disabled={iteration < 1}
          onClick={() => toggleListen("candidate")}
        >
          {listening === "candidate" ? "❚❚" : "▶"} Candidate
        </TextButton>
      </Controls>
    </Figure>
  );
}
