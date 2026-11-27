const stage = document.querySelector("#stage");
const space = document.querySelector("#card-space");
const card = document.querySelector("#card");
const canvas = document.querySelector("#city");
const ctx = canvas.getContext("2d", { alpha: true });
let paintWordmarkPhoto = null;
let paintWordmarkOnPhoto = null;
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
const svgNamespace = "http://www.w3.org/2000/svg";
for (const img of document.querySelectorAll("[data-logo]")) img.src = assets.logo;
const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (lo, hi, value) => {
  const t = clamp((value - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};

// Keep the stars at the coordinates from the Figma artboard.
const layers = [...document.querySelectorAll(".stars > g")];
const starData = JSON.parse(document.querySelector("#star-data").textContent);
for (const [x, y, diameter, opacity, color, halo] of starData) {
  const star = document.createElementNS(svgNamespace, "circle");
  star.setAttribute("cx", x);
  star.setAttribute("cy", y);
  star.setAttribute("r", diameter / 2);
  star.setAttribute("fill", halo ? "url(#star-halo)" : `#${color}`);
  star.setAttribute("opacity", opacity);
  const depth = diameter > 3.2 || halo ? 0 : diameter > 1.85 ? 1 : 2;
  layers[depth].append(star);
}
const modeButtons = [...document.querySelectorAll("[data-mode]")];
const modeControl = document.querySelector(".mode-control");
const header = document.querySelector(".header-shell");
function updateHeader() {
  header.toggleAttribute("data-scrolled", scrollY > 8);
}
addEventListener("scroll", updateHeader, { passive: true });
updateHeader();
function setStarMode(mode) {
  stage.dataset.stars = mode;
  for (const button of modeButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
  }
}
for (const button of modeButtons) {
  button.addEventListener("click", () => setStarMode(button.dataset.mode));
}
setStarMode("still");

function createCanvas() {
  return document.createElement("canvas");
}
const plate = createCanvas();
const plateContext = plate.getContext("2d", { alpha: false });
const leftPhoto = createCanvas();
const leftContext = leftPhoto.getContext("2d");
const mask = createCanvas();
const maskContext = mask.getContext("2d");
const backdrop = new Image();
const smoke = new Image();
backdrop.src = assets.city;
smoke.src = assets.smoke;

function gridNoise(x, y, seed) {
  let bits = Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed;
  bits = Math.imul(bits ^ (bits >>> 13), 1274126177);
  return ((bits ^ (bits >>> 16)) >>> 0) / 4294967295;
}
function valueNoise(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const sx = smooth(0, 1, x - ix);
  const sy = smooth(0, 1, y - iy);
  return lerp(
    lerp(gridNoise(ix, iy, seed), gridNoise(ix + 1, iy, seed), sx),
    lerp(gridNoise(ix, iy + 1, seed), gridNoise(ix + 1, iy + 1, seed), sx),
    sy
  );
}
const smokePadding = 24;
let smokeMap = null;

function buildSmokeDensity(maskWidth, maskHeight, seed, frequency) {
  const stride = maskWidth + 2 * smokePadding;
  const rows = maskHeight + 2 * smokePadding;
  const field = new Float32Array(stride * rows);
  const unit = 420 / maskWidth;
  for (let row = 0; row < rows; row++) {
    const y = (row - smokePadding) * unit * frequency;
    for (let col = 0; col < stride; col++) {
      const x = (col - smokePadding) * unit * frequency;
      const warpX = x + 37 * (valueNoise(x * .023 + 12, y * .033, seed + 11) - .5);
      const warpY = y + 52 * (valueNoise(x * .018, y * .024 + 6, seed + 113) - .5);
      const broad = valueNoise(warpX * .016, warpY * .024, seed);
      const strands = valueNoise(warpX * .038 + 7, warpY * .070, seed + 47);
      const fine = valueNoise(warpX * .095, warpY * .123, seed + 367);
      const ridge = 1 - Math.abs(2 * strands - 1);
      field[row * stride + col] = clamp(.55 * broad + .32 * ridge + .13 * fine, 0, 1);
    }
  }
  return field;
}

function smokeImagePlacement(width, height, t) {
  return [
    width * (-.12 + Math.sin(t * .71) * .029),
    height * (-.09 + Math.sin(t * .53) * .029),
    width * 1.24,
    height * 1.15
  ];
}

function initializeSmokeMap(mask, context, width, height) {
  const maskScale = Math.min(.34, 360 / width);
  mask.width = Math.max(1, Math.round(width * maskScale));
  mask.height = Math.max(1, Math.round(height * maskScale));
  const frame = context.createImageData(mask.width, mask.height);
  const luma = new Float32Array(mask.width * mask.height);
  if (smoke.naturalWidth) {
    context.save();
    context.setTransform(mask.width / width, 0, 0, mask.height / height, 0, 0);
    imageCover(context, smoke, ...smokeImagePlacement(width, height, 0), .40);
    context.restore();
    const pixels = context.getImageData(0, 0, mask.width, mask.height).data;
    for (let i = 0; i < luma.length; i++) luma[i] = pixels[i * 4] / 255;
  }
  return {
    mask,
    context,
    width,
    height,
    frame,
    luma,
    stride: mask.width + 2 * smokePadding,
    near: buildSmokeDensity(mask.width, mask.height, 7841, 1),
    far: buildSmokeDensity(mask.width, mask.height, 71429, .76)
  };
}

let width = 1;
let height = 1;
let scale = 1;
let ready = false;
const restRevealAlpha = assets.restRevealAlpha ?? .56;
const reveal = { x: 0, y: 0, alpha: restRevealAlpha };
const target = { x: 0, y: 0, alpha: restRevealAlpha };
const tilt = { x: 0, y: 0, active: 0 };
const tiltTarget = { x: 0, y: 0, active: 0 };
let isOverStage = false;
let animationFrame = 0;
let previousTime = 0;
let lastMaskTime = -Infinity;
let stageVisible = true;

function imageCover(context, img, x, y, w, h, alignY = .5) {
  const ratio = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const drawnW = img.naturalWidth * ratio;
  const drawnH = img.naturalHeight * ratio;
  context.drawImage(img, x + (w - drawnW) * .5, y + (h - drawnH) * alignY, drawnW, drawnH);
}

function renderPhotoPlate() {
  const mobile = width < 701;
  plateContext.setTransform(scale, 0, 0, scale, 0, 0);
  plateContext.globalCompositeOperation = "source-over";
  plateContext.globalAlpha = 1;
  plateContext.fillStyle = "#000";
  plateContext.fillRect(0, 0, width, height);
  if (!backdrop.naturalWidth) return;
  if (assets.singlePhoto) {
    plateContext.save();
    plateContext.filter = "grayscale(1)";
    imageCover(plateContext, backdrop, 0, 0, width, height, .15);
    plateContext.restore();
    return;
  }
  if (assets.widePhoto) {
    const faceX = backdrop.naturalWidth * .515;
    const anchorX = width * (mobile ? .15 : .265);
    // Place the face left of the ticket and keep the photo covering the right edge.
    const ratio = Math.max(
      width / backdrop.naturalWidth,
      height / backdrop.naturalHeight,
      (width - anchorX) / (backdrop.naturalWidth - faceX)
    );
    const drawnHeight = backdrop.naturalHeight * ratio;
    plateContext.save();
    plateContext.filter = "grayscale(1)";
    plateContext.drawImage(
      backdrop, anchorX - faceX * ratio, (height - drawnHeight) * .54,
      backdrop.naturalWidth * ratio, drawnHeight
    );
    plateContext.restore();
    return;
  }
  // A faint wide plate gives the mask something to uncover on the far right.
  // The original narrower placement stays in front on desktop.
  plateContext.save();
  plateContext.filter = "grayscale(1) brightness(.61) contrast(1.19)";
  imageCover(plateContext, backdrop, 0, 0, width, height * .91, mobile ? .49 : .54);
  plateContext.restore();

  if (!mobile) {
    leftContext.setTransform(scale, 0, 0, scale, 0, 0);
    leftContext.globalCompositeOperation = "source-over";
    leftContext.clearRect(0, 0, width, height);
    const u = width / 1641;
    leftContext.fillStyle = "#000";
    leftContext.fillRect(0, 0, width, height);
    leftContext.filter = "grayscale(1) brightness(.75) contrast(1.15)";
    imageCover(leftContext, backdrop, 31 * u, 116 * u, 815 * u, 1057 * u);
    leftContext.filter = "none";
    const fade = leftContext.createLinearGradient(width * .35, 0, width * .55, 0);
    fade.addColorStop(0, "#fff");
    fade.addColorStop(1, "#ffffff00");
    leftContext.globalCompositeOperation = "destination-in";
    leftContext.fillStyle = fade;
    leftContext.fillRect(0, 0, width, height);
    plateContext.drawImage(leftPhoto, 0, 0, width, height);
  }
}

function resize() {
  const bounds = stage.getBoundingClientRect();
  width = Math.max(1, bounds.width);
  height = Math.max(1, bounds.height);
  scale = Math.min(devicePixelRatio || 1, 1.35, 1680 / width);
  for (const layer of [canvas, plate, leftPhoto]) {
    layer.width = Math.max(1, Math.round(width * scale));
    layer.height = Math.max(1, Math.round(height * scale));
  }
  smokeMap = ready ? initializeSmokeMap(mask, maskContext, width, height) : null;
  if (!isOverStage) {
    reveal.x = target.x = width * .246;
    reveal.y = target.y = height * .56;
  }
  renderPhotoPlate();
  queueFrame();
}

function fieldOffset(x, y) {
  const col = Math.floor(x);
  const row = Math.floor(y);
  return { col, row, dx: x - col, dy: y - row };
}

function readDensity(field, i, stride, motion) {
  const a = lerp(field[i], field[i + 1], motion.dx);
  const b = lerp(field[i + stride], field[i + stride + 1], motion.dx);
  return lerp(a, b, motion.dy);
}

function renderRevealMask(smokeMap, reveal, radius, t) {
  const { mask, context, width, height, frame, luma, stride, near, far } = smokeMap;
  const data = frame.data;
  data.fill(0);

  // The two banks of smoke drift over the whole stage. Their sample coordinates
  // belong to the scene; only the visibility envelope follows the pointer.
  const nearMotion = fieldOffset(
    smokePadding - 12 * Math.sin(t * .71),
    smokePadding - 9 * Math.sin(t * .58)
  );
  const farMotion = fieldOffset(
    smokePadding + 10 * Math.sin(t * .61 + .8),
    smokePadding + 7 * Math.sin(t * .48 + 1.1)
  );
  const sx = mask.width / width;
  const sy = mask.height / height;
  const x = reveal.x * sx;
  const y = reveal.y * sy;
  const rx = radius * sx * 1.16;
  const ry = radius * sy;
  const left = Math.max(0, Math.floor(x - rx * 1.32));
  const top = Math.max(0, Math.floor(y - ry * 1.32));
  const right = Math.min(mask.width, Math.ceil(x + rx * 1.32));
  const bottom = Math.min(mask.height, Math.ceil(y + ry * 1.32));
  const strength = reveal.alpha * 255;

  for (let row = top; row < bottom; row++) {
    const dy = (row + .5 - y) / ry;
    const dy2 = dy * dy;
    let index = row * mask.width + left;
    let nearIndex = (row + nearMotion.row) * stride + left + nearMotion.col;
    let farIndex = (row + farMotion.row) * stride + left + farMotion.col;
    for (let col = left; col < right; col++, index++, nearIndex++, farIndex++) {
      const dx = (col + .5 - x) / rx;
      const distance = Math.sqrt(dx * dx + dy2);
      if (distance >= 1.32) continue;
      const a = readDensity(near, nearIndex, stride, nearMotion);
      const b = readDensity(far, farIndex, stride, farMotion);
      const density = clamp(.51 + (a * .68 + b * .32 - .52) * 1.53 + luma[index] * .12, 0, 1);
      const reach = .65 + density * .56;
      const feather = 1 - smooth(reach * .37, reach + .11, distance);
      const wisps = smooth(.31, .72, density + (1 - distance) * .24);
      const texture = (.31 + .69 * smooth(.26, .76, density)) * (.32 + .68 * wisps);
      data[index * 4 + 3] = strength * feather * texture;
    }
  }
  context.putImageData(frame, 0, 0);
}

function paintMask(now) {
  if (!ready || !ctx || !smokeMap) return;
  const t = motionPreference.matches ? 0 : now * .00063;
  renderRevealMask(smokeMap, reveal, clamp(width * .25, 148, 415), t);

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.globalAlpha = assets.photoOpacity ?? .35;
  ctx.drawImage(plate, 0, 0, width, height);
  ctx.restore();
  if (smoke.naturalWidth) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = .31 + Math.sin(t * .85 + .3) * .055;
    imageCover(ctx, smoke, ...smokeImagePlacement(width, height, t), .40);
    ctx.restore();
  }
  if (reveal.alpha > 0) paintWordmarkOnPhoto?.();
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(mask, 0, 0, width, height);
  ctx.globalCompositeOperation = "source-over";
  paintWordmarkPhoto?.();
  lastMaskTime = now;
}

function paintTilt() {
  const { x, y, active } = tilt;
  const prop = card.style;
  prop.setProperty("--rotate-x", `${(13 - y * 17).toFixed(2)}deg`);
  prop.setProperty("--rotate-y", `${(x * 18).toFixed(2)}deg`);
  prop.setProperty("--rotate-z", `${(1.1 - x * 3.3).toFixed(2)}deg`);
  prop.setProperty("--lift", `${(-active * 4).toFixed(2)}px`);
  prop.setProperty("--beam-angle", `${(129 + x * 25 + y * 9).toFixed(2)}deg`);
  prop.setProperty("--beam-position", `${(63 - x * 16 + y * 7).toFixed(2)}%`);
  prop.setProperty("--shine", (0.84 + active * .13).toFixed(2));
}

function queueFrame() {
  if (!animationFrame && !document.hidden && stageVisible) animationFrame = requestAnimationFrame(frame);
}
function frame(now) {
  animationFrame = 0;
  const dt = previousTime ? Math.min(48, now - previousTime) : 17;
  previousTime = now;
  const instant = motionPreference.matches;
  const follow = instant ? 1 : 1 - Math.exp(-dt / 112);
  const ease = instant ? 1 : 1 - Math.exp(-dt / 79);
  const tiltMoving = Math.abs(tilt.x - tiltTarget.x) > .001 ||
    Math.abs(tilt.y - tiltTarget.y) > .001 || Math.abs(tilt.active - tiltTarget.active) > .002;
  reveal.x = lerp(reveal.x, target.x, follow);
  reveal.y = lerp(reveal.y, target.y, follow);
  reveal.alpha = lerp(reveal.alpha, target.alpha, follow);
  const revealSettled = !target.alpha && reveal.alpha > 0 && reveal.alpha < .002;
  if (revealSettled) reveal.alpha = 0;
  tilt.x = lerp(tilt.x, tiltTarget.x, ease);
  tilt.y = lerp(tilt.y, tiltTarget.y, ease);
  tilt.active = lerp(tilt.active, tiltTarget.active, ease);
  if (instant || revealSettled || now - lastMaskTime >= 1000 / 32) paintMask(now);
  if (tiltMoving) paintTilt();
  const moving = Math.abs(reveal.x - target.x) > .06 || Math.abs(reveal.y - target.y) > .06 ||
    Math.abs(reveal.alpha - target.alpha) > .002 || tiltMoving;
  if (moving || (ready && !instant && reveal.alpha > 0)) queueFrame();
  else previousTime = 0;
}

function pointReveal(event) {
  const bounds = stage.getBoundingClientRect();
  target.x = clamp(event.clientX - bounds.left, 0, width);
  target.y = clamp(event.clientY - bounds.top, 0, height);
  target.alpha = .98;
  isOverStage = true;
  queueFrame();
}
function restReveal() {
  isOverStage = false;
  target.x = width * .246;
  target.y = height * .56;
  target.alpha = restRevealAlpha;
  queueFrame();
}
function pointTilt(event) {
  const bounds = space.getBoundingClientRect();
  tiltTarget.x = clamp((event.clientX - bounds.left) / bounds.width * 2 - 1, -1, 1);
  tiltTarget.y = clamp((event.clientY - bounds.top) / bounds.height * 2 - 1, -1, 1);
  tiltTarget.active = 1;
  queueFrame();
}
function restTilt() {
  tiltTarget.x = 0;
  tiltTarget.y = 0;
  tiltTarget.active = 0;
  queueFrame();
}

stage.addEventListener("pointermove", pointReveal, { passive: true });
stage.addEventListener("pointerdown", pointReveal, { passive: true });
stage.addEventListener("pointerleave", restReveal);
stage.addEventListener("pointercancel", restReveal);
stage.addEventListener("pointerup", event => {
  if (event.pointerType === "touch") restReveal();
});
space.addEventListener("pointermove", pointTilt, { passive: true });
space.addEventListener("pointerdown", pointTilt, { passive: true });
space.addEventListener("pointerleave", restTilt);
space.addEventListener("pointercancel", restTilt);
space.addEventListener("pointerup", event => {
  if (event.pointerType === "touch") restTilt();
});
space.addEventListener("blur", restTilt);
space.addEventListener("keydown", event => {
  const direction = {
    ArrowUp: [0, -.28],
    ArrowDown: [0, .28],
    ArrowLeft: [-.28, 0],
    ArrowRight: [.28, 0]
  }[event.key];
  if (event.key === "Escape") {
    restTilt();
    restReveal();
  } else if (direction) {
    event.preventDefault();
    tiltTarget.x = clamp(tiltTarget.x + direction[0], -1, 1);
    tiltTarget.y = clamp(tiltTarget.y + direction[1], -1, 1);
    tiltTarget.active = 1;
    queueFrame();
  }
});
window.addEventListener("blur", () => {
  restTilt();
  restReveal();
});
motionPreference.addEventListener("change", event => {
  if (event.matches) setStarMode("still");
  queueFrame();
});
document.addEventListener("visibilitychange", queueFrame);
new IntersectionObserver(([entry]) => {
  stageVisible = entry.isIntersecting;
  modeControl.hidden = !stageVisible;
  queueFrame();
}).observe(stage);
new ResizeObserver(resize).observe(stage);
Promise.allSettled([backdrop.decode(), smoke.decode()]).then(() => {
  ready = Boolean(backdrop.naturalWidth);
  resize();
});
