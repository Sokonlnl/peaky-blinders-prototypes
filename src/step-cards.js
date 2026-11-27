function initTvGrain() {
  const texture = createCanvas();
  texture.width = texture.height = 160;
  const context = texture.getContext("2d");
  if (!context) return;

  const pixels = context.createImageData(texture.width, texture.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const shade = Math.random() * 255;
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = shade;
    pixels.data[i + 3] = 100 + Math.random() * 65;
  }
  context.putImageData(pixels, 0, 0);
  stage.style.setProperty("--tv-grain", `url("${texture.toDataURL()}")`);
}

function initStepCards() {
  const toggle = document.querySelector(".how-toggle");
  const track = document.querySelector(".intro-track");
  const section = document.querySelector(".how-it-works--cards");
  const footer = stage.querySelector(".hero-content");
  const steps = [...section.querySelectorAll(".how-step")];
  const count = section.querySelector(".steps-count");
  const narrow = matchMedia("(max-width: 800px)");
  const passPosition = .52;
  let current = 0;
  let frameId = 0;
  let expanded = false;

  section.style.setProperty("--step-photo", `url("${assets.city}")`);

  function selectStep(index) {
    current = (index + steps.length) % steps.length;
    steps.forEach((step, position) => step.toggleAttribute("data-current", position === current));
    count.textContent = `${current + 1} / ${steps.length}`;
  }

  function positionSteps() {
    const scene = stage.getBoundingClientRect();
    const top = Math.ceil(header.getBoundingClientRect().bottom - scene.top) + 10;
    const bottom = Math.ceil(scene.bottom - footer.getBoundingClientRect().top) + 14;
    stage.style.setProperty("--steps-top", `${top}px`);
    stage.style.setProperty("--steps-bottom", `${bottom}px`);
  }

  function setExpanded(open) {
    if (expanded === open) return;
    expanded = open;
    if (open) {
      selectStep(0);
    } else if (section.contains(document.activeElement)) {
      toggle.focus({ preventScroll: true });
    }
    section.inert = !open;
    toggle.setAttribute("aria-expanded", String(open));
  }

  function scrollDistance() {
    return Math.max(1, track.offsetHeight - document.documentElement.clientHeight);
  }

  function updateScroll() {
    frameId = 0;
    const progress = clamp(scrollY / scrollDistance(), 0, 1);
    const intro = progress / passPosition;
    const how = (progress - passPosition) / (1 - passPosition);
    const instant = motionPreference.matches;
    const introDone = Number(intro >= .5);
    const handoff = Number(how >= .42);
    const titleFade = instant ? introDone : smooth(.07, .79, intro);
    const passEnter = instant ? introDone : smooth(.16, .82, intro);
    const passExit = instant ? handoff : smooth(.03, .34, how);
    const heading = instant ? handoff : smooth(.18, .42, how);
    const passOpacity = passEnter * (1 - passExit);
    const passVisible = passOpacity > .15;
    if (!passVisible && !space.inert) restTilt();
    space.inert = !passVisible;
    stage.style.setProperty("--intro-title-opacity", lerp(1, .05, titleFade).toFixed(3));
    stage.style.setProperty("--intro-card-opacity", passOpacity.toFixed(3));
    stage.style.setProperty("--intro-card-rise", `${instant ? 0 : (32 * (1 - passEnter) - 24 * passExit).toFixed(1)}px`);
    stage.style.setProperty("--intro-card-scale", (instant ? .85 : lerp(.78, .85, passEnter) - .06 * passExit).toFixed(3));
    stage.toggleAttribute("data-show-steps", heading > 0);
    section.style.setProperty("--steps-opacity", heading.toFixed(3));

    steps.forEach((step, index) => {
      const start = .23 + (narrow.matches ? 0 : index * .105);
      const entry = instant ? handoff : smooth(start, start + .36, how);
      step.style.setProperty("--step-opacity", entry.toFixed(3));
      step.style.setProperty("--step-travel", (1 - entry).toFixed(3));
    });
    setExpanded(heading > .25);
  }

  function queueScroll() {
    if (!frameId) frameId = requestAnimationFrame(updateScroll);
  }

  function goToSteps(open) {
    scrollTo({ top: scrollDistance() * (open ? 1 : passPosition), behavior: motionPreference.matches ? "instant" : "smooth" });
  }

  toggle.addEventListener("click", () => goToSteps(!expanded));
  for (const control of section.querySelectorAll("[data-step-direction]")) {
    control.addEventListener("click", () => selectStep(current + Number(control.dataset.stepDirection)));
  }
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && expanded) goToSteps(false);
  });
  addEventListener("scroll", queueScroll, { passive: true });
  narrow.addEventListener("change", queueScroll);
  motionPreference.addEventListener("change", queueScroll);
  const resize = new ResizeObserver(() => {
    positionSteps();
    queueScroll();
  });
  for (const element of [header, stage, footer]) resize.observe(element);
  selectStep(0);
  positionSteps();
  updateScroll();
}

initTvGrain();
initStepCards();
