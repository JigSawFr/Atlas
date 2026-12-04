// The explorer's pure helpers: favourites read from the browser, the shared list in the address, the sort, the search.
import test from "node:test";
import assert from "node:assert/strict";
import { load } from "./load.mjs";

test("the script loads without an error and exposes its helpers", () => {
  const { api, errors } = load();
  assert.deepEqual(errors, []);
  assert.equal(typeof api.favs, "function");
});

test("favourites: absent, broken or not a list read as none", () => {
  assert.deepEqual(load().api.favs(), []);
  assert.deepEqual(load({ storage: { "atlas-favs": "{not json" } }).api.favs(), []);
  assert.deepEqual(load({ storage: { "atlas-favs": { k: "switch/1" } } }).api.favs(), []);
});

test("favourites: entries without a platform/id key are dropped, the old status and note too, unknown keys kept", () => {
  const { api } = load({ storage: { "atlas-favs": [
    { k: "switch/0100", name: "A", s: "playing", n: "note", l: "Later", extra: 1 },
    { k: "nokey", name: "B" },
    { name: "C" },
    null,
    { k: 5 },
  ] } });
  assert.deepEqual(api.favs(), [{ k: "switch/0100", name: "A", l: "Later", extra: 1 }]);
});

test("lists: names are unique strings of 24 characters at most, 12 at most", () => {
  const names = ["a", "a", "", 3, "x".repeat(25), ...Array.from({ length: 20 }, (_, i) => `l${i}`)];
  const got = load({ storage: { "atlas-lists": names } }).api.listNames();
  assert.equal(got.length, 12);
  assert.equal(got[0], "a");
  assert.ok(!got.includes("x".repeat(25)));
  assert.deepEqual(load({ storage: { "atlas-lists": "oops" } }).api.listNames(), []);
});

test("share: a list comes back as it went", () => {
  const { api } = load();
  const list = [{ k: "switch/0100", name: "Été d'Ōkami ★" }, { k: "steam/620", name: "" }, { k: "u/Q279446", name: "Portal" }];
  const code = api.encodeShare(list);
  assert.match(code, /^[A-Za-z0-9_-]+$/, "fit for an address: no +, / or =");
  assert.deepEqual(api.decodeShare(code), list);
});

test("share: what is no list gives none, without an error", () => {
  const { api } = load();
  for (const bad of ["", "%%%", "bm90IGpzb24", btoa("{}"), btoa("[1,2]"), btoa('"text"')]) assert.deepEqual(api.decodeShare(bad), [], bad);
});

test("share: keys of an unknown platform or a bad shape are left out, names cut, 60 at most", () => {
  const { api } = load({ platforms: ["switch", "steam"] });
  const raw = [["switch/1", "ok"], ["xbox/2", "not here"], ["steam/a b", "space"], ["steam", "no id"], ["u/Q1", 7], [5, "x"], ["switch/2", "n".repeat(300)]];
  const code = btoa(JSON.stringify(raw)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const got = api.decodeShare(code);
  assert.deepEqual(got.map((g) => g.k), ["switch/1", "u/Q1", "switch/2"]);
  assert.equal(got[1].name, "");
  assert.equal(got[2].name.length, 120);
  const many = Array.from({ length: 100 }, (_, i) => [`steam/${i}`, ""]);
  assert.equal(api.decodeShare(btoa(JSON.stringify(many))).length, 60);
});

test("sort: name, then the numeric columns, ties by row, popular as it comes", () => {
  const { api } = load();
  const b = { rows: [[0, "Zelda", 0, 5, 80, 2001, 70], [1, "alpha", 0, 9, 60, 1999, 90], [2, "Beta", 0, 9, 60, 2005, 50]] };
  const ids = [0, 1, 2];
  assert.deepEqual(api.sorted(b, ids, "popular"), [0, 1, 2]);
  assert.deepEqual(api.sorted(b, ids, "name"), [1, 2, 0]);
  assert.deepEqual(api.sorted(b, ids, "trending"), [1, 2, 0]);
  assert.deepEqual(api.sorted(b, ids, "critics"), [0, 1, 2]);
  assert.deepEqual(api.sorted(b, ids, "year"), [2, 0, 1]);
  assert.deepEqual(api.sorted(b, ids, "atlas"), [1, 0, 2]);
  assert.deepEqual(ids, [0, 1, 2], "the ids given are not reordered in place");
});

test("search: fold, within and near", () => {
  const { api } = load();
  assert.equal(api.fold("Pokémon Ōkami"), "pokemon okami");
  assert.ok(api.within("portal", "portel", 1));
  assert.ok(!api.within("portal", "pxrtel", 1));
  assert.ok(!api.within("abcdefgh", "a", 2), "lengths too far apart");
  assert.ok(api.near("portel", "Portal 2"));
  assert.ok(api.near("zelda breth", "The Legend of Zelda: Breath of the Wild"));
  assert.ok(!api.near("abc", "abd"), "a word of 3 letters has no slack");
  assert.ok(!api.near("portal minecraft", "Portal 2"));
});

test("shard and realDay", () => {
  const { api } = load();
  assert.equal(api.shard("620", 16), api.shard("620", 16));
  for (const id of ["0100000000010000", "620", "Q279446"]) assert.ok(api.shard(id, 8) >= 0 && api.shard(id, 8) < 8);
  assert.equal(api.realDay(20241231), 20241231);
  assert.equal(api.realDay(99991231), 0);
  assert.equal(api.realDay(0), 0);
});
