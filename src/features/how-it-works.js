import { clamp, follow, lerp, smoothstep } from "../lib/math.js";
import { frameLoop, loadImage, makeCanvas, reducedMotion } from "../lib/dom.js";
import { SmokeMask, drawSmoke } from "./smoke.js";

const MASK_FPS = 32;
// Each step shows a different crop of the same photo: [horizontal, vertical] alignment.
const CROPS = [[0, 0], [.5, .08], [1, .35]];

/**
 * How it works, scroll version. Steps fade and slide in turn as they pass the
 * middle of the screen. Behind them, a pinned photo shows through smoke wherever
 * the pointer is, cross-fading to a new crop for each step.
 */
export function initHowItWorks({ header, photo: photoUrl, smoke: smokeUrl }) {
  const section = document.querySelector(".how");
  const scene = section.querySelector(".how-scene");
  const pinned = scene.querySelector(".how-backdrop");
  const canvas = scene.querySelector(".how-reveal");
  const context = canvas.getContext("2d");
  const steps = [...scene.querySelectorAll(".how-step")].map(row => ({ row, copy: row.querySelector(".step") }));
  const plates = CROPS.map(() => makeCanvas());
  const mixes = [1, 0, 0];
  const loop = frameLoop(render);
  const reveal = { x: 0, y: 0, alpha: 0 };

  let photo = null;
  let smoke = null;
  let mask = null;
  let pointer = null;
  let idleTimer = 0;
  let layoutDirty = true;
  let lastTime = 0;
  let lastPaint = -Infinity;
  let plateSize = "";

  function preparePlates(width, height) {
    const scale = Math.min(devicePixelRatio || 1, 1.25);
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ratio = Math.max(canvas.width / photo.naturalWidth, canvas.height / photo.naturalHeight) * 1.5;
    const drawnWidth = photo.naturalWidth * ratio;
    const drawnHeight = photo.naturalHeight * ratio;
    CROPS.forEach(([alignX, alignY], index) => {
      const plate = plates[index];
      plate.width = canvas.width;
      plate.height = canvas.height;
      const plateContext = plate.getContext("2d");
      plateContext.filter = "grayscale(1) sepia(.18) brightness(.92)";
      plateContext.drawImage(photo, (canvas.width - drawnWidth) * alignX, (canvas.height - drawnHeight) * alignY, drawnWidth, drawnHeight);
    });
    mask.resize(width, height);
    plateSize = `${width}x${height}`;
  }

  // Opacity and offset for each step, plus which photo crop is showing.
  function layoutSteps() {
    const viewport = pinned.clientHeight;
    if (!viewport) return;
    const travel = Math.min(44, viewport * .055);
    const instant = reducedMotion.matches;
    const offsets = steps.map(({ row }) => {
      const box = row.getBoundingClientRect();
      return (box.top + box.height / 2 - viewport / 2) / viewport;
    });
    const entered = offsets.map(offset => 1 - smoothstep(.035, .17, offset));
    steps.forEach(({ copy }, index) => {
      const offset = offsets[index];
      // The next step starts fading in before this one has gone.
      const leaving = index + 1 < steps.length ? 1 - entered[index + 1] : 1 - smoothstep(.035, .17, -offset);
      copy.style.setProperty("--step-opacity", (entered[index] * leaving).toFixed(3));
      copy.style.setProperty("--step-offset", `${(smoothstep(0, .17, offset) * travel).toFixed(1)}px`);
      if (index > 0) mixes[index] = instant ? Number(offset * viewport <= 1) : 1 - smoothstep(0, .19, offset);
    });
  }

  function paint(now, instant) {
    const time = instant ? 0 : now * .00063;
    const shape = mask.render({ ...reveal, radius: clamp(mask.width * .34, 85, 300), time });
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.save();
    plates.forEach((plate, index) => {
      if (!mixes[index]) return;
      context.globalAlpha = mixes[index];
      context.drawImage(plate, 0, 0);
    });
    drawSmoke(context, smoke, canvas.width, canvas.height, time, .29 + Math.sin(time * .85 + .3) * .06);
    context.globalAlpha = 1;
    context.globalCompositeOperation = "destination-in";
    context.drawImage(shape, 0, 0, canvas.width, canvas.height);
    context.restore();
    lastPaint = now;
  }

  function render(now) {
    const relaidOut = layoutDirty;
    if (layoutDirty) {
      layoutDirty = false;
      layoutSteps();
    }
    if (!mask || (!pointer && reveal.alpha === 0)) return;

    const box = canvas.getBoundingClientRect();
    const x = pointer ? pointer.x - box.left : reveal.x;
    const y = pointer ? pointer.y - box.top : reveal.y;
    const active = Boolean(pointer && x >= 0 && y >= 0 && x < box.width && y < box.height);
    if (!active && reveal.alpha === 0) return;
    const resized = plateSize !== `${box.width}x${box.height}`;
    if (resized) preparePlates(box.width, box.height);

    const instant = reducedMotion.matches;
    const dt = lastTime ? Math.min(48, now - lastTime) : 17;
    const amount = instant ? 1 : follow(dt, 95);
    if (active) {
      // Appear where the pointer is rather than gliding in from the last spot.
      reveal.x = reveal.alpha ? lerp(reveal.x, x, amount) : x;
      reveal.y = reveal.alpha ? lerp(reveal.y, y, amount) : y;
    }
    reveal.alpha = lerp(reveal.alpha, active ? 1 : 0, amount);
    if (!active && reveal.alpha < .008) {
      reveal.alpha = 0;
      lastTime = 0;
      context.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    if (instant || relaidOut || resized || now - lastPaint >= 1000 / MASK_FPS) paint(now, instant);
    lastTime = instant ? 0 : now;
    if (!instant) request();
  }

  function request() {
    if (!document.hidden) loop.request();
  }

  function relayout() {
    layoutDirty = true;
    request();
  }

  function hide() {
    clearTimeout(idleTimer);
    pointer = null;
    request();
  }

  // The smoke shows while the pointer moves and clears after it has been still for a moment.
  function track(event) {
    if (event.pointerType === "touch" && event.type === "pointermove") return;
    const box = canvas.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX < box.right &&
      event.clientY >= box.top && event.clientY < box.bottom;
    if (!inside) {
      if (pointer) hide();
      return;
    }
    pointer = { x: event.clientX, y: event.clientY };
    clearTimeout(idleTimer);
    idleTimer = setTimeout(hide, event.pointerType === "touch" ? 1450 : 900);
    request();
  }

  // Keep the sticky title just under the header, whatever height the header ends up.
  function placeTitle() {
    section.style.setProperty("--how-title-top", `${Math.ceil(header.getBoundingClientRect().height) + 12}px`);
  }

  scene.addEventListener("pointermove", track, { passive: true });
  scene.addEventListener("pointerdown", track, { passive: true });
  scene.addEventListener("pointerleave", hide);
  scene.addEventListener("pointercancel", hide);
  addEventListener("blur", hide);
  addEventListener("scroll", relayout, { passive: true });
  addEventListener("resize", relayout);
  document.addEventListener("visibilitychange", request);
  reducedMotion.addEventListener("change", relayout);
  new ResizeObserver(placeTitle).observe(header);
  new ResizeObserver(relayout).observe(scene);
  document.fonts.ready.then(relayout);

  Promise.all([loadImage(photoUrl), loadImage(smokeUrl)]).then(([loadedPhoto, loadedSmoke]) => {
    photo = loadedPhoto;
    smoke = loadedSmoke;
    if (photo.naturalWidth) mask = new SmokeMask(smoke);
    request();
  });

  placeTitle();
  relayout();
}
