const fs = require("node:fs");
const path = require("node:path");

const dir = __dirname;
const ticket = process.argv[3] === "--ticket";
const stepCards = process.argv[3] === "--step-cards";
const cursorWordmark = process.argv[3] === "--cursor-wordmark" || stepCards;
const scrollIntro = process.argv[3] === "--scroll-intro" || (cursorWordmark && !stepCards);
const introTrack = scrollIntro || stepCards;
const loadingIntro = process.argv[3] === "--loading-intro";
const wordmarkIntro = scrollIntro || loadingIntro || stepCards;
const introMode = stepCards ? "step-cards-view" : scrollIntro ? "scroll-intro" : "loading-intro";
const backdropFile = cursorWordmark ? "cursor-backdrop.png" : ticket ? "ticket-backdrop.png" : "london.png";
const read = name => fs.readFileSync(path.join(dir, name), "utf8");
const inline = (name, mime) => `data:${mime};base64,${fs.readFileSync(path.join(dir, name)).toString("base64")}`;
const how = read("how-it-works.html")
  .replace("__HOW_CLASS__", stepCards ? " how-it-works--cards" : "")
  .replace("__HOW_ATTRIBUTES__", stepCards ? " inert" : "")
  .replace("<!--__HOW_BACKDROP__-->", () => stepCards ? "" : read("steps-backdrop.html"))
  .replace("<!--__HOW_CONTROLS__-->", () => stepCards ? read("step-cards-controls.html") : "");
const files = {
  __DAVINCI__: ["davinci-light.woff2", "font/woff2"],
  __ALYCIDON__: ["alycidon-condensed.otf", "font/otf"],
  __ROMANWOOD__: ["roman-wood-type-jnl.ttf", "font/ttf"],
  __GEIST__: ["geist.ttf", "font/ttf"],
  __MANROPE__: ["manrope.ttf", "font/ttf"],
  __LOGO__: ["logo.svg", "image/svg+xml"],
  __CITY__: [backdropFile, "image/png"],
  __SMOKE__: ["smoke.png", "image/png"],
  ...(!ticket && !stepCards && { __STEPSPHOTO__: ["ticket-backdrop.png", "image/png"] }),
  ...(wordmarkIntro && {
    __INTROWORDMARK__: ["intro-wordmark.svg", "image/svg+xml"],
    __INTROMASK__: ["intro-wordmark-mask.svg", "image/svg+xml"],
    __INTROGRAIN__: ["intro-wordmark-grain.png", "image/png"],
    __INTROSTARS__: ["intro-stars.svg", "image/svg+xml"]
  })
};

