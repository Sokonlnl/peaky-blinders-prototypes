import { clamp, smoothstep } from "../lib/math.js";
import { makeCanvas, reducedMotion } from "../lib/dom.js";
import { valueNoise } from "../lib/noise.js";

const FRAME_MS = 31;
const EMIT_MS = 310;
const MIST = [178, 171, 162];
const random = (min, max) => min + (max - min) * Math.random();

/** A soft, slightly lumpy puff to stamp for each smoke particle. */
function makePuff(size = 96) {
  const sprite = makeCanvas(size, size);
  const context = sprite.getContext("2d");
  const pixels = context.createImageData(size, size);
  const centre = (size - 1) / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const distance = Math.hypot(x - centre, y - centre) / centre;
      const lumps = .55 + .45 * valueNoise(x * .09, y * .09, 3) + .2 * (valueNoise(x * .22, y * .22, 9) - .5);
      const alpha = (1 - smoothstep(.15, 1, distance)) ** 1.6 * clamp(lumps, 0, 1);
      const i = (y * size + x) * 4;
      pixels.data[i] = MIST[0];
      pixels.data[i + 1] = MIST[1];
      pixels.data[i + 2] = MIST[2];
      pixels.data[i + 3] = alpha * 255;
    }
  }
  context.putImageData(pixels, 0, 0);
  return sprite;
}

/**
 * Low mist rolling along the bottom of the screen, with a few embers rising through it.
 * One simulation is drawn into a buffer and copied to two canvases: one inside the
 * stage (so it layers under the hero copy) and one fixed to the viewport (for when the
 * stage has scrolled away). The page copy is clipped to whatever the hero copy no longer covers.
 * With followViewport off (TV version) the mist stays in the stage and leaves with it.
 */
