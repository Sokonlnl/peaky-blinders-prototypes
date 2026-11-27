# Peaky Blinders prototypes

Source code for six interactive website prototypes. [View the live catalogue](https://peaky-blinders-versions.vercel.app/).

## Build and run

From the repository root, run `npm run build`. The build uses Node.js and has no package dependencies. It creates a static site in `dist/` with the catalogue, six versions, and shared assets.

Serve `dist/` with a static web server. If Python is installed, run `python -m http.server 8000 --directory dist` and open `http://localhost:8000/`. To build a single HTML file with embedded assets for offline review, run `node src/build.cjs tv-standalone.html --step-cards` and open the generated file.

## Versions

| Page | Prototype |
| --- | --- |
| `tv.html` | TV screen with a thin contour and grain. Scroll from the title to the gold pass and then to three How it works cards. |
| `cursor.html` | The cursor reveals the monochrome photo and wordmark through a smoke mask. |
| `loading.html` | Loading indicator and animated transition from the title to the pass. |
| `scroll.html` | Scroll-driven transition from the title to the pass. |
| `hero.html` | Interactive gold membership pass. |
| `ticket.html` | Gold ticket with cutout edges. |

## Project structure

- `src/template.html`, `src/prototype.css` and `src/prototype.js` define the shared layout and interactions.
- `src/step-cards.css` and `src/step-cards.js` define the TV effect and the TV version's scroll sequence.
- `src/build.cjs` builds one prototype. The root `build.cjs` builds the full catalogue and extracts common assets into `dist/assets/`.
- `src/vendor/` contains the Smoke.js library and its license.

The included Vercel configuration builds the catalogue into `dist/` when imported as a static site.