let html = read("template.html")
  .replace("/*__STYLE__*/", () => read("prototype.css"))
  .replace("/*__TICKET_STYLE__*/", () => ticket ? read("ticket.css") : "")
  .replace("/*__HOW_STYLE__*/", () => read("how-it-works.css"))
  .replace("/*__INTRO_STYLE__*/", () => wordmarkIntro ? read("wordmark-intro.css") : "")
  .replace("/*__LOADING_STYLE__*/", () => loadingIntro ? read("loading-intro.css") : "")
  .replace("/*__STEP_CARDS_STYLE__*/", () => stepCards ? read("step-cards.css") : "")
  .replace("<!--__INTRO_BOOT__-->", loadingIntro ? '  <script>document.documentElement.setAttribute("data-intro-loading", "");</script>\n' : "")
  .replace("__BODY_ATTRIBUTES__", wordmarkIntro
    ? ` class="wordmark-intro ${introMode}${cursorWordmark ? " cursor-wordmark" : ""}"`
    : "")
  .replace("<!--__HOW_NAV__-->", stepCards
    ? '        <button class="how-toggle" type="button" aria-controls="how-it-works" aria-expanded="false">How it works</button>\n'
    : '        <a href="#how-it-works">How it works</a>\n')
  .replace("<!--__INTRO_OPEN__-->", introTrack ? '  <div class="intro-track">\n' : "")
  .replace("<!--__INTRO_CLOSE__-->", introTrack ? '  </div>\n' : "")
  .replace("<!--__INTRO_STARS__-->", wordmarkIntro ? '      <img class="intro-stars" src="__INTROSTARS__" width="1496.68" height="790.018" alt="">\n' : "")
  .replace("<!--__INTRO_WORDMARK__-->", () => wordmarkIntro ? read("intro-wordmark.html") : "")
  .replace("<!--__GROUND_HERO__-->", wordmarkIntro ? '      <canvas class="ground-mist ground-mist--hero" aria-hidden="true"></canvas>\n' : "")
  .replace("<!--__GROUND_PAGE__-->", wordmarkIntro ? '  <canvas class="ground-mist ground-mist--page" aria-hidden="true"></canvas>\n' : "")
  .replace("<!--__LOADING_INDICATOR__-->", loadingIntro
    ? '      <div class="loading-indicator" role="status">\n        <span class="loading-track" aria-hidden="true"></span>\n        <span>Loading…</span>\n      </div>\n'
    : "")
  .replace("<!--__HERO_HEADING__-->", wordmarkIntro ? "" : '          <h1 class="hero-title" id="hero-title"><span>By order of the fans</span><span class="hero-title-accent">Claim your pass</span></h1>\n')
  .replace("<!--__HOW_IN_HERO__-->", () => stepCards ? how : "")
  .replace("<!--__HOW_AFTER_HERO__-->", () => stepCards ? "" : how)
  .replace("<!--__TICKET_SHAPE__-->", () => ticket ? read("ticket.svg") : "")
  .replace("__BACKDROP_CONFIG__", ticket ? ", photoOpacity: .15, widePhoto: true" :
    (stepCards ? "" : ', stepsPhoto: "__STEPSPHOTO__"') +
    (wordmarkIntro ? `, photoOpacity: ${cursorWordmark ? .58 : .48}, restRevealAlpha: 0` : "") +
    (cursorWordmark ? ", singlePhoto: true" : ""))
  .replace("/*__SCRIPT__*/", () => read("prototype.js"))
  .replace("/*__HOW_SCRIPT__*/", () => read(stepCards ? "step-cards.js" : "how-it-works.js"))
  .replace("/*__INTRO_PHOTO__*/", () => wordmarkIntro
    ? read(cursorWordmark ? "cursor-wordmark.js" : "intro-photo.js")
    : "")
  .replace("/*__INTRO_SCRIPT__*/", () => scrollIntro ? read("scroll-intro.js") : "")
  .replace("/*__GROUND_SCRIPT__*/", () => wordmarkIntro
    ? `/* @bijection/smoke 1.0.2\n${read("vendor/smoke-license.txt")}\n*/\n${read("vendor/smoke.js")};\n${read("ground-mist.js")}`
    : "")
  .replace("<!--__LOADING_SCRIPT__-->", () => loadingIntro ? `  <script>\n${read("loading-intro.js")}  </script>\n` : "")
  .replace("__STARS__", () => wordmarkIntro ? "[]" : JSON.stringify(JSON.parse(read("stars.json"))));
if (ticket) html = html.replace("Membership Pass Prototype</title>", "Membership Ticket Prototype</title>");
if (stepCards) html = html.replace("Membership Pass Prototype</title>", "Step Cards Prototype</title>");
if (scrollIntro) html = html.replace("Membership Pass Prototype</title>",
  cursorWordmark ? "Cursor Reveal Prototype</title>" : "Scroll Intro Prototype</title>");
if (loadingIntro) html = html.replace("Membership Pass Prototype</title>", "Loading Intro Prototype</title>");
for (const [id, [filename, mime]] of Object.entries(files)) {
  html = html.replaceAll(id, inline(filename, mime));
}
if (/__[A-Z_]+__/.test(html)) throw new Error("An embedded asset is missing");
const destination = process.argv[2] || path.join(dir, "index.html");
fs.mkdirSync(path.dirname(destination), { recursive: true });
fs.writeFileSync(destination, html);
console.log(`${destination} (${Buffer.byteLength(html)} bytes)`);
