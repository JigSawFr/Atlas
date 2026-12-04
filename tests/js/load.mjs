// Loads site/assets/explore.js in jsdom, as the page does, and hands back the pure helpers it exposes
// (`window.__ATLAS_TEST__.api`, set at the foot of the script when the tests ask for it).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

const SRC = readFileSync(fileURLToPath(new URL("../../site/assets/explore.js", import.meta.url)), "utf8");
// Every element the script looks up by id exists in the page, so the ids are read from the script itself.
const IDS = [...new Set([...SRC.matchAll(/(?:\$|getElementById)\("([\w-]+)"\)/g)].map((m) => m[1]))];

// The ones the script reaches into.
const INNER = {
  "x-layout": '<svg><use href=""/></svg>',
  "x-saved": "<ul></ul>",
  "x-menu": "<summary></summary>",
  "x-mini-plat": "<span></span>",
};

export function load({ platforms = ["switch", "steam", "gog"], hash = "", storage = {} } = {}) {
  const strings = { _platforms: Object.fromEntries(platforms.map((p) => [p, p])), _names: {}, _all: false };
  const body = IDS.filter((id) => id !== "x-strings").map((id) => `<div id="${id}">${INNER[id] || ""}</div>`).join("")
    + '<div id="x-bottom"><button data-go="search"></button></div><a class="skip" href="#x-status"></a>';
  const dom = new JSDOM(`<!doctype html><html lang="en"><body data-root="">${body}<script id="x-strings" type="application/json">${JSON.stringify(strings)}</script></body></html>`,
    { url: `https://atlas.test/explore/${hash}`, runScripts: "outside-only", pretendToBeVisual: true });
  const w = dom.window;
  for (const [k, v] of Object.entries(storage)) w.localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
  // The data files are not there: every fetch fails, as an offline visit's would.
  w.fetch = () => Promise.reject(new Error("offline"));
  w.matchMedia = w.matchMedia || ((q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
  w.__ATLAS_TEST__ = {};
  const errors = [];
  w.addEventListener("error", (e) => errors.push(e.error || e.message));
  w.eval(SRC);
  // What comes out is copied into this realm's own arrays and objects, so deepStrictEqual compares them with ours.
  const api = Object.fromEntries(Object.entries(w.__ATLAS_TEST__.api || {}).map(([k, f]) => [k, (...a) => {
    const r = f(...a);
    return r === undefined ? r : JSON.parse(JSON.stringify(r));
  }]));
  return { window: w, api, errors };
}