export function initGroundMist({ stage, followViewport = true }) {
  const heroLayer = document.querySelector(".mist--hero");
  const pageLayer = document.querySelector(".mist--page");
  if (!heroLayer || !pageLayer) return;
  const heroContext = heroLayer.getContext("2d");
  const pageContext = pageLayer.getContext("2d");
  const buffer = makeCanvas();
  const context = buffer.getContext("2d");
  const puff = makePuff();

  let puffs = [];
  let embers = [];
  let size = 1;
  let haze = null;
  let sinceEmit = 0;
  let frameId = 0;
  let lastFrame = 0;
  let showHero = false;
  let showPage = false;

  function emit(count) {
    const spacing = buffer.width / (count - 1);
    for (let i = 0; i < count; i++) {
      puffs.push({
        x: spacing * (i + random(-.32, .32)),
        y: buffer.height * random(.68, 1.1),
        vx: random(-.015, .02),
        vy: -random(.011, .031),
        grow: random(11, 25) * size * 20 / puff.width,
        life: random(5400, 10200),
        age: 0
      });
    }
  }

  function makeEmber(scattered = false) {
    const life = random(4200, 8300);
    return {
      x: random(0, buffer.width),
      y: buffer.height * (scattered ? random(.42, 1) : random(.9, 1.09)),
      vx: random(-.013, .015),
      vy: random(.009, .028),
      radius: random(.42, 1.02),
      life,
      age: scattered ? life * random(.12, .75) : 0
    };
  }

  function step(dt) {
    for (const p of puffs) {
      const t = p.age / p.life;
      p.x += p.vx * dt;
      // Puffs slow as they spread, so the mist hangs low.
      p.y += p.vy * (1 - Math.sqrt(t)) * dt;
      p.age += dt;
    }
    puffs = puffs.filter(p => p.age < p.life);

    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      e.age += dt;
      e.x += e.vx * dt;
      e.y -= e.vy * dt;
      if (e.age >= e.life || e.y < -4 || e.x < -4 || e.x > buffer.width + 4) embers[i] = makeEmber();
    }
  }

  function draw() {
    const { width, height } = buffer;
    context.clearRect(0, 0, width, height);
    // A faint base ties the separate plumes together.
    context.globalAlpha = 1;
    context.fillStyle = haze;
    context.fillRect(0, 0, width, height);
    for (const p of puffs) {
      const t = p.age / p.life;
      const scale = Math.sqrt(t) * p.grow;
      const drawn = puff.width * scale;
      context.globalAlpha = (1 - Math.abs(1 - 2 * t)) * .12;
      context.drawImage(puff, p.x - drawn / 2, p.y - drawn / 2, drawn, drawn);
    }
    context.fillStyle = "#efc27f";
    for (const e of embers) {
      const t = e.age / e.life;
      context.globalAlpha = .85 * smoothstep(0, .17, t) * (1 - smoothstep(.48, 1, t));
      context.beginPath();
      context.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function copy() {
    if (showHero) {
      heroContext.clearRect(0, 0, buffer.width, buffer.height);
      heroContext.drawImage(buffer, 0, 0);
    }
    if (showPage) {
      pageContext.clearRect(0, 0, buffer.width, buffer.height);
      pageContext.drawImage(buffer, 0, 0);
    }
  }

  // Keep both copies aligned to the bottom of the viewport as the stage scrolls past.
  function position() {
    const strip = pageLayer.getBoundingClientRect();
    const stageBottom = stage.getBoundingClientRect().bottom;
    const covered = followViewport ? clamp(stageBottom - strip.top, 0, strip.height) : strip.height;
    const changed = showHero !== covered > 0 || showPage !== covered < strip.height;
    showHero = covered > 0;
    showPage = covered < strip.height;
    heroLayer.style.setProperty("--mist-offset", `${followViewport ? strip.bottom - stageBottom : 0}px`);
    pageLayer.style.setProperty("--mist-inset", `${covered}px`);
    if (changed) copy();
  }

  function frame(now) {
    frameId = 0;
    if (reducedMotion.matches || document.hidden) return;
    const elapsed = lastFrame ? now - lastFrame : FRAME_MS + 3;
    if (elapsed >= FRAME_MS) {
      lastFrame = now;
      const dt = Math.min(elapsed, 64);
      sinceEmit += dt;
      if (sinceEmit >= EMIT_MS) {
        sinceEmit %= EMIT_MS;
        emit(4);
      }
      step(dt);
      draw();
      copy();
    }
    request();
  }

  function request() {
    if (!frameId && !reducedMotion.matches && !document.hidden) frameId = requestAnimationFrame(frame);
  }

  function resize() {
    const box = pageLayer.getBoundingClientRect();
    const scale = Math.min(1, 900 / Math.max(1, box.width));
    const width = Math.max(1, Math.round(box.width * scale));
    const height = Math.max(1, Math.round(box.height * scale));
    if (buffer.width !== width || buffer.height !== height || !haze) {
      for (const layer of [buffer, heroLayer, pageLayer]) {
        layer.width = width;
        layer.height = height;
      }
      size = clamp(width / 790, .68, 1.12);
      haze = context.createLinearGradient(0, height * .4, 0, height);
      haze.addColorStop(0, `rgb(${MIST.join(" ")} / 0)`);
      haze.addColorStop(.45, `rgb(${MIST.join(" ")} / .022)`);
      haze.addColorStop(1, `rgb(${MIST.join(" ")} / .085)`);
      embers = Array.from({ length: Math.round(clamp(width / 39, 10, 23)) }, () => makeEmber(true));
      // Pre-roll so the mist is already settled on the first frame.
      puffs = [];
      sinceEmit = 0;
      for (let i = 0; i < 10; i++) {
        emit(6);
        step(460);
      }
      draw();
    }
    position();
    copy();
    request();
  }

  function start() {
    resize();
    new ResizeObserver(resize).observe(pageLayer);
    addEventListener("scroll", position, { passive: true });
    reducedMotion.addEventListener("change", request);
    document.addEventListener("visibilitychange", () => {
      lastFrame = 0;
      request();
    });
  }

  return start;
}
