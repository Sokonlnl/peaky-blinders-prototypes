function initLoadingIntro() {
  const root = document.documentElement;
  const elements = document.querySelectorAll(".header, .hero-content, .card-space, .mode-control, .how-it-works");
  const wordmarkImages = document.querySelectorAll(".intro-wordmark img");
  for (const element of elements) element.inert = true;

  const deadline = setTimeout(revealPage, 3500);
  const pageLoaded = document.readyState === "complete"
    ? Promise.resolve()
    : new Promise(resolve => addEventListener("load", resolve, { once: true }));
  const titleHeld = Promise.allSettled([...wordmarkImages].map(image => image.decode()))
    .then(() => new Promise(resolve => setTimeout(resolve, 650)));

  function revealPage() {
    clearTimeout(deadline);
    root.removeAttribute("data-intro-loading");
    for (const element of elements) element.inert = false;
  }

  Promise.all([pageLoaded, titleHeld, document.fonts.ready]).then(revealPage);
}

initLoadingIntro();
