import { reducedMotion } from "../lib/dom.js";

const MODES = ["focal", "balanced", "payoff"];
const DEFAULT_MODE = "balanced";

/**
 * Prototype switch for how much weight the pass gets (focal, balanced, payoff).
 * In payoff mode the gold "Claim your pass" buttons hand the pass over in place
 * instead of leaving the page. The mode is kept in ?card= so a shared link opens
 * the same view; pressing Payoff again replays the hand-over.
 */
export function initEmphasis({ stage, pass }) {
  const control = document.querySelector(".emphasis-toggle");
  const buttons = [...control.querySelectorAll("[data-emphasis]")];
  const space = stage.querySelector(".pass-space");
  const accent = stage.querySelector(".hero-title-accent");
  const heroButton = stage.querySelector(".hero-actions .button");
  const note = stage.querySelector(".hero-actions p");
  const claimButtons = document.querySelectorAll(".header .button--gold, .hero-actions .button");
  const before = { accent: accent.textContent, button: heroButton.textContent, note: note.innerHTML };
  const after = {
    accent: "Welcome to the family",
    button: "Continue",
    note: 'Pass No. PB-048213 issued <span aria-hidden="true">·</span> +100 XP welcome reward'
  };

  const requested = new URLSearchParams(location.search).get("card");
  let mode = MODES.includes(requested) ? requested : DEFAULT_MODE;
  let claimed = false;

  function render() {
    stage.dataset.emphasis = mode;
    stage.toggleAttribute("data-claimed", claimed);
    const hidden = mode === "payoff" && !claimed;
    if (hidden) pass.rest();
    space.inert = hidden;
    const text = claimed ? after : before;
    accent.textContent = text.accent;
    heroButton.textContent = text.button;
    note.innerHTML = text.note;
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.emphasis === mode));
  }

  function animate(update, claiming = false) {
    if (!document.startViewTransition || reducedMotion.matches) {
      update();
      return;
    }
    const root = document.documentElement;
    root.toggleAttribute("data-claiming", claiming);
    document.startViewTransition(update).finished.finally(() => root.removeAttribute("data-claiming"));
  }

  function setMode(next) {
    mode = next;
    claimed = false;
    const url = new URL(location.href);
    url.searchParams.set("card", next);
    history.replaceState(null, "", url);
    animate(render);
  }

  function claim(event) {
    if (mode !== "payoff" || claimed) return;
    event.preventDefault();
    if (scrollY > 0) scrollTo({ top: 0, behavior: "instant" });
    claimed = true;
    animate(render, true);
  }

  for (const button of buttons) button.addEventListener("click", () => setMode(button.dataset.emphasis));
  for (const button of claimButtons) button.addEventListener("click", claim);
  render();
}
