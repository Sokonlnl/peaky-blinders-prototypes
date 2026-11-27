import { clamp, lerp, smoothstep } from "../lib/math.js";
import { frameLoop, reducedMotion } from "../lib/dom.js";
import { initFilmGrain } from "./film-grain.js";
import { setPassPresence } from "./intros.js";

// Share of the scroll track spent on title → pass; the rest is pass → cards.
const PASS_AT = .52;
const STEP_PARALLAX = [8, 18, 28];

/**
 * TV version. Scrolling plays one sequence on the pinned screen:
 * title dims → pass rises in → pass lifts away → How it works cards fan in.
 * Levels, partners and the footer then travel through the same screen.
 * "How it works" in the header jumps between the pass and the cards.
 */
export function initTv({ stage, header, pass, photo }) {
  const track = document.querySelector(".intro-track");
  const section = stage.querySelector(".how--cards");
  const panelWindow = stage.querySelector(".tv-panel-window");
  const panelFlow = panelWindow.querySelector(".tv-panel-flow");
  const footer = stage.querySelector(".hero-content");
  const space = stage.querySelector(".pass-space");
  const link = document.querySelector("[data-how-link]");
  const cards = [...section.querySelectorAll(".how-step")];
  const count = section.querySelector(".how-count");
  const narrow = matchMedia("(max-width: 800px)");
  const loop = frameLoop(update);
  const panelLinks = [...header.querySelectorAll('a[href="#levels"], a[href="#venues"]')];
  let introDistance = 1;
  let panelHeight = 0;
  let panelTravel = 0;
  let current = 0;
  let open = false;

  initFilmGrain(stage, { opacity: .12, size: .8 });
  section.style.setProperty("--step-photo", `url("${photo}")`);

  function select(index) {
    current = (index + cards.length) % cards.length;
    cards.forEach((card, position) => card.toggleAttribute("data-current", position === current));
    count.textContent = `${current + 1} / ${cards.length}`;
  }

  // The cards and panels share the space between the fixed header and CTA.
  function measure() {
    const screen = stage.getBoundingClientRect();
    const top = Math.ceil(header.getBoundingClientRect().bottom - screen.top) + 10;
    const bottom = Math.ceil(screen.bottom - footer.getBoundingClientRect().top) + 14;
    stage.style.setProperty("--steps-top", `${top}px`);
    stage.style.setProperty("--steps-bottom", `${bottom}px`);
    panelHeight = panelWindow.clientHeight;
    panelTravel = Math.max(panelHeight, panelFlow.offsetHeight);
    track.style.setProperty("--tv-panel-travel", `${panelTravel}px`);
    introDistance = Math.max(1, track.offsetHeight - document.documentElement.clientHeight - panelTravel);
  }

  function setOpen(next) {
    if (open === next) return;
    open = next;
    if (open) select(0);
    else if (section.contains(document.activeElement)) link.focus({ preventScroll: true });
    section.inert = !open;
    link.setAttribute("aria-current", String(open));
  }

  function update() {
    const progress = clamp(scrollY / introDistance, 0, 1);
    const intro = progress / PASS_AT;
    const outro = (progress - PASS_AT) / (1 - PASS_AT);
    const instant = reducedMotion.matches;
    const introDone = Number(intro >= .5);
    const cardsDone = Number(outro >= .42);

    const titleFade = instant ? introDone : smoothstep(.07, .79, intro);
    const passIn = instant ? introDone : smoothstep(.16, .82, intro);
    const passOut = instant ? cardsDone : smoothstep(.03, .34, outro);
    const heading = instant ? cardsDone : smoothstep(.18, .42, outro);
    const passOpacity = passIn * (1 - passOut);

    stage.style.setProperty("--wordmark-opacity", lerp(1, .05, titleFade).toFixed(3));
    stage.style.setProperty("--pass-opacity", passOpacity.toFixed(3));
    stage.style.setProperty("--pass-rise", `${instant ? 0 : (32 * (1 - passIn) - 24 * passOut).toFixed(1)}px`);
    stage.style.setProperty("--pass-scale", (instant ? .85 : lerp(.78, .85, passIn) - .06 * passOut).toFixed(3));
    setPassPresence(space, passOpacity > .15 ? passOpacity : 0, pass);

    const past = scrollY - introDistance;
    const fadeDistance = Math.max(1, Math.min(panelHeight * .7, 230));
    const departure = instant ? Number(past > 0) : smoothstep(0, fadeDistance, past);
    const stepsOpacity = heading * (1 - departure);
    stage.toggleAttribute("data-show-steps", stepsOpacity > 0);
    section.style.setProperty("--steps-opacity", stepsOpacity.toFixed(3));
    stage.toggleAttribute("data-show-panels", past > 0);
    panelWindow.inert = past <= 0;
    const panelY = panelHeight - clamp(past, 0, panelTravel);
    panelFlow.style.setProperty("--tv-panel-y", `${panelY}px`);
    const drift = 1 - clamp(outro, 0, 1) - departure * .32;
    cards.forEach((card, index) => {
      const start = .23 + (narrow.matches ? 0 : index * .105);
      const entry = instant ? cardsDone : smoothstep(start, start + .36, outro);
      const parallax = instant || narrow.matches ? 0 : STEP_PARALLAX[index] * drift;
      card.style.setProperty("--step-opacity", entry.toFixed(3));
      card.style.setProperty("--step-travel", (1 - entry).toFixed(3));
      card.style.setProperty("--step-parallax", `${parallax.toFixed(1)}px`);
    });
    setOpen(stepsOpacity > .25);
  }

  function goTo(top, behavior = reducedMotion.matches ? "instant" : "smooth") {
    scrollTo({ top, behavior });
  }

  function panelPosition(id) {
    const target = document.getElementById(id);
    return introDistance + Math.min(panelHeight + target.offsetTop, panelTravel);
  }

  function scrollToHash() {
    const hash = location.hash;
    if (panelLinks.some(anchor => anchor.hash === hash)) goTo(panelPosition(hash.slice(1)), "instant");
    if (hash === "#how-it-works") goTo(introDistance, "instant");
    if (hash === "#top") goTo(0, "instant");
  }

  link.addEventListener("click", event => {
    event.preventDefault();
    goTo(introDistance * (open ? PASS_AT : 1));
  });
  for (const anchor of panelLinks) {
    anchor.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (location.hash !== anchor.hash) history.pushState(null, "", anchor.hash);
      goTo(panelPosition(anchor.hash.slice(1)));
    });
  }
  addEventListener("hashchange", scrollToHash);
  panelWindow.addEventListener("focusin", ({ target }) => {
    const windowBounds = panelWindow.getBoundingClientRect();
    const bounds = target.getBoundingClientRect();
    if (bounds.top < windowBounds.top + 12) goTo(scrollY + bounds.top - windowBounds.top - 12, "instant");
    else if (bounds.bottom > windowBounds.bottom - 12) goTo(scrollY + bounds.bottom - windowBounds.bottom + 12, "instant");
  });
  for (const button of section.querySelectorAll("[data-step]")) {
    button.addEventListener("click", () => select(current + Number(button.dataset.step)));
  }
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && open) goTo(introDistance * PASS_AT);
  });
  addEventListener("scroll", loop.request, { passive: true });
  narrow.addEventListener("change", loop.request);
  reducedMotion.addEventListener("change", loop.request);
  const resize = new ResizeObserver(() => {
    measure();
    loop.request();
  });
  for (const element of [header, stage, footer, panelFlow]) resize.observe(element);

  select(0);
  measure();
  scrollToHash();
  update();
}
