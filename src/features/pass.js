import { clamp, follow, lerp } from "../lib/math.js";
import { frameLoop, reducedMotion } from "../lib/dom.js";

const KEY_STEP = .28;
const keys = {
  ArrowUp: [0, -KEY_STEP],
  ArrowDown: [0, KEY_STEP],
  ArrowLeft: [-KEY_STEP, 0],
  ArrowRight: [KEY_STEP, 0]
};

/**
 * Tilts the pass toward the pointer (or arrow keys) and swings the light beam
 * across its face. Tilt is in [-1, 1] on each axis; `active` lifts the card.
 */
export function createPass(space, { onReset } = {}) {
  const card = space.querySelector(".pass");
  const tilt = { x: 0, y: 0, active: 0 };
  const target = { x: 0, y: 0, active: 0 };
  const loop = frameLoop(tick);
  let lastTime = 0;

  function apply() {
    const { x, y, active } = tilt;
    const style = card.style;
    style.setProperty("--rotate-x", `${(13 - y * 17).toFixed(2)}deg`);
    style.setProperty("--rotate-y", `${(x * 18).toFixed(2)}deg`);
    style.setProperty("--rotate-z", `${(1.1 - x * 3.3).toFixed(2)}deg`);
    style.setProperty("--lift", `${(-active * 4).toFixed(2)}px`);
    style.setProperty("--beam-angle", `${(129 + x * 25 + y * 9).toFixed(2)}deg`);
    style.setProperty("--beam-position", `${(63 - x * 16 + y * 7).toFixed(2)}%`);
    style.setProperty("--shine", (.84 + active * .13).toFixed(2));
  }

  function tick(now) {
    const dt = lastTime ? Math.min(48, now - lastTime) : 17;
    lastTime = now;
    const amount = reducedMotion.matches ? 1 : follow(dt, 79);
    tilt.x = lerp(tilt.x, target.x, amount);
    tilt.y = lerp(tilt.y, target.y, amount);
    tilt.active = lerp(tilt.active, target.active, amount);
    apply();
    const moving = Math.abs(tilt.x - target.x) > .001 || Math.abs(tilt.y - target.y) > .001 ||
      Math.abs(tilt.active - target.active) > .002;
    if (moving) loop.request();
    else lastTime = 0;
  }

  function aim(x, y) {
    target.x = clamp(x, -1, 1);
    target.y = clamp(y, -1, 1);
    target.active = 1;
    loop.request();
  }

  function pointAt(event) {
    const box = space.getBoundingClientRect();
    aim((event.clientX - box.left) / box.width * 2 - 1, (event.clientY - box.top) / box.height * 2 - 1);
  }

  function rest() {
    Object.assign(target, { x: 0, y: 0, active: 0 });
    loop.request();
  }

  space.addEventListener("pointermove", pointAt, { passive: true });
  space.addEventListener("pointerdown", pointAt, { passive: true });
  space.addEventListener("pointerleave", rest);
  space.addEventListener("pointercancel", rest);
  space.addEventListener("pointerup", event => {
    if (event.pointerType === "touch") rest();
  });
  space.addEventListener("blur", rest);
  space.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      rest();
      onReset?.();
      return;
    }
    const step = keys[event.key];
    if (!step) return;
    event.preventDefault();
    aim(target.x + step[0], target.y + step[1]);
  });
  addEventListener("blur", rest);

  return { rest };
}
