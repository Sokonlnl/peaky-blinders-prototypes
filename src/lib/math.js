export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const lerp = (from, to, amount) => from + (to - from) * amount;

/** Hermite ease between two edges, like GLSL smoothstep. */
export function smoothstep(edge0, edge1, value) {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Share of the remaining distance to close this frame for an exponential
 * follow with time constant `ms`. Frame-rate independent.
 */
export const follow = (dt, ms) => 1 - Math.exp(-dt / ms);

/** Small seeded PRNG (mulberry32) so generated textures look the same on every load. */
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
