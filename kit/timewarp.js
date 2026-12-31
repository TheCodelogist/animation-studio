// Time warp: the voice runs at its own natural pace while the scene keeps the timing it was built on.
// map: [[voiceT, sceneT], ...] in seconds, rising in both (edit/timewarp.json; the app puts it on the page as
// globalThis.TIMEWARP). warp: voice time -> scene time; unwarp: scene time -> voice time. Past the ends: slope 1.
export const TW = globalThis.TIMEWARP ?? null;

function along(m, t, a, b) {
  if (t <= m[0][a]) return m[0][b] + t - m[0][a];
  for (let i = 1; i < m.length; i++) if (t <= m[i][a]) {
    const p = m[i - 1], q = m[i], d = q[a] - p[a];
    return d > 0 ? p[b] + ((t - p[a]) * (q[b] - p[b])) / d : q[b];
  }
  const l = m[m.length - 1];
  return l[b] + t - l[a];
}
export const warp = (m, t) => (m ? along(m, t, 0, 1) : t);
export const unwarp = (m, t) => (m ? along(m, t, 1, 0) : t);
