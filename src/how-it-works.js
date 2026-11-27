function initHowItWorks() {
  const scene = document.querySelector(".steps-scene");
  const section = scene.closest(".how-it-works");
  const pinned = scene.querySelector(".steps-backdrop");
  const canvas = scene.querySelector(".steps-reveal");
  const context = canvas.getContext("2d");
  const mask = createCanvas();
  const maskContext = mask.getContext("2d");
  const steps = [...scene.querySelectorAll(".how-step")].map(row => ({
    row,
    copy: row.querySelector(".step-copy")
  }));
  const crops = [[0, 0], [.5, .08], [1, .35]];
  const plates = crops.map(() => createCanvas());
  const mixes = [1, 0, 0];
  const photo = assets.stepsPhoto ? new Image() : backdrop;
  if (assets.stepsPhoto) photo.src = assets.stepsPhoto;

  const reveal = { x: 0, y: 0, alpha: 0 };
  let pointer = null;
  let idleTimer = 0;
  let smokeMap = null;
  let photoReady = false;
  let frameId = 0;
  let layoutDirty = true;
  let previousTime = 0;
  let lastPaint = -Infinity;

  function prepareBackdrop(width, height) {
    const scale = Math.min(devicePixelRatio || 1, 1.25);
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ratio = Math.max(canvas.width / photo.naturalWidth, canvas.height / photo.naturalHeight) * 1.5;
    const drawnW = photo.naturalWidth * ratio;
    const drawnH = photo.naturalHeight * ratio;

    for (const [index, [x, y]] of crops.entries()) {
      const plate = plates[index];
      plate.width = canvas.width;
      plate.height = canvas.height;
      const plateContext = plate.getContext("2d");
      plateContext.filter = "grayscale(1) sepia(.18) brightness(.92)";
      plateContext.drawImage(photo, (canvas.width - drawnW) * x, (canvas.height - drawnH) * y, drawnW, drawnH);
    }
    smokeMap = initializeSmokeMap(mask, maskContext, width, height);
  }

  function updateScroll() {
    const viewport = pinned.clientHeight;
    if (!viewport) return;
    const travel = Math.min(44, viewport * .055);
    const instant = motionPreference.matches;
    const offsets = steps.map(({ row }) => {
      const bounds = row.getBoundingClientRect();
      return (bounds.top + bounds.height / 2 - viewport / 2) / viewport;
    });
    const enters = offsets.map(offset => 1 - smooth(.035, .17, offset));
    steps.forEach(({ copy }, index) => {
      const offset = offsets[index];
      // Let the next step fade in before the current one disappears.
      const exit = index + 1 < steps.length
        ? 1 - enters[index + 1]
        : 1 - smooth(.035, .17, -offset);
      const fade = enters[index] * exit;
      const slide = smooth(0, .17, offset) * travel;
      copy.style.setProperty("--step-opacity", fade.toFixed(3));
      copy.style.setProperty("--step-offset", `${slide.toFixed(1)}px`);
      if (index > 0) mixes[index] = instant ? Number(offset * viewport <= 1) : 1 - smooth(0, .19, offset);
    });
  }

  function paintBackdrop(now, instant) {
    const t = instant ? 0 : now * .00063;
    const w = canvas.width;
    const h = canvas.height;
    const radius = clamp(smokeMap.width * .34, 85, 300);
    renderRevealMask(smokeMap, reveal, radius, t);

    context.clearRect(0, 0, w, h);
    context.save();
    plates.forEach((plate, index) => {
      if (mixes[index] === 0) return;
      context.globalAlpha = mixes[index];
      context.drawImage(plate, 0, 0);
    });
    if (smoke.naturalWidth) {
      context.globalCompositeOperation = "screen";
      context.globalAlpha = .29 + Math.sin(t * .85 + .3) * .06;
      imageCover(context, smoke, ...smokeImagePlacement(w, h, t), .40);
    }
    context.globalAlpha = 1;
    context.globalCompositeOperation = "destination-in";
    context.drawImage(mask, 0, 0, w, h);
    context.restore();
    lastPaint = now;
  }

  function render(now) {
    frameId = 0;
    const changed = layoutDirty;
    if (changed) {
      layoutDirty = false;
      updateScroll();
    }
    if (!photoReady || !context || !maskContext || (!pointer && reveal.alpha === 0)) return;
    const bounds = canvas.getBoundingClientRect();
    const x = pointer ? pointer.x - bounds.left : reveal.x;
    const y = pointer ? pointer.y - bounds.top : reveal.y;
    const active = Boolean(pointer && x >= 0 && y >= 0 && x < bounds.width && y < bounds.height);
    if (!active && reveal.alpha === 0) return;
    const resized = !smokeMap || smokeMap.width !== bounds.width || smokeMap.height !== bounds.height;
    if (resized) prepareBackdrop(bounds.width, bounds.height);

    const instant = motionPreference.matches;
    const dt = previousTime ? Math.min(48, now - previousTime) : 17;
    const follow = instant ? 1 : 1 - Math.exp(-dt / 95);
    if (active) {
      reveal.x = reveal.alpha ? lerp(reveal.x, x, follow) : x;
      reveal.y = reveal.alpha ? lerp(reveal.y, y, follow) : y;
    }
    reveal.alpha = lerp(reveal.alpha, active ? 1 : 0, follow);
    if (!active && reveal.alpha < .008) {
      reveal.alpha = 0;
      previousTime = 0;
      context.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    if (instant || changed || resized || now - lastPaint >= 1000 / 32) paintBackdrop(now, instant);
    previousTime = instant ? 0 : now;
    if (!instant) queueSteps();
  }

  function queueSteps() {
    if (!frameId && !document.hidden) frameId = requestAnimationFrame(render);
  }

  function queueLayout() {
    layoutDirty = true;
    queueSteps();
  }

  function positionTitle() {
    section.style.setProperty("--how-title-top", `${Math.ceil(header.getBoundingClientRect().height) + 12}px`);
  }

  function hideReveal() {
    clearTimeout(idleTimer);
    pointer = null;
    queueSteps();
  }

  function trackPointer(event) {
    if (event.pointerType === "touch" && event.type === "pointermove") return;
    const bounds = canvas.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX >= bounds.right ||
        event.clientY < bounds.top || event.clientY >= bounds.bottom) {
      if (pointer) hideReveal();
      return;
    }
    pointer = { x: event.clientX, y: event.clientY };
    clearTimeout(idleTimer);
    idleTimer = setTimeout(hideReveal, event.pointerType === "touch" ? 1450 : 900);
    queueSteps();
  }

  scene.addEventListener("pointermove", trackPointer, { passive: true });
  scene.addEventListener("pointerdown", trackPointer, { passive: true });
  scene.addEventListener("pointerleave", hideReveal);
  scene.addEventListener("pointercancel", hideReveal);
  addEventListener("blur", hideReveal);
  addEventListener("scroll", queueLayout, { passive: true });
  addEventListener("resize", queueLayout);
  document.addEventListener("visibilitychange", queueSteps);
  motionPreference.addEventListener("change", queueLayout);
  new ResizeObserver(positionTitle).observe(header);
  new ResizeObserver(queueLayout).observe(scene);
  document.fonts.ready.then(queueLayout);
  Promise.allSettled([photo.decode(), smoke.decode()]).then(() => {
    photoReady = Boolean(photo.naturalWidth);
    queueSteps();
  });
  positionTitle();
  queueLayout();
}

initHowItWorks();
