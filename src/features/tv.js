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
 * After that the screen scrolls away and the page sections follow.
 * "How it works" in the header jumps between the pass and the cards.
 */
export function initTv({ stage, header, pass, photo }) {
  const track = document.querySelector(".intro-track");
  const section = stage.querySelector(".how--cards");
  const footer = stage.querySelector(".hero-content");
  const space = stage.querySelector(".pass-space");
  const link = document.querySelector("[data-how-link]");
  const cards = [...section.querySelectorAll(".how-step")];
  const count = section.querySelector(".how-count");
  const narrow = matchMedia("(max-width: 800px)");
  const loop = frameLoop(update);
  let current = 0;
  let open = false;

  initFilmGrain(stage, { opacity: .12, size: .8 });
  section.style.setProperty("--step-photo", `url("${photo}")`);

  function select(index) {
    current = (index + cards.length) % cards.length;
    cards.forEach((card, position) => card.toggleAttribute("data-current", position === current));
    count.textContent = `${current + 1} / ${cards.length}`;
  }

  // Fit the cards between the header and the call to action. The header stays
  // put when the screen scrolls away, so measure from where the screen is pinned.
  function measure() {
    const screen = stage.getBoundingClientRect();
    const pinnedTop = parseFloat(getComputedStyle(stage).top) || 0;
    const top = Math.ceil(header.getBoundingClientRect().bottom - pinnedTop) + 10;
    const bottom = Math.ceil(screen.bottom - footer.getBoundingClientRect().top) + 14;
    stage.style.setProperty("--steps-top", `${top}px`);
    stage.style.setProperty("--steps-bottom", `${bottom}px`);
  }

  function setOpen(next) {
    if (open === next) return;
    open = next;
    if (open) select(0);
    else if (section.contains(document.activeElement)) link.focus({ preventScroll: true });
    section.inert = !open;
    link.setAttribute("aria-current", String(open));
  }

  const distance = () => Math.max(1, track.offsetHeight - document.documentElement.clientHeight);

  function update() {
    const end = distance();
    const progress = clamp(scrollY / end, 0, 1);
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

    stage.toggleAttribute("data-show-steps", heading > 0);
    section.style.setProperty("--steps-opacity", heading.toFixed(3));
    const past = scrollY - end;
    const departure = clamp(past / (innerHeight * .45), 0, 1);
    const drift = 1 - clamp(outro, 0, 1) - departure * .32;
    cards.forEach((card, index) => {
      const start = .23 + (narrow.matches ? 0 : index * .105);
      const entry = instant ? cardsDone : smoothstep(start, start + .36, outro);
      const parallax = instant || narrow.matches ? 0 : STEP_PARALLAX[index] * drift;
      card.style.setProperty("--step-opacity", entry.toFixed(3));
      card.style.setProperty("--step-travel", (1 - entry).toFixed(3));
      card.style.setProperty("--step-parallax", `${parallax.toFixed(1)}px`);
    });
    // Past the end of the sequence the screen is leaving: the cards close and the
    // header takes its backdrop for the sections below.
    setOpen(heading > .25 && past < innerHeight * .4);
    header.toggleAttribute("data-past-screen", past > 4);
  }

  function goTo(cardsShowing) {
    scrollTo({
      top: distance() * (cardsShowing ? 1 : PASS_AT),
      behavior: reducedMotion.matches ? "instant" : "smooth"
    });
  }

  link.addEventListener("click", event => {
    event.preventDefault();
    goTo(!open);
  });
  for (const button of section.querySelectorAll("[data-step]")) {
    button.addEventListener("click", () => select(current + Number(button.dataset.step)));
  }
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && open) goTo(false);
  });
  addEventListener("scroll", loop.request, { passive: true });
  narrow.addEventListener("change", loop.request);
  reducedMotion.addEventListener("change", loop.request);
  const resize = new ResizeObserver(() => {
    measure();
    loop.request();
  });
  for (const element of [header, stage, footer]) resize.observe(element);

  select(0);
  measure();
  update();
}
