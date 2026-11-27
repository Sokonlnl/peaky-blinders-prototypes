import { clamp, lerp, smoothstep } from "../lib/math.js";
import { drawCover, makeCanvas } from "../lib/dom.js";
import { smokeField } from "../lib/noise.js";

// Extra cells around the grid so the drifting fields never sample past an edge.
const PADDING = 24;

/** Where the drifting smoke photograph sits at `time`. Slightly oversized so its edges stay hidden. */
function smokeRect(width, height, time) {
  return [
    width * (-.12 + Math.sin(time * .71) * .029),
    height * (-.09 + Math.sin(time * .53) * .029),
    width * 1.24,
    height * 1.15
  ];
}

/** Paints the smoke photograph over the scene with a screen blend. */
export function drawSmoke(context, smoke, width, height, time, alpha) {
  if (!smoke.naturalWidth) return;
  context.save();
  context.globalCompositeOperation = "screen";
  context.globalAlpha = alpha;
  drawCover(context, smoke, ...smokeRect(width, height, time), .4);
  context.restore();
}

function bilinear(field, index, stride, fx, fy) {
  const top = lerp(field[index], field[index + 1], fx);
  const bottom = lerp(field[index + stride], field[index + stride + 1], fx);
  return lerp(top, bottom, fy);
}

function splitOffset(x, y) {
  const col = Math.floor(x);
  const row = Math.floor(y);
  return { col, row, fx: x - col, fy: y - row };
}

/**
 * A soft, smoky alpha mask around a point. Two banks of procedural smoke drift
 * slowly across the scene; the mask shows them only near the point, so moving
 * the pointer reveals the smoke that is already there instead of dragging a stamp.
 *
 * The mask is computed on a small grid (≤ 360 px wide) and scaled up when drawn.
 */
export class SmokeMask {
  constructor(smoke) {
    this.smoke = smoke;
    this.canvas = makeCanvas();
    this.context = this.canvas.getContext("2d", { willReadFrequently: true });
    this.width = 0;
    this.height = 0;
  }

  get ready() {
    return this.width > 0;
  }

  /** Rebuilds the grid for a scene of width × height CSS pixels. */
  resize(width, height) {
    if (width === this.width && height === this.height) return;
    const scale = Math.min(.34, 360 / width);
    const cols = Math.max(1, Math.round(width * scale));
    const rows = Math.max(1, Math.round(height * scale));
    this.canvas.width = cols;
    this.canvas.height = rows;
    this.width = width;
    this.height = height;
    this.frame = this.context.createImageData(cols, rows);
    this.stride = cols + 2 * PADDING;

    // The smoke photograph's brightness thickens the mask where the visible smoke is dense.
    this.luma = new Float32Array(cols * rows);
    if (this.smoke.naturalWidth) {
      this.context.save();
      this.context.setTransform(cols / width, 0, 0, rows / height, 0, 0);
      drawCover(this.context, this.smoke, ...smokeRect(width, height, 0), .4);
      this.context.restore();
      const pixels = this.context.getImageData(0, 0, cols, rows).data;
      for (let i = 0; i < this.luma.length; i++) this.luma[i] = pixels[i * 4] / 255;
    }

    const unit = 420 / cols;
    const fieldRows = rows + 2 * PADDING;
    this.near = smokeField(this.stride, fieldRows, { seed: 7841, unit });
    this.far = smokeField(this.stride, fieldRows, { seed: 71429, unit: unit * .76 });
  }

  /**
   * Draws the mask for a reveal centred on (x, y) in scene pixels.
   * `alpha` scales the whole mask; `time` drives the drift.
   */
  render({ x, y, alpha, radius, time }) {
    const { canvas, frame, luma, stride, near, far } = this;
    const cols = canvas.width;
    const rows = canvas.height;
    const data = frame.data;
    data.fill(0);

    const nearShift = splitOffset(PADDING - 12 * Math.sin(time * .71), PADDING - 9 * Math.sin(time * .58));
    const farShift = splitOffset(PADDING + 10 * Math.sin(time * .61 + .8), PADDING + 7 * Math.sin(time * .48 + 1.1));

    const sx = cols / this.width;
    const sy = rows / this.height;
    const cx = x * sx;
    const cy = y * sy;
    const rx = radius * sx * 1.16;
    const ry = radius * sy;
    const reach = 1.32;
    const left = Math.max(0, Math.floor(cx - rx * reach));
    const right = Math.min(cols, Math.ceil(cx + rx * reach));
    const top = Math.max(0, Math.floor(cy - ry * reach));
    const bottom = Math.min(rows, Math.ceil(cy + ry * reach));
    const strength = alpha * 255;

    for (let row = top; row < bottom; row++) {
      const dy = (row + .5 - cy) / ry;
      let index = row * cols + left;
      let nearIndex = (row + nearShift.row) * stride + left + nearShift.col;
      let farIndex = (row + farShift.row) * stride + left + farShift.col;
      for (let col = left; col < right; col++, index++, nearIndex++, farIndex++) {
        const dx = (col + .5 - cx) / rx;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance >= reach) continue;
        const a = bilinear(near, nearIndex, stride, nearShift.fx, nearShift.fy);
        const b = bilinear(far, farIndex, stride, farShift.fx, farShift.fy);
        const density = clamp(.51 + (a * .68 + b * .32 - .52) * 1.53 + luma[index] * .12, 0, 1);
        // Dense smoke reaches further from the pointer, thin smoke fades out sooner.
        const edge = .65 + density * .56;
        const falloff = 1 - smoothstep(edge * .37, edge + .11, distance);
        const curl = smoothstep(.31, .72, density + (1 - distance) * .24);
        const body = (.31 + .69 * smoothstep(.26, .76, density)) * (.32 + .68 * curl);
        data[index * 4 + 3] = strength * falloff * body;
      }
    }
    this.context.putImageData(frame, 0, 0);
    return canvas;
  }
}
