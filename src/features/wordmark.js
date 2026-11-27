import { makeCanvas, reducedMotion } from "../lib/dom.js";
import { seededRandom } from "../lib/math.js";
import { valueNoise } from "../lib/noise.js";

/**
 * Letterpress distress for the title: mid-grey (neutral under hard-light) with
 * fine noise, clusters of dark specks and a few pale flecks.
 */
function paintGrain(canvas) {
  const width = canvas.width = 1200;
  const height = canvas.height = 902;
  const context = canvas.getContext("2d");
  const random = seededRandom(1919);
  const pixels = context.createImageData(width, height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const shade = 128 + (random() - .5) * 46;
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = shade;
    pixels.data[i + 3] = 255;
  }
  context.putImageData(pixels, 0, 0);

  // Specks gather where low-frequency noise is high, like worn spots on old wood type.
  for (let i = 0; i < 26000; i++) {
    const x = random() * width;
    const y = random() * height;
    const wear = valueNoise(x * .012, y * .012, 7) * .7 + valueNoise(x * .05, y * .05, 31) * .3;
    if (random() > wear * wear * 1.25) continue;
    const radius = .5 + random() ** 3 * 2.6;
    context.globalAlpha = .45 + random() * .55;
    context.fillStyle = random() < .86 ? "#050505" : "#e8e8e8";
    context.beginPath();
    context.ellipse(x, y, radius * (.7 + random() * .6), radius * (.7 + random() * .6), random() * Math.PI, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
  return canvas;
}

/**
 * The PEAKY BLINDERS title.
 *
 * copyInk(canvas)   puts the smoke-revealed photo inside the letters (loading and scroll versions)
 * paintOnPhoto(ctx) draws the bright letters into the backdrop under the smoke mask,
 *                   so the pointer uncovers them along with the photo (cursor and TV versions)
 */
export function createWordmark(element, stage, backdrop) {
  const ink = element.querySelector(".wordmark-ink");
  const inkContext = ink.getContext("2d");
  const face = element.querySelector(".wordmark-face");
  const grain = paintGrain(element.querySelector(".wordmark-grain"));
  const artwork = makeCanvas();
  const artworkContext = artwork.getContext("2d");
  let artworkKey = "";

  function copyInk(source) {
    const mark = element.getBoundingClientRect();
    const scene = stage.getBoundingClientRect();
    const sx = source.width / scene.width;
    const sy = source.height / scene.height;
    const width = Math.max(1, Math.round(mark.width * sx));
    const height = Math.max(1, Math.round(mark.height * sy));
    if (ink.width !== width) ink.width = width;
    if (ink.height !== height) ink.height = height;
    inkContext.clearRect(0, 0, width, height);
    inkContext.drawImage(source,
      (mark.left - scene.left) * sx, (mark.top - scene.top) * sy, mark.width * sx, mark.height * sy,
      0, 0, width, height);
  }

  // Face plus grain, clipped to the letters. Rebuilt only when the size changes.
  function buildArtwork(width, height) {
    const key = `${width}x${height}`;
    if (key === artworkKey) return;
    artworkKey = key;
    artwork.width = width;
    artwork.height = height;
    artworkContext.drawImage(face, 0, 0, width, height);
    artworkContext.globalCompositeOperation = "hard-light";
    artworkContext.globalAlpha = .3;
    artworkContext.drawImage(grain, 0, 0, width, height);
    artworkContext.globalCompositeOperation = "destination-in";
    artworkContext.globalAlpha = 1;
    artworkContext.drawImage(face, 0, 0, width, height);
    artworkContext.globalCompositeOperation = "source-over";
  }

  function paintOnPhoto(context) {
    if (!face.complete || !face.naturalWidth) return;
    const mark = element.getBoundingClientRect();
    const scene = stage.getBoundingClientRect();
    buildArtwork(Math.max(1, Math.round(mark.width * backdrop.scale)), Math.max(1, Math.round(mark.height * backdrop.scale)));
    context.save();
    context.globalCompositeOperation = "screen";
    context.globalAlpha = .72;
    context.drawImage(artwork, mark.left - scene.left, mark.top - scene.top, mark.width, mark.height);
    context.restore();
  }

  face.decode().then(() => backdrop.request(), () => {});
  reducedMotion.addEventListener("change", () => backdrop.request());

  return { copyInk, paintOnPhoto };
}
