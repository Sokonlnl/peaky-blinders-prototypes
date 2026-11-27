import { clamp, follow, lerp } from "../lib/math.js";
import { drawCover, frameLoop, loadImage, makeCanvas, reducedMotion } from "../lib/dom.js";
import { SmokeMask, drawSmoke } from "./smoke.js";

const MASK_FPS = 32;

/*
  Ways to lay the monochrome photo out on the stage. Each draws into the plate
  (already filled black) in CSS pixels.
*/
const framings = {
  // A dim full-width plate, plus a brighter portrait on the left that fades out toward the pass.
  portrait(context, photo, width, height) {
    const narrow = width < 701;
    context.save();
    context.filter = "grayscale(1) brightness(.61) contrast(1.19)";
    drawCover(context, photo, 0, 0, width, height * .91, narrow ? .49 : .54);
    context.restore();
    if (narrow) return;

    const portrait = makeCanvas(context.canvas.width, context.canvas.height);
    const layer = portrait.getContext("2d");
    const unit = width / 1641;
    layer.setTransform(context.getTransform());
    layer.fillStyle = "#000";
    layer.fillRect(0, 0, width, height);
    layer.filter = "grayscale(1) brightness(.75) contrast(1.15)";
    drawCover(layer, photo, 31 * unit, 116 * unit, 815 * unit, 1057 * unit);
    layer.filter = "none";
    const fade = layer.createLinearGradient(width * .35, 0, width * .55, 0);
    fade.addColorStop(0, "#fff");
    fade.addColorStop(1, "#fff0");
    layer.globalCompositeOperation = "destination-in";
    layer.fillStyle = fade;
    layer.fillRect(0, 0, width, height);
    context.drawImage(portrait, 0, 0, width, height);
  },

  // A wide photo, scaled so its subject's face sits left of the ticket and the right edge stays covered.
  wide(context, photo, width, height) {
    const faceX = photo.naturalWidth * .515;
    const anchorX = width * (width < 701 ? .15 : .265);
    const ratio = Math.max(
      width / photo.naturalWidth,
      height / photo.naturalHeight,
      (width - anchorX) / (photo.naturalWidth - faceX)
    );
    const drawnHeight = photo.naturalHeight * ratio;
    context.save();
    context.filter = "grayscale(1)";
    context.drawImage(photo, anchorX - faceX * ratio, (height - drawnHeight) * .54, photo.naturalWidth * ratio, drawnHeight);
    context.restore();
  },

  // One photo filling the stage, weighted toward the top.
  fill(context, photo, width, height) {
    context.save();
    context.filter = "grayscale(1)";
    drawCover(context, photo, 0, 0, width, height, .15);
    context.restore();
  }
};

/**
 * The stage backdrop: a monochrome photo that the pointer uncovers through drifting smoke.
 * When the pointer leaves, the reveal settles at a resting point (or fades out if restAlpha is 0).
 *
 * Hooks let other features join the same frame:
 *   underMask(context)  draw more into the scene before the smoke mask is applied
 *   afterPaint(canvas)  read the finished frame
 */
