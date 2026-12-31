// Original stereo synthesis for the trusted app. All times are seconds, pitch is
// in semitones. No files, samples, global random state or scene code are needed.
import { Buffer } from "node:buffer";
import { beds, type Bed } from "./soundSources";

const rate = 44100,
  tau = 2 * Math.PI;
const frames = (seconds: number) => Math.round(seconds * rate);
const sine = (cycles: number) => Math.sin(tau * cycles);

const matches = [
  ["splash", /\b(splash(?:es)?|slosh)\b/i],
  ["drop", /\b(drop(?:let)?s?|drip|water|plip)\b/i],
  ["ping", /\b(ping|clang|clink|ding|bell|ring)\b/i],
  ["snap", /\b(snap|crack|flick)\b/i],
  ["pop", /\b(pop|bubble|plop)\b/i],
  ["scrape", /\b(friction|scrape|scraping|rub|slide|sliding|grind)\b/i],
  ["whoosh", /\b(whoosh|swoosh|swish|air|wind|rush|sweep)\b/i],
  ["thud", /\b(thud|impact|hit|slam|knock|thump|bump|boom|land(?:ing)?)\b/i],
  ["click", /\b(clicks?|switch|button)\b/i],
  ["tick", /\b(ticks?|clock)\b/i],
  ["tap", /\b(taps?|step|footstep)\b/i],
  ["engage", /\b(engage(?:s|ment)?|mechanical|latch|ratchet|gear|lock|clunk)\b/i],
  ["accent", /\b(tonal|tone|accent|chime|beep|blip|twinkle|sparkle)\b/i],
] as const;
type Effect = (typeof matches)[number][0];
export function effectFor(name: string): Effect | undefined {
  if (typeof name !== "string" || name.length > 120) return;
  const label = name.replaceAll("_", " ");
  return matches.find(([, pattern]) => pattern.test(label))?.[0];
}

function stereo(n: number) {
  return { left: new Float32Array(n), right: new Float32Array(n) };
}
type Stereo = ReturnType<typeof stereo>;

// Four early reflections with different paths to each ear. Circular reads
// preserve the preceding bar's decay across the music loop boundary.
function room({ left, right }: Stereo, loop: boolean) {
  const mono = Float32Array.from(left, (x, i) => (x + right[i]) * 0.5);
  const n = mono.length;
  for (const [ms, l, r] of [
    [13, 0.13, 0.04],
    [19, 0.05, 0.12],
    [31, 0.07, 0.04],
    [49, 0.03, 0.06],
  ]) {
    const delay = frames(ms / 1000);
    let low = loop ? mono[n - delay - 1] : 0;
    for (let i = loop ? 0 : delay; i < n; i++) {
      low += 0.45 * (mono[(i + n - delay) % n] - low);
      left[i] += low * l;
      right[i] += low * r;
    }
  }
}

