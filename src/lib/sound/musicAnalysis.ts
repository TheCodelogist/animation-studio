// Mono analysis at 22.05 kHz. Keep the beat detector sensitive to the size of
// a hit, but use changes in log power for speech/music onset counts.
import { DENSITY, inTarget, musicTarget, VOICE_PACE_WARNING } from "./musicDensity";

export const ANALYSIS_RATE = 22050;
export const HOP = 256 / ANALYSIS_RATE;
// For an impulse the steepest rise of a Hann window is a quarter window
// before its centre. A frame difference samples that slope half a hop later.
export const FLUX_OFFSET = 0.5;
export const wrap = (t: number, period: number) => t - Math.round(t / period) * period;

export function median(values: ArrayLike<number>) {
  const sorted = Float64Array.from(values).sort(),
    mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// Hann-windowed radix-2 FFT. Reuse the bit reversal, twiddles and buffers
// across frames. Adjacent frequency bands overlap to avoid counting a small
// pitch change across a bin boundary as a fresh attack.
export function onsetEnvelope(samples: Float32Array, density = false) {
  const hop = density ? 512 : 256,
    size = hop * 4,
    bands = size / 16;
  const re = new Float64Array(size),
    im = new Float64Array(size),
    reverse = new Uint16Array(size);
  const cos = new Float64Array(size),
    sin = new Float64Array(size);
  const band = new Uint16Array(size / 2),
    weight = new Float64Array(size / 2);
  const mel = (hz: number) => (hz < 1000 ? hz / (1000 / 15) : 15 + (Math.log(hz / 1000) * 27) / Math.log(6.4));
  for (let i = 0; i < size; i++) {
    reverse[i] = (reverse[i >> 1] >> 1) | (((i & 1) * size) / 2);
    cos[i] = Math.cos((2 * Math.PI * i) / size);
    sin[i] = -Math.sin((2 * Math.PI * i) / size);
    if (i < size / 2) {
      const b = (mel((i * ANALYSIS_RATE) / size) * (bands + 1)) / mel(ANALYSIS_RATE / 2);
      band[i] = Math.floor(b);
      weight[i] = b - band[i];
    }
  }
  const env = new Float64Array(Math.ceil(samples.length / hop));
  const power = new Float64Array(bands + 2),
    previous = new Float64Array(bands + 2);
  for (let frame = 0; frame < env.length; frame++) {
    const start = frame * hop - size / 2;
    for (let i = 0; i < size; i++) re[reverse[i]] = (samples[start + i] ?? 0) * (0.5 - 0.5 * cos[i]);
    im.fill(0);
    for (let half = 1; half < size; half *= 2) {
      const step = size / (2 * half);
      for (let base = 0; base < size; base += 2 * half) {
        for (let j = base, k = 0; j < base + half; j++, k += step) {
          const h = j + half;
          const r = re[h] * cos[k] - im[h] * sin[k],
            m = re[h] * sin[k] + im[h] * cos[k];
          re[h] = re[j] - r;
          im[h] = im[j] - m;
          re[j] += r;
          im[j] += m;
        }
      }
    }
    power.fill(0);
    for (let i = 1; i < size / 2; i++) {
      const p = re[i] ** 2 + im[i] ** 2;
      power[band[i]] += p * (1 - weight[i]);
      power[band[i] + 1] += p * weight[i];
    }
    let flux = 0;
    for (let b = 1; b <= bands; b++) {
      const v = density ? Math.log(1e-6 + power[b]) : Math.sqrt(power[b]);
      if (frame || !density) flux += Math.max(0, v - previous[b]);
      previous[b] = v;
    }
    env[frame] = flux;
  }
  return env;
}

export function onsetsPerSecond(samples: Float32Array) {
  const env = onsetEnvelope(samples, true);
  let peak = 0,
    count = 0,
    last = -Infinity;
  for (const x of env) peak = Math.max(peak, x);
  if (!peak) return 0;
  // Local maximum above a 200 ms moving average, with a short refractory
  // interval so a single consonant or drum hit counts only once.
  for (let i = 1; i < env.length; i++) {
    if (i - last < 3 || env[i] < env[i - 1] || env[i] < env[i + 1]) continue;
    const left = Math.max(0, i - 4),
      right = Math.min(env.length, i + 5);
    let sum = 0;
    for (let j = left; j < right; j++) sum += env[j];
    if (env[i] > sum / (right - left) + 0.07 * peak) {
      count++;
      last = i;
    }
  }
  return (count * ANALYSIS_RATE) / samples.length;
}

// Fold the positive spectral flux onto one period. The smoothed peak gives
// a single clock for the take, rather than chasing syncopated subdivisions.
export function fold(env: Float64Array, period: number, from = 0, to = Infinity) {
  const bins = new Float64Array(64);
  const end = Math.min(env.length, Math.ceil(to / HOP));
  for (let i = Math.max(0, Math.ceil(from / HOP)); i < end; i++) {
    const pos = ((((i + FLUX_OFFSET) * HOP) % period) * 64) / period;
    const b = Math.floor(pos),
      f = pos - b;
    bins[b % 64] += env[i] * (1 - f);
    bins[(b + 1) % 64] += env[i] * f;
  }
  let best = 0,
    phase = 0;
  for (let i = 0; i < 64; i++) {
    const value = bins[(i + 63) % 64] + bins[i] + bins[(i + 1) % 64];
    if (value > best) {
      best = value;
      phase = (i * period) / 64;
    }
  }
  return { phase, strength: best };
}

export function estimateTempo(env: Float64Array, expected = 120) {
  // Compress isolated stings. Autocorrelation at the first four multiples
  // rewards a sustained pulse. The requested tempo breaks half-time ties.
  const floor = median(env);
  const pulse = env.map((v) => Math.sqrt(Math.max(0, v - floor)));
  const corr = new Float64Array(Math.ceil((4 * 60) / (70 * HOP)) + 2);
  for (let lag = 1; lag < corr.length; lag++) {
    for (let i = lag; i < pulse.length; i++) corr[lag] += pulse[i] * pulse[i - lag];
  }
  let best = 0,
    rough = 0;
  for (let bpm = 70; bpm <= 185; bpm += 0.1) {
    let score = 0;
    for (let n = 1; n <= 4; n++) {
      const lag = (n * 60) / (bpm * HOP),
        i = Math.floor(lag);
      score += (corr[i] + (lag - i) * (corr[i + 1] - corr[i])) / n;
    }
    score *= Math.exp(-0.5 * (Math.log(bpm / expected) / 0.28) ** 2);
    if (score > best) {
      best = score;
      rough = bpm;
    }
  }
  if (!rough) throw new Error("No pulse found in the music take.");
  // Sub-frame precision matters over a whole film. Find the nearby period
  // for which attacks from the entire take best reinforce each other.
  let tempo = rough;
  best = 0;
  for (let i = -200; i <= 200; i++) {
    const bpm = rough + i / 100;
    const { strength } = fold(pulse, 60 / bpm);
    if (strength > best) {
      best = strength;
      tempo = bpm;
    }
  }
  return +tempo.toFixed(2);
}

export function densityCheck(voice: number | null, music: number, bpm: number) {
  const target = musicTarget(voice);
  const ratio = voice != null && voice > 0 && music > 0 ? voice / music : null;
  const onTarget = inTarget(ratio);
  const warnings: string[] = [];
  if (voice == null) warnings.push("No narration audio to measure");
  else if (voice < 4.5 || voice > 5.5) warnings.push(VOICE_PACE_WARNING);
  if (!music) warnings.push("No music onsets detected");
  if (onTarget === false) warnings.push(`Voice/music ratio outside ${DENSITY.minRatio}–${DENSITY.maxRatio}`);
  if (bpm < 117 || bpm > 124) warnings.push("Tempo outside 117–124 BPM");
  return { voice, music, ratio, target, onTarget, bpm, warnings };
}
