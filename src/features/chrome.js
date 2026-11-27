import stars from "../data/stars.json";
import { reducedMotion } from "../lib/dom.js";

const SVG = "http://www.w3.org/2000/svg";

/** Darkens the header backdrop once the page has scrolled. */
export function initHeader() {
  const shell = document.querySelector(".header-shell");
  const update = () => shell.toggleAttribute("data-scrolled", scrollY > 8);
  addEventListener("scroll", update, { passive: true });
  update();
  return shell;
}

/**
 * Places the stars at their Figma artboard coordinates. Each star is
 * [x, y, diameter, opacity, colour, hasHalo]; bigger stars sit on nearer layers
 * so they drift further in Drift mode.
 */
export function renderStars(stage) {
  const layers = Object.fromEntries([...stage.querySelectorAll(".stars-layer")].map(layer => [layer.dataset.depth, layer]));
  for (const [x, y, diameter, opacity, colour, halo] of stars) {
    const star = document.createElementNS(SVG, "circle");
    star.setAttribute("cx", x);
    star.setAttribute("cy", y);
    star.setAttribute("r", diameter / 2);
    star.setAttribute("fill", halo ? "url(#star-halo)" : `#${colour}`);
    star.setAttribute("opacity", opacity);
    const depth = diameter > 3.2 || halo ? "near" : diameter > 1.85 ? "middle" : "far";
    layers[depth].append(star);
  }
}

/** The Still / Drift switch in the corner. Hidden while the stage is off screen. */
export function initStarToggle(stage) {
  const control = document.querySelector(".star-toggle");
  if (!control) return;
  const buttons = [...control.querySelectorAll("[data-stars]")];

  function setMode(mode) {
    stage.dataset.stars = mode;
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.stars === mode));
  }

  for (const button of buttons) button.addEventListener("click", () => setMode(button.dataset.stars));
  reducedMotion.addEventListener("change", event => {
    if (event.matches) setMode("still");
  });
  new IntersectionObserver(([entry]) => {
    control.hidden = !entry.isIntersecting;
  }).observe(stage);
  setMode("still");
}