// Size the gain from the busiest 100 ms for transients, the whole loop
// for music. Keep headroom even for the shortest, sharpest impulses.
function wav(audio: Stereo, loop: boolean) {
  room(audio, loop);
  const { left, right } = audio,
    n = left.length;
  const block = loop ? n : frames(0.1);
  let peak = 0,
    power = 0,
    sum = 0;
  for (let i = 0; i < n; i++) {
    const fade = loop ? 1 : Math.min(1, i / 12, (n - 1 - i) / frames(0.012));
    const l = (left[i] *= fade),
      r = (right[i] *= fade);
    peak = Math.max(peak, Math.abs(l), Math.abs(r));
    sum += l * l + r * r;
    if ((i + 1) % block === 0 || i === n - 1) {
      power = Math.max(power, sum / (2 * block));
      sum = 0;
    }
  }
  if (!Number.isFinite(peak) || !peak) throw new Error("Invalid sound");
  const gain = Math.min(0.78 / peak, (loop ? 0.023 : 0.04) / Math.sqrt(power));
  const b = Buffer.alloc(44 + 4 * n);
  b.write("RIFF");
  b.writeUInt32LE(b.length - 8, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(2, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 4, 28);
  b.writeUInt16LE(4, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    b.writeInt16LE(Math.round(left[i] * gain * 32767), 44 + 4 * i);
    b.writeInt16LE(Math.round(right[i] * gain * 32767), 46 + 4 * i);
  }
  return b;
}

// Resonant frequency, decay time and brightness of the contact.
const materials = {
  wood: [510, 0.037, 0.45],
  metal: [1670, 0.16, 0.95],
  glass: [2380, 0.11, 0.83],
  plastic: [890, 0.022, 0.68],
  rubber: [230, 0.017, 0.22],
};
type Material = keyof typeof materials;
type Options = {
  seconds?: number;
  syncOffset?: number;
  pitch?: number;
  pan?: number;
  material?: Material;
  seed?: number;
};

export function synthEffect(kind: Effect, options: Options = {}) {
  const { seconds = 1, syncOffset = 0, pitch = 0, pan = 0, material = "wood", seed = 1 } = options;
  if (
    !matches.some(([k]) => k === kind) ||
    typeof material !== "string" ||
    !Object.hasOwn(materials, material) ||
    ![seconds, syncOffset, pitch, pan].every(Number.isFinite) ||
    seconds < 0.5 ||
    seconds > 4 ||
    syncOffset < 0 ||
    syncOffset >= seconds ||
    Math.abs(pitch) > 12 ||
    Math.abs(pan) > 1 ||
    !Number.isSafeInteger(seed)
  )
    throw new Error("Invalid effect parameters");
  const n = frames(seconds),
    audio = stereo(n),
    [resonance, decay, brightness] = materials[material];
  const ratio = 2 ** (pitch / 12),
    angle = ((pan + 1) * Math.PI) / 4;
  const left = Math.cos(angle),
    right = Math.sin(angle);
  let state = seed >>> 0,
    low = 0,
    high = 0;
  // Leave room for a perceptible attack even for a cue at the very end.
  const accent = Math.min(frames(syncOffset), n - frames(0.02));
  for (let i = 0; i < n; i++) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    const noise = state / 2147483648 - 1;
    const t = (i - accent) / rate,
      u = Math.max(0, t) * ratio;
    low += Math.min(0.94, brightness * ratio) * (noise - low);
    high += 0.08 * (low - high);
    const grit = low - high;
    const body = sine(resonance * u) * Math.exp(-u / decay);
    let x = 0;
    if (t < 0) {
      // A rising wash for sustained motion, a quiet approach for contacts.
      const swell = kind === "whoosh" || kind === "scrape";
      x = (swell ? 0.8 : 0.09) * (grit + high) * Math.exp(t * (swell ? 4 : 24));
    } else {
      switch (kind) {
        case "click":
          x = (0.8 * body + grit) * Math.exp(-u * 115);
          break;
        case "tick":
          x = (sine(3100 * u) + 0.5 * body + 0.3 * grit) * Math.exp(-u * 185);
          break;
        case "tap":
          x = 0.6 * body + (sine(330 * u) + grit) * Math.exp(-u * 47);
          break;
        case "thud":
          x =
            sine(64 * u + 1.6 * (1 - Math.exp(-55 * u))) * Math.exp(-16 * u) + (0.3 * body + grit) * Math.exp(-65 * u);
          break;
        case "whoosh":
          x = (grit * Math.exp(-6 * u) + 2 * high) * Math.exp(-4 * u);
          break;
        case "scrape":
          x = (grit + 0.14 * body) * (0.6 + 0.4 * sine(36 * u + 0.3 * sine(9 * u))) * Math.exp(-3 * u);
          break;
        case "snap":
          x = (noise + 0.3 * body) * (Math.exp(-130 * u) + 0.5 * Math.exp(-350 * Math.abs(u - 0.014)));
          break;
        case "pop":
          x = (sine(145 * u + 3 * (1 - Math.exp(-85 * u))) + 0.18 * body) * Math.exp(-37 * u);
          break;
        case "drop":
          x = (sine(490 * u + 3300 * u * u) + 0.12 * body) * Math.exp(-21 * u);
          break;
        case "splash":
          x = (grit + 2 * high + 0.18 * sine(720 * u + 2010 * u * u) * sine(39 * u)) * Math.exp(-7 * u);
          break;
        case "ping":
          x = 0.35 * body + (sine(1260 * u) + 0.55 * sine(2971 * u) + 0.26 * sine(4934 * u)) * Math.exp(-5 * u);
          break;
        case "engage":
          x =
            (0.6 * body + grit + sine(175 * u)) * Math.exp(-32 * u) +
            (u > 0.064 ? (0.65 * sine(310 * (u - 0.064)) + grit) * Math.exp(-48 * (u - 0.064)) : 0);
          break;
        case "accent":
          x = (sine(660 * u) + 0.55 * sine(990 * u) + 0.14 * body) * Math.exp(-6 * u);
          break;
      }
      x *= Math.min(1, (i - accent) / 18);
    }
    audio.left[i] = x * left;
    audio.right[i] = x * right;
  }
  return { wav: wav(audio, false), seconds: n / rate, syncOffset: accent / rate };
}

