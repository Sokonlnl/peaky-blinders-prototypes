import { clamp } from "./math.js";

/** Integer lattice hash to [0, 1). */
function hash(x, y, seed) {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(seed, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const ease = t => t * t * (3 - 2 * t);

/** Smooth 2D value noise in [0, 1]. */
export function valueNoise(x, y, seed) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = ease(x - x0);
  const ty = ease(y - y0);
  const a = hash(x0, y0, seed);
  const b = hash(x0 + 1, y0, seed);
  const c = hash(x0, y0 + 1, seed);
  const d = hash(x0 + 1, y0 + 1, seed);
  return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
}

/**
 * Smoke density on a cols × rows grid, values in [0, 1].
 * Broad billows, ridged strands and fine wisps, all domain-warped so the strands curl.
 * `unit` is the noise distance between neighbouring cells.
 */
export function smokeField(cols, rows, { seed, unit }) {
  const field = new Float32Array(cols * rows);
  for (let row = 0; row < rows; row++) {
    const y = row * unit;
    for (let col = 0; col < cols; col++) {
      const x = col * unit;
      const warpedX = x + 37 * (valueNoise(x * .023 + 12, y * .033, seed + 11) - .5);
      const warpedY = y + 52 * (valueNoise(x * .018, y * .024 + 6, seed + 113) - .5);
      const billow = valueNoise(warpedX * .016, warpedY * .024, seed);
      const strand = 1 - Math.abs(2 * valueNoise(warpedX * .038 + 7, warpedY * .07, seed + 47) - 1);
      const wisp = valueNoise(warpedX * .095, warpedY * .123, seed + 367);
      field[row * cols + col] = clamp(.55 * billow + .32 * strand + .13 * wisp, 0, 1);
    }
  }
  return field;
}
