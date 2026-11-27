import { clamp, lerp, smoothstep } from "../lib/math.js";
import { frameLoop, reducedMotion } from "../lib/dom.js";

/** Shows or hides the pass for keyboard and pointer as it fades in and out. */
export function setPassPresence(space, opacity, pass) {
  space.toggleAttribute("data-visible", opacity > .01);
  const interactive = opacity > .12;
  if (!interactive && !space.inert) pass.rest();
  space.inert = !interactive;
}

/**
 * Scroll version: the stage pins while you scroll the track; the title dims
 * and the pass rises into place.
 */
export function initScrollIntro({ stage, pass }) {
  const track = document.querySelector(".intro-track");
  const space = stage.querySelector(".pass-space");
  const loop = frameLoop(update);

  function update() {
    const travel = Math.max(1, track.offsetHeight - stage.offsetHeight);
    const progress = clamp(-track.getBoundingClientRect().top / travel, 0, 1);
    const instant = reducedMotion.matches;
    const titleFade = instant ? Number(progress >= .5) : smoothstep(.07, .84, progress);
    const passIn = instant ? Number(progress >= .5) : smoothstep(.16, .82, progress);
    stage.style.setProperty("--wordmark-opacity", lerp(1, .1, titleFade).toFixed(3));
    stage.style.setProperty("--pass-opacity", passIn.toFixed(3));
    stage.style.setProperty("--pass-rise", `${instant ? 0 : ((1 - passIn) * 5).toFixed(2)}svh`);
    stage.style.setProperty("--pass-scale", (instant ? .85 : lerp(.78, .85, passIn)).toFixed(3));
    setPassPresence(space, passIn, pass);
  }

  addEventListener("scroll", loop.request, { passive: true });
  addEventListener("resize", loop.request);
  reducedMotion.addEventListener("change", loop.request);
  update();
}

/**
 * Loading version: hold the title until the page, fonts and title artwork are
 * ready (and at least 650 ms have passed), then let the rest of the page in.
 * Gives up waiting after 3.5 s.
 */
export function initLoadingIntro() {
  const root = document.documentElement;
  const gated = document.querySelectorAll(".header, .hero-content, .pass-space, .star-toggle, .how");
  for (const element of gated) element.inert = true;

  const deadline = setTimeout(reveal, 3500);
  const pageLoaded = document.readyState === "complete"
    ? Promise.resolve()
    : new Promise(resolve => addEventListener("load", resolve, { once: true }));
  const titleShown = Promise.allSettled([...document.querySelectorAll(".wordmark img")].map(image => image.decode()))
    .then(() => new Promise(resolve => setTimeout(resolve, 650)));

  function reveal() {
    clearTimeout(deadline);
    root.removeAttribute("data-loading");
    for (const element of gated) element.inert = false;
  }

  Promise.all([pageLoaded, titleShown, document.fonts.ready]).then(reveal);
}

/** Runs `start` now, or once the loading intro has finished. */
export function afterLoading(start) {
  const root = document.documentElement;
  if (!root.hasAttribute("data-loading")) {
    start();
    return;
  }
  const watcher = new MutationObserver(() => {
    if (root.hasAttribute("data-loading")) return;
    watcher.disconnect();
    start();
  });
  watcher.observe(root, { attributeFilter: ["data-loading"] });
}