// Stable variation per movement, independent of cue order and voice timing.
export function describedEffect(name: string, id: string) {
  let seed = 0;
  for (const c of id) seed = (Math.imul(seed, 31) + c.charCodeAt(0)) >>> 0;
  const material: Material = /metal|steel|gear|ping|mechanic/i.test(name)
    ? "metal"
    : /glass|crystal/i.test(name)
      ? "glass"
      : /plastic/i.test(name)
        ? "plastic"
        : /rubber|soft/i.test(name)
          ? "rubber"
          : "wood";
  return { seed, material, pitch: ((seed % 21) - 10) / 10, pan: (((seed >>> 4) % 41) - 20) / 100 };
}

// Four bars per bed. Chord roots and voicings are MIDI notes and intervals.
// Each melody step picks a chord tone, with -1 leaving space for narration.
type Score = { bpm: number; roots: number[]; chord: number[]; melody: number[]; attack: number; colour: number };
const scores: Record<Bed, Score> = {
  warm: {
    bpm: 80,
    roots: [48, 43, 41, 43],
    chord: [0, 7, 16, 21],
    melody: [2, -1, 1, 3, -1, 2, 1, -1],
    attack: 0.028,
    colour: 0.12,
  },
  wonder: {
    bpm: 96,
    roots: [50, 45, 48, 43],
    chord: [0, 7, 14, 19],
    melody: [1, 2, 3, -1, 2, 1, -1, 3],
    attack: 0.008,
    colour: 0.35,
  },
  night: {
    bpm: 64,
    roots: [45, 40, 38, 40],
    chord: [0, 7, 15, 19],
    melody: [-1, 2, -1, -1, 1, -1, 0, -1],
    attack: 0.09,
    colour: 0.07,
  },
  tense: {
    bpm: 100,
    roots: [40, 40, 41, 38],
    chord: [0, 7, 12, 13],
    melody: [0, 1, 0, 1, 0, 3, 2, 1],
    attack: 0.014,
    colour: 0.24,
  },
  bright: {
    bpm: 120,
    roots: [48, 53, 55, 50],
    chord: [0, 4, 7, 14],
    melody: [0, -1, 2, 3, -1, 1, 2, 1],
    attack: 0.006,
    colour: 0.42,
  },
  ambient: {
    bpm: 60,
    roots: [43, 41, 48, 46],
    chord: [0, 7, 14, 21],
    melody: [3, -1, -1, -1, -1, -1, 2, -1],
    attack: 0.25,
    colour: 0.04,
  },
};

export function synthBed(bed: Bed) {
  if (typeof bed !== "string" || !beds.includes(bed)) throw new Error("Unknown music bed");
  const { bpm, roots, chord, melody, attack, colour } = scores[bed];
  const beat = 60 / bpm,
    n = frames(16 * beat),
    audio = stereo(n);
  function note(start: number, midi: number, pan: number, pad: boolean) {
    const hz = 440 * 2 ** ((midi - 69) / 12);
    const first = frames(start * beat),
      length = frames((pad ? 5 : 2) * beat);
    const rise = pad ? beat * 0.55 : attack;
    for (let i = 0; i < length; i++) {
      const t = i / rate,
        cycles = hz * t,
        j = (first + i) % n;
      const env = Math.min(1, t / rise, (length - i) / (rate * beat * 0.8));
      const x = pad
        ? 0.18 * (sine(cycles) + 0.6 * sine(cycles * 1.002))
        : 0.7 *
          (sine(cycles) + colour * sine(2 * cycles) + colour * 0.4 * sine(3 * cycles)) *
          Math.exp((-3 * t) / beat);
      audio.left[j] += x * env * (1 - pan);
      audio.right[j] += x * env * (1 + pan);
    }
  }
  roots.forEach((root, bar) => {
    chord.forEach((offset, i) => note(bar * 4, root + offset, i ? (i - 2) * 0.32 : 0, true));
    melody.forEach((index, step) => {
      if (index >= 0) note(bar * 4 + step / 2, root + 12 + chord[index], step % 2 ? 0.18 : -0.18, false);
    });
  });
  return { wav: wav(audio, true), seconds: n / rate };
}
