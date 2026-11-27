export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

export function makeCanvas(width = 1, height = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** Coalesces repeated requests within one frame into a single callback. */
export function frameLoop(callback) {
  let id = 0;
  const run = time => {
    id = 0;
    callback(time);
  };
  return {
    request() {
      if (!id) id = requestAnimationFrame(run);
    },
    cancel() {
      cancelAnimationFrame(id);
      id = 0;
    }
  };
}

const images = new Map();

/** Loads and decodes an image once per URL. Resolves even on failure; check naturalWidth. */
export function loadImage(src) {
  if (!images.has(src)) {
    const image = new Image();
    image.decoding = "async";
    image.src = src;
    images.set(src, image.decode().then(() => image, () => image));
  }
  return images.get(src);
}

/** Draws an image so it covers the box, like background-size: cover. */
export function drawCover(context, image, x, y, width, height, alignY = .5, alignX = .5) {
  const ratio = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const drawnWidth = image.naturalWidth * ratio;
  const drawnHeight = image.naturalHeight * ratio;
  context.drawImage(image, x + (width - drawnWidth) * alignX, y + (height - drawnHeight) * alignY, drawnWidth, drawnHeight);
}