export function createBackdrop({
  stage,
  photo: photoUrl,
  smoke: smokeUrl,
  framing = "portrait",
  photoOpacity = .35,
  restAlpha = .56,
  underMask,
  afterPaint
}) {
  const canvas = stage.querySelector(".backdrop");
  const context = canvas.getContext("2d");
  const plate = makeCanvas();
  const plateContext = plate.getContext("2d", { alpha: false });
  const loop = frameLoop(tick);

  let photo = null;
  let smoke = null;
  let mask = null;
  let width = 1;
  let height = 1;
  let scale = 1;
  let pointerInside = false;
  let onScreen = true;
  let lastTime = 0;
  let lastPaint = -Infinity;
  const reveal = { x: 0, y: 0, alpha: restAlpha };
  const target = { x: 0, y: 0, alpha: restAlpha };

  const restPoint = () => ({ x: width * .246, y: height * .56 });

  function request() {
    if (onScreen && !document.hidden) loop.request();
  }

  function paintPlate() {
    plateContext.setTransform(scale, 0, 0, scale, 0, 0);
    plateContext.fillStyle = "#000";
    plateContext.fillRect(0, 0, width, height);
    if (photo?.naturalWidth) framings[framing](plateContext, photo, width, height);
  }

  function resize() {
    const box = stage.getBoundingClientRect();
    width = Math.max(1, box.width);
    height = Math.max(1, box.height);
    scale = Math.min(devicePixelRatio || 1, 1.35, 1680 / width);
    for (const layer of [canvas, plate]) {
      layer.width = Math.max(1, Math.round(width * scale));
      layer.height = Math.max(1, Math.round(height * scale));
    }
    mask?.resize(width, height);
    if (!pointerInside) {
      Object.assign(reveal, restPoint());
      Object.assign(target, restPoint());
    }
    paintPlate();
    lastPaint = -Infinity;
    request();
  }

  function paint(now) {
    if (!mask?.ready) return;
    const time = reducedMotion.matches ? 0 : now * .00063;
    const shape = mask.render({ ...reveal, radius: clamp(width * .25, 148, 415), time });

    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.globalCompositeOperation = "source-over";
    context.globalAlpha = 1;
    context.fillStyle = "#000";
    context.fillRect(0, 0, width, height);
    context.globalAlpha = photoOpacity;
    context.drawImage(plate, 0, 0, width, height);
    context.globalAlpha = 1;
    drawSmoke(context, smoke, width, height, time, .31 + Math.sin(time * .85 + .3) * .055);
    if (reveal.alpha > 0) underMask?.(context);
    context.globalCompositeOperation = "destination-in";
    context.drawImage(shape, 0, 0, width, height);
    context.globalCompositeOperation = "source-over";
    afterPaint?.(canvas);
    lastPaint = now;
  }

  function tick(now) {
    const dt = lastTime ? Math.min(48, now - lastTime) : 17;
    lastTime = now;
    const instant = reducedMotion.matches;
    const amount = instant ? 1 : follow(dt, 112);
    reveal.x = lerp(reveal.x, target.x, amount);
    reveal.y = lerp(reveal.y, target.y, amount);
    reveal.alpha = lerp(reveal.alpha, target.alpha, amount);
    const fadedOut = target.alpha === 0 && reveal.alpha > 0 && reveal.alpha < .002;
    if (fadedOut) reveal.alpha = 0;

    if (instant || fadedOut || now - lastPaint >= 1000 / MASK_FPS) paint(now);

    const moving = Math.abs(reveal.x - target.x) > .06 || Math.abs(reveal.y - target.y) > .06 ||
      Math.abs(reveal.alpha - target.alpha) > .002;
    // While any smoke is showing it keeps drifting, so keep animating.
    if (moving || (mask?.ready && !instant && reveal.alpha > 0)) request();
    else lastTime = 0;
  }

  function pointAt(event) {
    const box = stage.getBoundingClientRect();
    target.x = clamp(event.clientX - box.left, 0, width);
    target.y = clamp(event.clientY - box.top, 0, height);
    target.alpha = .98;
    pointerInside = true;
    request();
  }

  function rest() {
    pointerInside = false;
    Object.assign(target, restPoint(), { alpha: restAlpha });
    request();
  }

  stage.addEventListener("pointermove", pointAt, { passive: true });
  stage.addEventListener("pointerdown", pointAt, { passive: true });
  stage.addEventListener("pointerleave", rest);
  stage.addEventListener("pointercancel", rest);
  stage.addEventListener("pointerup", event => {
    if (event.pointerType === "touch") rest();
  });
  addEventListener("blur", rest);
  document.addEventListener("visibilitychange", request);
  reducedMotion.addEventListener("change", request);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    request();
  }).observe(stage);

  Promise.all([loadImage(photoUrl), loadImage(smokeUrl)]).then(([loadedPhoto, loadedSmoke]) => {
    photo = loadedPhoto;
    smoke = loadedSmoke;
    if (photo.naturalWidth) mask = new SmokeMask(smoke);
    new ResizeObserver(resize).observe(stage);
  });

  return {
    canvas,
    context,
    rest,
    request,
    /** Ratio between canvas pixels and CSS pixels. */
    get scale() {
      return scale;
    }
  };
}
