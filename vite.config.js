import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const pages = ["index", "emphasis", "hero", "ticket", "loading", "scroll", "cursor", "tv", "sign-in"];

const includePattern = /<!--\s*@include\s+(\S+)((?:\s+[\w-]+=[\w-]+)*)\s*-->/g;
const conditionPattern = /<!--\s*@if\s+([\w-]+)(!?=)([\w-]+)\s*-->([\s\S]*?)<!--\s*@endif\s*-->/g;

// Shared markup lives in partials/. A page pulls one in with
//   <!-- @include partials/stage.html pass=ticket intro=none -->
// and inside a partial, <!-- @if pass=ticket --> … <!-- @endif --> keeps a block
// only when the include passed that value (`!=` keeps it only when it did not).
// Blocks do not nest.
function expand(html, depth = 0) {
  if (depth > 6) throw new Error("Partials are nested too deeply");
  return html.replace(includePattern, (_, file, args) => {
    const params = Object.fromEntries([...args.matchAll(/([\w-]+)=([\w-]+)/g)].map(([, key, value]) => [key, value]));
    const source = readFileSync(resolve(root, file), "utf8")
      .replace(conditionPattern, (__, key, operator, value, block) => ((params[key] === value) === (operator === "=") ? block : ""));
    return expand(source, depth + 1);
  });
}

function partials() {
  return {
    name: "html-partials",
    transformIndexHtml: { order: "pre", handler: html => expand(html) },
    handleHotUpdate({ file, server }) {
      if (file.startsWith(resolve(root, "partials"))) server.ws.send({ type: "full-reload" });
    }
  };
}

export default defineConfig({
  plugins: [partials()],
  build: {
    rolldownOptions: {
      input: Object.fromEntries(pages.map(page => [page, resolve(root, `${page}.html`)]))
    }
  }
});
