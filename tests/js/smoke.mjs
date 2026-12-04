// The explorer opened in a real browser on the built site (python3 tools/build_site.py build <data>, then served):
// its views open without a script error or a failed file of the site's own, and a favourite is kept, shared and read back.
// SITE=http://localhost:8000 node tests/js/smoke.mjs
import { chromium } from "playwright";
import assert from "node:assert/strict";

const SITE = (process.env.SITE || "http://localhost:8000").replace(/\/$/, "");
const ORIGIN = new URL(SITE).origin;
const ROUTES = ["explore/#switch/popular", "explore/#steam/trending", "explore/#switch/browse", "explore/#steam/search/portal",
  "explore/#steam/stats", "fr/explore/#switch/popular", "explore/#steam/favorites"];

const problems = [];
const watch = (page, label) => {
  page.on("pageerror", (e) => problems.push(`${label}: script error: ${e.message}`));
  // The images come from the stores, which a runner may not reach: only the site's own files and scripts count.
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) problems.push(`${label}: console: ${m.text()}`); });
  page.on("response", (r) => { if (r.url().startsWith(ORIGIN) && r.status() >= 400) problems.push(`${label}: ${r.status()} ${r.url()}`); });
};

const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  watch(page, "page");

  for (const route of ROUTES) {
    await page.goto(`${SITE}/${route}`, { waitUntil: "networkidle" });
    await page.locator("#x-status").waitFor({ state: "attached" });
    if (!/favorites$/.test(route)) assert.ok(await page.locator("#x-results li, #x-results a").count() > 0, `${route}: nothing listed`);
  }

  // A favourite: from a game's sheet, kept across a reload, listed, shared, read back by someone else, removed.
  await page.goto(`${SITE}/explore/#switch/popular`, { waitUntil: "networkidle" });
  await page.locator("#x-results li a").first().click();
  await page.locator("#x-sheet button.fav").waitFor();
  await page.locator("#x-sheet button.fav").click();
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("atlas-favs") || "[]"));
  assert.equal(kept.length, 1, "the heart keeps one favourite");

  await page.reload({ waitUntil: "networkidle" });
  await page.goto(`${SITE}/explore/#switch/favorites`, { waitUntil: "networkidle" });
  assert.equal(await page.locator("#x-results li.fav-item").count(), 1, "the favourite is listed after a reload");

  await page.evaluate(() => { navigator.share = undefined; window.__copied = ""; navigator.clipboard.writeText = async (s) => { window.__copied = s; }; });
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: ORIGIN });
  await page.getByRole("button", { name: /share/i }).first().click();
  await page.waitForFunction(() => window.__copied || false, null, { timeout: 5000 }).catch(() => {});
  const link = await page.evaluate(() => window.__copied || navigator.clipboard.readText());
  assert.match(link, /#switch\/favorites\?share=[\w-]+$/, "the shared address carries the list");

  const other = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  watch(other, "shared");
  await other.goto(link.replace(/^https?:\/\/[^/]+/, ORIGIN), { waitUntil: "networkidle" });
  assert.equal(await other.locator("#x-results li.fav-item").count(), 1, "the shared list opens for someone else");
  await other.goto(`${SITE}/explore/#switch/favorites?share=!!not-a-list`, { waitUntil: "networkidle" });
  assert.equal(await other.locator("#x-results li.fav-item").count(), 0, "a broken code lists nothing");

  await page.locator("#x-results li.fav-item button, #x-results li.fav-item .remove").first().click();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("atlas-favs") || "[]").length), 0, "the favourite is removed");
} finally {
  await browser.close();
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("explorer smoke: ok");
