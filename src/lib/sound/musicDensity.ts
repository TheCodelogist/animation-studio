// Voice onsets per music onset. Compare unrounded measurements, including at the edges.
export const DENSITY = { ratio: 1.4, minRatio: 1.2, maxRatio: 1.65 };
export const VOICE_PACE_WARNING = "Voice outside 4.5–5.5 onsets/s";

export function musicTarget(voice: number | null) {
  if (!voice || voice <= 0) return null;
  return {
    ...DENSITY,
    music: voice / DENSITY.ratio,
    minMusic: voice / DENSITY.maxRatio,
    maxMusic: voice / DENSITY.minRatio,
  };
}

export function inTarget(ratio: number | null) {
  return ratio == null ? null : ratio >= DENSITY.minRatio && ratio <= DENSITY.maxRatio;
}

export function densitySummary(ratio: number | null) {
  const mark = ratio == null ? "" : inTarget(ratio) ? " ✓" : " · off target";
  return `ratio ${ratio?.toFixed(2) ?? "unavailable"} · target ${DENSITY.minRatio}-${DENSITY.maxRatio}${mark}`;
}
