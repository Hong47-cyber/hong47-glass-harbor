// rng.js — deterministic seeded randomness for Glass Harbor.
// Every shuffle, tide forecast and AI wobble flows through one of these
// streams, so a seed always replays the same duel (daily tide, screenshots,
// autopilot tests).

export function makeRng(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  // Warm the stream so nearby seeds (1, 2, 3...) diverge immediately.
  for (let i = 0; i < 8; i++) s = stepState(s);
  return { s };
}

function stepState(s) {
  // mulberry32 core step.
  s = (s + 0x6d2b79f5) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return (t ^ (t >>> 14)) >>> 0;
}

export function nextFloat(rng) {
  rng.s = stepState(rng.s);
  return rng.s / 4294967296;
}

export function nextInt(rng, bound) {
  return Math.floor(nextFloat(rng) * bound);
}

export function nextRange(rng, lo, hi) {
  return lo + nextInt(rng, hi - lo + 1);
}

export function chance(rng, probability) {
  return nextFloat(rng) < probability;
}

export function pick(rng, list) {
  return list[nextInt(rng, list.length)];
}

export function shuffle(rng, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = nextInt(rng, i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

export function weightedPick(rng, entries) {
  // entries: [[value, weight], ...]
  let total = 0;
  for (const [, weight] of entries) total += weight;
  let roll = nextFloat(rng) * total;
  for (const [value, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return value;
  }
  return entries[entries.length - 1][0];
}

export function hashSeed(text) {
  // FNV-1a over the string, for date seeds and named daily tides.
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function forkRng(rng, salt) {
  return makeRng((rng.s ^ Math.imul(salt + 1, 0x85ebca6b)) >>> 0);
}
