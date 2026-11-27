import smoke from "./assets/images/smoke.webp";
import { createBackdrop } from "./features/backdrop.js";
import { initHeader, initStarToggle, renderStars } from "./features/chrome.js";
import { initGroundMist } from "./features/ground-mist.js";
import { initHowItWorks } from "./features/how-it-works.js";
import { afterLoading, initLoadingIntro, initScrollIntro } from "./features/intros.js";
import { createPass } from "./features/pass.js";
import { initTv } from "./features/tv.js";
import { createWordmark } from "./features/wordmark.js";

/**
 * Wires up one version of the page.
 *
 * photo          backdrop photograph URL
 * framing        how the photo sits on the stage: "portrait", "wide" or "fill"
 * photoOpacity   strength of the photo inside the smoke
 * restAlpha      how much smoke stays visible when the pointer leaves (0 = none)
 * howPhoto       photo behind the scrolling How it works steps
 * intro          "loading", "scroll", "tv" or undefined for the classic layout
 * cursorTitle    the pointer reveals the title in the smoke instead of tinting it
 */
export function mountPage({ photo, framing, photoOpacity, restAlpha, howPhoto, intro, cursorTitle = false }) {
  const stage = document.querySelector("#stage");
  const header = initHeader();
  renderStars(stage);
  initStarToggle(stage);

  // The title and the backdrop share frames, so each needs a handle on the other.
  const titleElement = stage.querySelector(".wordmark");
  let title = null;
  const backdrop = createBackdrop({
    stage,
    photo,
    smoke,
    framing,
    photoOpacity,
    restAlpha,
    underMask: titleElement && cursorTitle ? context => title.paintOnPhoto(context) : undefined,
    afterPaint: titleElement && !cursorTitle ? canvas => title.copyInk(canvas) : undefined
  });
  if (titleElement) title = createWordmark(titleElement, stage, backdrop);

  const pass = createPass(stage.querySelector(".pass-space"), { onReset: backdrop.rest });

  if (intro === "loading") initLoadingIntro();
  if (intro === "scroll") initScrollIntro({ stage, pass });
  if (intro === "tv") initTv({ stage, header, pass, photo });
  if (howPhoto) afterLoading(() => initHowItWorks({ header, photo: howPhoto, smoke }));
  if (titleElement) {
    const startMist = initGroundMist({ stage, followViewport: intro !== "tv" });
    if (startMist) afterLoading(startMist);
  }

  return { stage, header, pass, backdrop };
}
