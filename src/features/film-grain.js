import { makeCanvas, reducedMotion } from "../lib/dom.js";

const TILE = 256;   // grain tile size in canvas pixels
const FRAMES = 8;   // distinct tiles cycled through

/**
 * Animated film grain over `host`: soft light and dark specks that change
 * every frame, like grain on film or a TV picture.
 *
 * A few tiles are rendered once; each frame paints one of them across the
 * canvas from a random offset, so the grain never repeats in place and
 * costs one pattern fill per frame. With reduced motion it holds one frame,
 * and it stops while the host is off screen.
 *
 * opacity   overall strength
 * size      grain size in CSS pixels
 * fps       how often the grain changes
 */
export function initFilmGrain(host, { opacity = .09, size = .8, fps = 24 } = {}) {
  const canvas = makeCanvas();
  canvas.className = "film-grain";
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.opacity = String(opacity);
  host.append(canvas);

  const context = canvas.getContext("2d");
  if (!context) return;

  let tiles = [];
  let tileRatio = 0;
  let frame = 0;
  let last = 0;
  let id = 0;
  let onScreen = true;

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const { width, height } = host.getBoundingClientRect();
    canvas.width = Math.max(1, Math.ceil(width * ratio));
    canvas.height = Math.max(1, Math.ceil(height * ratio));
    if (ratio !== tileRatio) {
      tiles = renderTiles(context, size * ratio);
      tileRatio = ratio;
    }
    paint();
  }

  function paint() {
    const x = Math.random() * TILE;
    const y = Math.random() * TILE;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.translate(-x, -y);
    context.fillStyle = tiles[frame++ % tiles.length];
    context.fillRect(x, y, canvas.width, canvas.height);
  }

  function tick(time) {
    id = requestAnimationFrame(tick);
    if (time - last < 1000 / fps) return;
    last = time;
    paint();
  }

  function setMotion() {
    cancelAnimationFrame(id);
    id = 0;
    if (onScreen && !reducedMotion.matches) id = requestAnimationFrame(tick);
  }

  new ResizeObserver(resize).observe(host);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    setMotion();
  }).observe(host);
  reducedMotion.addEventListener("change", setMotion);
  resize();
  setMotion();
}

/** Grain tiles: Gaussian specks, light above zero and dark below, softened by upscaling. */
function renderTiles(context, grain) {
  const cells = Math.max(8, Math.round(TILE / Math.max(1, grain)));
  const small = makeCanvas(cells, cells);
  const smallContext = small.getContext("2d");
  const tiles = [];

  for (let n = 0; n < FRAMES; n++) {
    const pixels = smallContext.createImageData(cells, cells);
    const data = pixels.data;
    for (let i = 0; i < data.length; i += 4) {
      // Sum of three uniforms: close to a normal distribution, mean 0, sd 1.
      const value = (Math.random() + Math.random() + Math.random() - 1.5) * 2;
      const shade = value > 0 ? 255 : 0;
      data[i] = data[i + 1] = data[i + 2] = shade;
      data[i + 3] = Math.min(255, Math.abs(value) * 110);
    }
    smallContext.putImageData(pixels, 0, 0);
    const tile = makeCanvas(TILE, TILE);
    const tileContext = tile.getContext("2d");
    tileContext.imageSmoothingQuality = "high";
    tileContext.drawImage(small, 0, 0, TILE, TILE);
    tiles.push(context.createPattern(tile, "repeat"));
  }
  return tiles;
}
