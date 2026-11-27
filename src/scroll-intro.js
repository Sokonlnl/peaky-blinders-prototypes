function initScrollIntro() {
  const track = document.querySelector(".intro-track");
  let scrollFrame = 0;

  function updateIntro() {
    scrollFrame = 0;
    const travel = Math.max(1, track.offsetHeight - stage.offsetHeight);
    const progress = clamp(-track.getBoundingClientRect().top / travel, 0, 1);
    const reduced = motionPreference.matches;
    const titleFade = reduced ? Number(progress >= .5) : smooth(.07, .84, progress);
    const cardAmount = reduced ? Number(progress >= .5) : smooth(.16, .82, progress);

    stage.style.setProperty("--intro-title-opacity", lerp(1, .1, titleFade).toFixed(3));
    stage.style.setProperty("--intro-card-opacity", cardAmount.toFixed(3));
    stage.style.setProperty("--intro-card-rise", `${reduced ? 0 : ((1 - cardAmount) * 5).toFixed(2)}svh`);
    stage.style.setProperty("--intro-card-scale", (reduced ? .85 : lerp(.78, .85, cardAmount)).toFixed(3));
    space.toggleAttribute("data-visible", cardAmount > .01);
    space.toggleAttribute("inert", cardAmount <= .12);
  }

  function queueIntro() {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateIntro);
  }

  addEventListener("scroll", queueIntro, { passive: true });
  addEventListener("resize", queueIntro);
  motionPreference.addEventListener("change", queueIntro);
  updateIntro();
}

initScrollIntro();
