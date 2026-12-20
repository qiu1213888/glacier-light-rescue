// Small deterministic generator: the same seed always lays out the same
// stars, pines and cabins, so a shared ?seed= link shows the same fjord.
export function makeRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function next() {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
}

export function seedFromQuery(search) {
  const raw = new URLSearchParams(search).get("seed");
  const value = raw === null ? 20261220 : Number.parseInt(raw, 10);
  return Number.isFinite(value) ? value >>> 0 : 20261220;
}

export const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
export const lerp = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;

export function angleDeltaDeg(a, b) {
  let d = (a - b) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}
