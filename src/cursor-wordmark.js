function initCursorWordmark() {
  const heading = document.querySelector(".intro-wordmark");
  const face = heading.querySelector(".intro-wordmark-face");
  const grain = heading.querySelector(".intro-wordmark-grain");
  const artwork = createCanvas();
  const artworkContext = artwork.getContext("2d");
  if (!artworkContext) return;

  let includesGrain = false;
  paintWordmarkOnPhoto = () => {
    if (!face.complete || !face.naturalWidth) return;
    const scene = stage.getBoundingClientRect();
    const bounds = heading.getBoundingClientRect();
    const artWidth = Math.max(1, Math.round(bounds.width * scale));
    const artHeight = Math.max(1, Math.round(bounds.height * scale));
    const grainReady = Boolean(grain.complete && grain.naturalWidth);
    if (!artwork.width || artwork.width !== artWidth || artwork.height !== artHeight || includesGrain !== grainReady) {
      artwork.width = artWidth;
      artwork.height = artHeight;
      artworkContext.drawImage(face, 0, 0, artWidth, artHeight);
      if (grainReady) {
        artworkContext.globalCompositeOperation = "hard-light";
        artworkContext.globalAlpha = .3;
        artworkContext.drawImage(grain, -.1653 * artWidth, -.14 * artHeight, 1.7588 * artWidth, 1.5594 * artHeight);
        artworkContext.globalCompositeOperation = "destination-in";
        artworkContext.globalAlpha = 1;
        artworkContext.drawImage(face, 0, 0, artWidth, artHeight);
      }
      includesGrain = grainReady;
    }

    // The photograph and lettering are clipped together by the existing smoke mask.
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = .72;
    ctx.drawImage(artwork, bounds.left - scene.left, bounds.top - scene.top, bounds.width, bounds.height);
    ctx.restore();
  };
  for (const image of [face, grain]) image.decode().then(queueFrame, () => {});
}

initCursorWordmark();
