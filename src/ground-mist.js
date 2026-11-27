function initGroundMist() {
  const heroLayer = document.querySelector(".ground-mist--hero");
  const pageLayer = document.querySelector(".ground-mist--page");
  const heroContext = heroLayer.getContext("2d");
  const pageContext = pageLayer.getContext("2d");
  const buffer = createCanvas();
  const context = buffer.getContext("2d");
  if (!heroContext || !pageContext || !context) return;

  let machine;
  let particles = [];
  let plumeOptions;
  let emissionTime = 0;
  let frameId = 0;
  let lastFrame = 0;
  let showHero = false;
  let showPage = false;
  const random = (min, max) => min + (max - min) * Math.random();

  function emitSmoke(count) {
    const spacing = buffer.width / (count - 1);
    for (let i = 0; i < count; i++) {
      const x = spacing * (i + random(-.32, .32));
      machine.addSmoke(x, buffer.height * random(.68, 1.10), 1, plumeOptions);
    }
  }

  function makeParticle(seed = false) {
    const lifetime = random(4200, 8300);
    return {
      x: random(0, buffer.width),
      y: buffer.height * (seed ? random(.42, 1) : random(.90, 1.09)),
      dx: random(-.013, .015),
      dy: random(.009, .028),
      radius: random(.42, 1.02),
      lifetime,
      age: seed ? lifetime * random(.12, .75) : 0
    };
  }

  function paintParticles(dt) {
    context.save();
    context.fillStyle = "#efc27f";
    for (let i = 0; i < particles.length; i++) {
      let particle = particles[i];
      particle.age += dt;
      particle.x += particle.dx * dt;
      particle.y -= particle.dy * dt;
      if (particle.age >= particle.lifetime || particle.y < -4 || particle.x < -4 || particle.x > buffer.width + 4) {
        particle = particles[i] = makeParticle();
      }
      const life = particle.age / particle.lifetime;
      context.globalAlpha = .85 * smooth(0, .17, life) * (1 - smooth(.48, 1, life));
      context.beginPath();
      context.arc(particle.x, particle.y, particle.radius, 0, 2 * Math.PI);
      context.fill();
    }
    context.restore();
  }

  function copyFrame() {
    if (!machine) return;
    if (showHero) {
      heroContext.clearRect(0, 0, buffer.width, buffer.height);
      heroContext.drawImage(buffer, 0, 0);
    }
    if (showPage) {
      pageContext.clearRect(0, 0, buffer.width, buffer.height);
      pageContext.drawImage(buffer, 0, 0);
    }
  }

  function positionLayers() {
    const strip = pageLayer.getBoundingClientRect();
    const stageBottom = stage.getBoundingClientRect().bottom;
    const covered = clamp(stageBottom - strip.top, 0, strip.height);
    const changed = showHero !== (covered > 0) || showPage !== (covered < strip.height);
    showHero = covered > 0;
    showPage = covered < strip.height;
    // Keep both canvases aligned to the viewport while the hero scrolls past the strip.
    heroLayer.style.setProperty("--mist-offset", `${strip.bottom - stageBottom}px`);
    pageLayer.style.setProperty("--mist-inset", `${covered}px`);
    if (changed) copyFrame();
  }

  function render(now) {
    frameId = 0;
    if (motionPreference.matches || document.hidden) return;
    const elapsed = lastFrame ? now - lastFrame : 34;
    if (elapsed >= 31) {
      lastFrame = now;
      const dt = Math.min(elapsed, 64);
      emissionTime += dt;
      if (emissionTime >= 310) {
        emissionTime %= 310;
        emitSmoke(4);
      }
      machine.step(dt);
      paintParticles(dt);
      copyFrame();
    }
    queueFrame();
  }

  function queueFrame() {
    if (!frameId && machine && !motionPreference.matches && !document.hidden) frameId = requestAnimationFrame(render);
  }

  function sizeMist() {
    const bounds = pageLayer.getBoundingClientRect();
    const scale = Math.min(1, 900 / Math.max(1, bounds.width));
    const mistWidth = Math.max(1, Math.round(bounds.width * scale));
    const mistHeight = Math.max(1, Math.round(bounds.height * scale));
    if (!machine || buffer.width !== mistWidth || buffer.height !== mistHeight) {
      for (const layer of [buffer, heroLayer, pageLayer]) {
        layer.width = mistWidth;
        layer.height = mistHeight;
      }
      machine = window.SmokeMachine(context, [178, 171, 162]);
      // A faint base connects the plumes as they move apart.
      const haze = context.createLinearGradient(0, mistHeight * .4, 0, mistHeight);
      haze.addColorStop(0, "rgba(178, 171, 162, 0)");
      haze.addColorStop(.45, "rgba(178, 171, 162, .022)");
      haze.addColorStop(1, "rgba(178, 171, 162, .085)");
      machine.setPreDrawCallback(() => {
        context.save();
        context.globalAlpha = 1;
        context.fillStyle = haze;
        context.fillRect(0, 0, mistWidth, mistHeight);
        context.restore();
      });
      const plumeSize = clamp(mistWidth / 790, .68, 1.12);
      plumeOptions = {
        minVx: -.015, maxVx: .020,
        minVy: -.031, maxVy: -.011,
        minScale: 11 * plumeSize, maxScale: 25 * plumeSize,
        minLifetime: 5400, maxLifetime: 10200
      };
      particles = Array.from({ length: Math.round(clamp(mistWidth / 39, 10, 23)) }, () => makeParticle(true));
      emissionTime = 0;
      for (let i = 0; i < 10; i++) {
        emitSmoke(6);
        machine.step(460);
      }
      paintParticles(0);
    }
    positionLayers();
    copyFrame();
    queueFrame();
  }

  function start() {
    sizeMist();
    new ResizeObserver(sizeMist).observe(pageLayer);
    addEventListener("scroll", positionLayers, { passive: true });
    motionPreference.addEventListener("change", queueFrame);
    document.addEventListener("visibilitychange", () => {
      lastFrame = 0;
      queueFrame();
    });
  }

  const root = document.documentElement;
  if (root.hasAttribute("data-intro-loading")) {
    const loader = new MutationObserver(() => {
      if (root.hasAttribute("data-intro-loading")) return;
      loader.disconnect();
      start();
    });
    loader.observe(root, { attributeFilter: ["data-intro-loading"] });
  } else {
    start();
  }
}

initGroundMist();
