const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");

const source = path.join(__dirname, "src");
const output = path.join(__dirname, "dist");
const assets = path.join(output, "assets");
const variants = [
  ["hero", []],
  ["ticket", ["--ticket"]],
  ["loading", ["--loading-intro"]],
  ["scroll", ["--scroll-intro"]],
  ["cursor", ["--cursor-wordmark"]],
  ["tv", ["--step-cards"]]
];
const extensions = {
  "font/woff2": "woff2",
  "font/otf": "otf",
  "font/ttf": "ttf",
  "image/png": "png",
  "image/svg+xml": "svg"
};

fs.mkdirSync(assets, { recursive: true });
const writtenFiles = new Set();
for (const [name, flags] of variants) {
  const destination = path.join(output, `${name}.html`);
  execFileSync(process.execPath, [path.join(source, "build.cjs"), destination, ...flags], { stdio: "inherit" });
  const standalone = fs.readFileSync(destination, "utf8");
  const page = standalone.replace(/data:([\w.+/-]+);base64,([A-Za-z0-9+/=]+)/g, (uri, type, data) => {
    const extension = extensions[type];
    if (!extension) return uri;

    const bytes = Buffer.from(data, "base64");
    const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 24);
    const filename = `${hash}.${extension}`;
    if (!writtenFiles.has(filename)) {
      fs.writeFileSync(path.join(assets, filename), bytes);
      writtenFiles.add(filename);
    }
    return `./assets/${filename}`;
  });
  fs.writeFileSync(destination, page);
}
fs.copyFileSync(path.join(source, "catalogue.html"), path.join(output, "index.html"));
console.log(`Built ${variants.length} prototypes with ${writtenFiles.size} shared assets in dist/`);
