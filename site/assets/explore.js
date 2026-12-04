// The explorer (explore/): Atlas's data as tools/site_data.py cut it
// under x/, read from this site, a file when a view needs it and kept for
// the visit. The address says what is shown, so it can be shared:
//   #<platform>/<popular|trending|upcoming>    a list
//   #<platform>/browse?<facet>=<value>&…&sort=<key>
//                                              the games with every value picked, a page at a time
//   #<platform>/search/<words>                 the games whose name has them
//   #<platform>/game/<id>                      a game's sheet
//   #<platform>/stats                          the platform's figures (x/<platform>/stats.json)
// The texts are the page's (#x-strings, the catalog's x_ keys).
(function () {
  const $ = (id) => document.getElementById(id);
  const S = JSON.parse($("x-strings").textContent);
  const ROOT = document.body.dataset.root || "";
  const LANG = document.documentElement.lang || "en";
  const PLATFORMS = Object.keys(S._platforms);
  const STORES = {
    steam: (id) => `https://store.steampowered.com/app/${id}/`,
    ps: (id) => `https://store.playstation.com/concept/${id}`,
    xbox: (id) => `https://www.xbox.com/games/store/-/${id}`,
    gog: (id) => `https://www.gog.com/game/${id}`,
    epic: (id) => `https://store.epicgames.com/p/${id}`,
  };
  // A game's page at its store: GOG's wants the slug, not the number the games are keyed by.
  const storePage = (e) => {
    // PlayStation's entries are Wikidata items: their store page is the concept id the item names.
    if ((e.p === "ps4" || e.p === "ps5") && e.links && e.links.ps && /^\d+$/.test(e.links.ps[0] || "")) return STORES.ps(e.links.ps[0]);
    const key = e.p === "gog" ? e.slug : e.id;
    return STORES[e.p] && key && /^[\w-]+$/.test(key) ? STORES[e.p](key) : null;
  };
  const STORE_NAMES = { switch: "Nintendo Switch", steam: "Steam", ps: "PlayStation", ps_product: "PlayStation",
    ps4: "PlayStation 4", ps5: "PlayStation 5", "3ds": "Nintendo 3DS",
    xbox: "Xbox", gog: "GOG", epic: "Epic Games" };
  const status = $("x-status"), results = $("x-results"), sheet = $("x-sheet");
  const search = $("x-search");
  const panel = $("x-browse"), facetBox = $("x-facets"), sortBox = $("x-sort");
  const more = $("x-more"), loadAll = $("x-loadall"), active = $("x-active"), foot = $("x-foot");
  const rtools = $("x-rtools"), filtersBtn = $("x-filters-btn"), filtersTitle = $("x-filters-title"), apply = $("x-apply");
  const scrim = $("x-scrim"), menu = $("x-menu");
  // The filters stand in a column from 900px; below, they rise from the bottom of the screen on a button's press.
  const WIDE = window.matchMedia("(min-width: 900px)");
  const cache = new Map();

  const t = (key, values) => {
    let s = S[key] || "";
    for (const [k, v] of Object.entries(values || {})) s = s.split(`{${k}}`).join(v);
    return s;
  };
  const el = (tag, attrs, ...children) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else e.setAttribute(k, v);
    }
    for (const c of children.flat()) if (c !== null && c !== undefined && c !== "") e.append(c);
    return e;
  };
  const nf = new Intl.NumberFormat(LANG);
  const num = (n) => nf.format(n);
  // Stores park a game without a date far in the future (9998-12-31, 9999-12-31): that is no date.
  const realDay = (n) => (n && n < 90000000 ? n : 0);
  const ymd = (n) => {
    if (!realDay(n)) return "";
    const s = String(n);
    const d = new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)));
    return new Intl.DateTimeFormat(LANG, { dateStyle: "medium", timeZone: "UTC" }).format(d);
  };
  const shard = (id, shards) => {
    let h = 0;
    for (const c of id) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0;
    return h % shards;
  };
  const fold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  // The notions the data names once for every source (genres, themes, modes, perspectives, styles, moods,
  // gameplay, content, access) have a
  // name in the page's language and an icon (x_<letter>_<key>, #i-<letter>-<key>); the other
  // values (series, studios, tags) are the sources' own words.
  const NOTION = { genres: "g", themes: "t", modes: "m", perspectives: "p", styles: "y", moods: "o", gameplay: "h", content: "c", access: "a" };
  const labelOf = (kind, value) => (NOTION[kind] && S[`x_${NOTION[kind]}_${value}`]) || value;
  const SVG = "http://www.w3.org/2000/svg";
  function icon(id) {
    if (!id || !document.getElementById(id)) return null;
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", "ico");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const use = document.createElementNS(SVG, "use");
    use.setAttribute("href", `#${id}`);
    svg.append(use);
    return svg;
  }
  const iconOf = (kind, value) => icon(NOTION[kind] ? `i-${NOTION[kind]}-${value}` : null);
  // What the game is, then who made it: the traits fall in two groups, a gap between them.
  const MAKERS_KINDS = new Set(["series", "developers", "publishers"]);
  const BROWSABLE = ["genres", "themes", "modes", "perspectives", "styles", "moods", "gameplay", "content", "access", "series", "developers", "publishers"];
  const chip = (kind, value, href) => el(href ? "a" : "span", href ? { class: "chip", href } : { class: "chip" }, iconOf(kind, value), labelOf(kind, value));

  async function get(path) {
    if (cache.has(path)) return cache.get(path);
    const p = fetch(ROOT + path).then((r) => {
      if (!r.ok) throw new Error(`${path}: ${r.status}`);
      return r.json();
    });
    cache.set(path, p);
    p.catch(() => cache.delete(path));
    return p;
  }

  // The address, read and written.
  // An empty address opens the first page of all the platforms: no platform is kept between visits.
  const SHARE_LIST = 60;   // the best known games that have a page for a shared link (site_data.py)
  const HOME_KEY = "atlas-platform";
  // The key an earlier version kept the last platform in is taken away once, for the visitors who still have it (this
  // line goes after 2026-12-31: plans/atlas/suivi.md of the workbench).
  try { localStorage.removeItem(HOME_KEY); } catch (e) { /* no storage */ }
  // The platform the views that need one show when "all" is where the visitor is: the one looked at last in this visit,
  // at first the first of FIRST_VISIT the data has (Steam, Switch, PS5, Xbox, GOG) when the data has no "all" page.
  const FIRST_VISIT = ["steam", "switch", "ps5", "xbox", "gog"];
  let lastReal = FIRST_VISIT.find((p) => PLATFORMS.includes(p)) || PLATFORMS[0];
  let from = "";               // the platform last shown, which a sheet of all a game's platforms goes back to ("" before any)
  function route() {
    const raw = location.hash.slice(1), q = raw.indexOf("?");
    const parts = decodeURIComponent(q < 0 ? raw : raw.slice(0, q)).split("/");
    const query = new URLSearchParams(q < 0 ? "" : raw.slice(q + 1));
    if (parts[0] === "all" && parts[1] === "search") return { platform: from || PLATFORMS[0], view: "searchall", arg: parts.slice(2).join("/"), query };
    if (parts[0] === "game" && parts[1]) return { platform: from || PLATFORMS[0], view: "ugame", arg: parts.slice(1).join("/"), query };
    // The first page of all the platforms: its own address, and what an empty one opens when that was the last.
    if (S._all && ((parts[0] === "all" && (!parts[1] || parts[1] === "home")) || (!PLATFORMS.includes(parts[0]) && parts[0] !== "all"))) {
      return { platform: "all", view: "home", arg: "", query };
    }
    // The other views need a platform: "all" there is the one last looked at.
    const platform = PLATFORMS.includes(parts[0]) ? parts[0] : lastReal;
    from = platform;
    lastReal = platform;
    const view = ["home", "browse", "popular", "trending", "upcoming", "search", "game", "stats", "favorites", "compare", "play"].includes(parts[1]) ? parts[1] : parts[1] ? "popular" : "home";
    return { platform, view, arg: parts.slice(2).join("/"), query };
  }
  const go = (hash) => { if (location.hash !== hash) location.hash = hash; else show(); };

  function pressed(group, attr, value) {
    const box = $(group);
    let on = null;
    for (const b of box.querySelectorAll("button:not(.layout)")) {
      b.setAttribute("aria-pressed", String(b.dataset[attr] === value));
      if (b.dataset[attr] === value) on = b;
    }
    // On a phone the row scrolls sideways: the button pressed is brought into it (the page itself does not move).
    if (on && box.scrollWidth > box.clientWidth) {
      const r = on.getBoundingClientRect(), g = box.getBoundingClientRect();
      if (r.left < g.left || r.right > g.right) box.scrollLeft += r.left - g.left - (g.width - r.width) / 2;
    }
  }

  // While a list is read and nothing is on screen yet, grey placeholders hold its place (only after a beat, so a quick
  // read does not flash them).
  const empty = $("x-empty"), emptyActions = $("x-empty-actions");
  let skeletonTimer = 0;
  function setStatus(text) {
    status.textContent = text;
    foot.textContent = "";      // the small print under a list is set after its status, by the view that has one
    empty.hidden = true;
    clearTimeout(skeletonTimer);
    if (text === t("x_loading")) {
      skeletonTimer = setTimeout(() => {
        if (results.hidden || results.querySelector("li:not(.skeleton)")) return;
        results.replaceChildren(...Array.from({ length: cards ? 12 : 8 }, () => el("li", { class: "skeleton", "aria-hidden": "true" }, el("span"))));
      }, 150);
    }
  }
  // Nothing found: what to try, one press away.
  function nothing(actions) {
    results.replaceChildren();
    emptyActions.replaceChildren(...actions.filter(Boolean));
    empty.hidden = false;
  }
  const action = (text, href) => el("a", { class: "chip", href, text });

  function nameOf(id, name, platform) {
    return name ? el("span", { class: "name", text: name })
      : el("span", { class: "name none" }, el("code", { text: id }), el("small", { text: t("x_no_name") }));
  }

  // A tile for a game: Steam's header where the id is a Steam app's (a fixed name on the store's server, through
  // wsrv.nl), else a cover drawn by the page. No sheet is fetched for it: a shard of sheets is some 160 kB.
  // The other platforms' rows may name a picture (tools/site_data.py `picture()`): "s<app>" Steam's header of the
  // same game, "i<id>" IGDB's cover (vertical: its top kept), "g<name>" GOG's own cover.
  // A thumb is the same, small, at the head of a row of a list.
  function tileOrigin(kind, ref, pic) {
    if (kind === "steam" && /^\d+$/.test(ref)) return STORE_PICTURES.steam(ref, "header.jpg");
    const k = (pic || "")[0], n = (pic || "").slice(1);
    if (k === "s" && /^\d+$/.test(n)) return STORE_PICTURES.steam(n, "header.jpg");
    if (k === "i" && /^\w+$/.test(n)) return `https://images.igdb.com/igdb/image/upload/t_cover_big/${n}.jpg`;
    if (k === "g" && /^[\w.]+$/.test(n)) return STORE_PICTURES.gog(ref, n);
    return null;
  }

  function tile(kind, ref, name, thumb, pic) {
    const cls = thumb ? "tile thumb" : "tile";
    const draw = () => drawnCover({ id: ref, name }, cls);
    const origin = tileOrigin(kind, ref, pic);
    if (!origin) return draw();
    const [w, h] = thumb ? [128, 60] : [320, 150];
    const img = el("img", { src: proxied(origin, w, h) + (pic && pic[0] === "i" ? "&a=top" : ""), alt: "", loading: "lazy", decoding: "async",
      referrerpolicy: "no-referrer", width: String(w), height: String(h), "data-o": origin, "data-top": pic && pic[0] === "i" ? "1" : null });
    const figure = el("figure", { class: `cover ${cls}` }, img);
    img.addEventListener("error", () => figure.replaceWith(draw()));
    return figure;
  }

  // The first three cards of a ranking are drawn large (site.css): they ask for a sharper picture of the same game.
  new MutationObserver(() => {
    if (!results.classList.contains("podium") || !results.classList.contains("cards")) return;
    for (const img of results.querySelectorAll(":scope > li:nth-child(-n+3) img[data-o]:not([data-big])")) {
      img.dataset.big = "1";
      img.src = proxied(img.dataset.o, 640, 300) + (img.dataset.top ? "&a=top" : "");
    }
  }).observe(results, { childList: true });

  let cards = false;           // lists as cards with a picture rather than rows (kept in the browser)
  try { cards = localStorage.getItem("atlas-cards") === "1"; } catch (e) { /* no storage: rows */ }

  // A game as a card: its picture, its name, its figures.
  // `extra`: { shared: ["g:farm", …] the notions it has in common with the sheet's game, badge: the platform's name }.
  const INV = Object.fromEntries(Object.entries(NOTION).map(([k, v]) => [v, k]));
  function sharedLine(shared) {
    const items = (shared || []).map((x) => {
      const at = x.indexOf(":"), kind = INV[x.slice(0, at)], value = x.slice(at + 1);
      return kind ? el("span", { class: "mini" }, iconOf(kind, value), labelOf(kind, value)) : null;
    }).filter(Boolean);
    return items.length ? el("span", { class: "shared", role: "group", "aria-label": t("x_in_common") }, ...items) : null;
  }
  function card(href, kind, ref, name, meta, pic, extra) {
    const e = extra || {};
    return el("a", { class: "card", href }, tile(kind, ref, name, false, pic),
      e.badge ? el("span", { class: "pbadge", text: e.badge }) : null, sharedLine(e.shared),
      nameOf(ref, name), el("span", { class: "meta" }, ...meta));
  }

  function row(platform, id, name, meta, pic) {
    if (cards) return el("li", {}, card(`#${platform}/game/${encodeURIComponent(id)}`, platform, id, name, meta, pic));
    return el("li", {}, el("a", { href: `#${platform}/game/${encodeURIComponent(id)}` },
      tile(platform, id, name, true, pic), nameOf(id, name, platform), el("span", { class: "meta" }, ...meta)));
  }

  function trend(v) {
    if (!v) return null;
    return el("span", { class: v > 0 ? "trend up" : "trend down", title: t("x_trend") },
      icon(v > 0 ? "i-ui-arrow-up" : "i-ui-arrow-down"), `${num(Math.abs(v))} %`);
  }

  // The critics' average as a badge, its colour from its value.
  function crit(v) {
    return v ? el("span", { class: `crit ${v >= 85 ? "high" : v >= 70 ? "mid" : "low"}`, title: t("x_critics_help") }, el("small", { text: t("x_critics") }), String(v)) : null;
  }

  function score(v) {
    return el("span", { class: "score", title: t("x_score") }, el("span", { class: "bar" }, el("i", { "data-w": String(v) })), String(v));
  }

  // Bars drawn without style attributes (the Content-Security-Policy): a
  // width from data-w, set by script, which the CSP allows.
  // Set two frames after the bars are in the page, so they grow from nothing (site.css's transition; none when the
  // visitor asks for less motion). Columns take a height (data-h) the same way.
  function bars(root) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      for (const i of root.querySelectorAll("i[data-w]")) i.style.width = `${Math.max(2, Math.min(100, +i.dataset.w))}%`;
      for (const i of root.querySelectorAll("i[data-h]")) i.style.height = `${Math.max(0, Math.min(100, +i.dataset.h))}%`;
    }));
    stagger(root);
  }

  // The first rows of a list come in one after the other (a delay each, as a custom property the CSP allows).
  function stagger(root) {
    const items = root.matches && root.matches(".results") ? root.children : [];
    for (let i = 0; i < Math.min(items.length, 40); i++) items[i].style.setProperty("--i", String(i));
  }

  const MOTION = window.matchMedia("(prefers-reduced-motion: no-preference)");
  // A figure counts up to its value (the value at once when the visitor asks for less motion).
  function countUp(root) {
    for (const e of root.querySelectorAll("[data-count]")) {
      const to = +e.dataset.count, digits = +(e.dataset.digits || 0);
      const fmt = new Intl.NumberFormat(LANG, { minimumFractionDigits: digits, maximumFractionDigits: digits });
      if (!MOTION.matches) { e.textContent = fmt.format(to); continue; }
      const start = performance.now(), span = 900;
      const step = (now) => {
        const k = Math.min(1, (now - start) / span), eased = 1 - Math.pow(1 - k, 3);
        e.textContent = fmt.format(to * eased);
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  }

  // A sheet's or the figures' sections rise into view as they are scrolled to (with motion only).
  const seen = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) { en.target.classList.add("seen"); seen.unobserve(en.target); }
  }, { rootMargin: "0px 0px -8% 0px" }) : null;
  function reveal(root) {
    if (!seen || !MOTION.matches) return;
    for (const e of root.querySelectorAll(":scope section, :scope .cols > * > section")) { e.classList.add("unveil"); seen.observe(e); }
  }

  async function list(platform, view) {
    leaveBrowse();
    sheet.hidden = true;
    results.hidden = false;
    pressed("x-views", "view", view);
    setStatus(t("x_loading"));
    const lists = await get(`x/${platform}/lists.json`);
    results.replaceChildren();
    let note = "", count = 0;
    if (view === "upcoming") {
      // By month, each with how far away it is ("in 12 days").
      const rtf = new Intl.RelativeTimeFormat(LANG, { numeric: "auto" }), today = Math.floor(Date.now() / 86400000);
      let month = "";
      for (const [id, name, when, , pic] of lists.upcoming) {
        const day = realDay(when), key = day ? String(when).slice(0, 6) : "";
        if (key && key !== month) {
          month = key;
          results.append(el("li", { class: "month", text: new Intl.DateTimeFormat(LANG, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(+key.slice(0, 4), +key.slice(4) - 1, 1))) }));
        }
        const away = day ? dayOf(when) - today : null;
        results.append(row(platform, id, name, [el("span", { class: "date", text: ymd(when) }),
          away !== null && away >= 0 && away < 120 ? el("span", { class: "dim", text: rtf.format(away, "day") }) : null], pic));
      }
      count = lists.upcoming.length;
      note = t("x_upcoming_note");
    } else {
      const rows = lists[view] || [];
      for (const [id, name, s, tr, critics, pic] of rows) {
        results.append(row(platform, id, name, [score(s), trend(tr),
          crit(critics)], pic));
      }
      count = rows.length;
      note = t(view === "trending" ? "x_trending_note" : "x_popular_note");
    }
    bars(results);
    setStatus(`${note} ${t("x_count", { n: num(count) })}`);
  }

  // The first page: rows that scroll sideways (seen recently, trending, coming soon, the best known), each with a way to
  // the whole list.
  // The big picture at the head of the first page: the five trending games (or the best known), one at a time, each
  // with its name and figures. It turns by itself every few seconds (not with reduced motion; not while the pointer
  // or the keyboard is on it) and its picture, blurred, tints the page behind it (`--amb` on the page).
  const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // The width to ask the big picture at: the stage's width in device pixels, by steps of 320 (so a few sizes are cached),
  // from 640 to 1920 (Steam's library art is 1920 wide, no more).
  const heroWidth = () => {
    const css = Math.min(window.innerWidth || 1280, 1280) * Math.min(window.devicePixelRatio || 1, 2);
    return Math.min(1920, Math.max(640, Math.ceil(css / 320) * 320));
  };
  // A picture that came back narrower than 70 % of what was asked is a small one (a store header, a cover): not stretched.
  const isSmall = (got, asked) => got > 0 && got < asked * 0.7;
  function hero(platform, root, rows, kicker) {
    const items = rows.slice(0, 5);
    if (!items.length) return null;
    const art = (p, id, pic) => {
      const wide = p === "steam" && /^\d+$/.test(id) ? STORE_PICTURES.steam(id, "library_hero.jpg") : null;
      return [wide, tileOrigin(p, id, pic)];
    };
    const slides = items.map((row, i) => {
      const [id, name, s, tr, , pic] = row, p = row.p || platform;     // on the first page of all the platforms a row has its own
      const [wide, plain] = art(p, id, pic);
      const figure = el("figure", { class: "stage-art" });
      const draw = () => figure.replaceChildren(drawnCover({ id, name }, "tile"));
      if (wide || plain) {
        // Asked at the width the stage is drawn at (not a fixed 1280) and never enlarged (`we`): a picture smaller than that
        // comes back as it is, then the page shows it small and sharp over a blurred copy instead of stretching it.
        const want = heroWidth();
        const fit = (o) => proxied(o, want, 0, true);
        const img = el("img", { src: fit(wide || plain), alt: "", decoding: "async", referrerpolicy: "no-referrer", width: "1280", height: "480", loading: i ? "lazy" : "eager" });
        const backdrop = (o) => figure.style.setProperty("--bg", `url("${proxied(o, 160, 75)}")`);
        let tried = !wide, shown = wide || plain;
        backdrop(shown);
        img.addEventListener("load", () => figure.classList.toggle("small", isSmall(img.naturalWidth, want)));
        img.addEventListener("error", () => { if (!tried && plain) { tried = true; shown = plain; backdrop(plain); img.src = fit(plain); } else draw(); });
        figure.append(img);
      } else draw();
      return el("a", { class: "stage-slide", href: `#${p}/game/${encodeURIComponent(id)}` }, figure,
        el("div", { class: "stage-text" }, el("span", { class: "stage-kicker", text: kicker }), el("strong", { class: "stage-name", text: name }),
          el("span", { class: "stage-meta" }, score(s), trend(tr)), el("span", { class: "stage-cta", text: t("x_see_sheet") })));
    });
    const dots = items.map(([, name], i) => {
      const b = el("button", { type: "button", class: "stage-dot", "aria-label": name });
      b.addEventListener("click", () => { show(i); });
      return b;
    });
    const box = el("section", { class: "stage", "aria-roledescription": "carousel", "aria-label": kicker }, ...slides, el("div", { class: "stage-dots" }, ...dots));
    let at = 0, paused = false;
    function show(i) {
      at = (i + items.length) % items.length;
      slides.forEach((a, j) => { a.classList.toggle("on", j === at); a.tabIndex = j === at ? 0 : -1; a.setAttribute("aria-hidden", String(j !== at)); });
      dots.forEach((b, j) => b.setAttribute("aria-current", String(j === at)));
      const [wide, plain] = art(items[at][0], items[at][5]);
      const o = plain || wide;
      if (o) root.style.setProperty("--amb", `url("${proxied(o, 160, 75)}")`);
    }
    show(0);
    box.addEventListener("pointerenter", () => { paused = true; });
    box.addEventListener("pointerleave", () => { paused = false; });
    box.addEventListener("focusin", () => { paused = true; });
    box.addEventListener("focusout", () => { paused = false; });
    if (!calm() && items.length > 1) {
      const timer = setInterval(() => {
        if (!box.isConnected || root.hidden) { clearInterval(timer); return; }
        if (!paused && !document.hidden) show(at + 1);
      }, 6500);
    }
    return box;
  }

  // A burst of paper for a favourite out today (once a day; not with reduced motion).
  function confetti() {
    if (calm()) return;
    const box = el("div", { class: "confetti", "aria-hidden": "true" });
    for (let i = 0; i < 44; i++) {
      const bit = el("span");
      bit.style.setProperty("--x", `${Math.round(Math.random() * 100)}%`);
      bit.style.setProperty("--dx", `${Math.round(Math.random() * 160 - 80)}px`);
      bit.style.setProperty("--r", `${Math.round(Math.random() * 720 - 360)}deg`);
      bit.style.setProperty("--h", String(Math.round(Math.random() * 360)));
      bit.style.setProperty("--d", `${Math.round(Math.random() * 700)}ms`);
      box.append(bit);
    }
    document.body.append(box);
    setTimeout(() => box.remove(), 3600);
  }

  // The random game, drawn like a wheel: names go by, slower and slower, and stop on the game (not with reduced motion).
  function roulette(names, chosen, then) {
    if (calm() || typeof HTMLDialogElement === "undefined") { then(); return; }
    const name = el("strong", { class: "roulette-name" });
    const dlg = el("dialog", { class: "roulette", "aria-label": t("x_roulette") }, el("span", { class: "roulette-kicker", text: t("x_roulette") }), name);
    document.body.append(dlg);
    let stopped = false;
    dlg.addEventListener("close", () => { stopped = true; dlg.remove(); });
    dlg.showModal();
    const picks = names.slice(0, 13).concat(chosen);
    let i = 0;
    const step = () => {
      if (stopped) return;
      name.textContent = picks[i];
      name.classList.remove("tick");
      void name.offsetWidth;
      name.classList.add("tick");
      i += 1;
      if (i < picks.length) setTimeout(step, 55 + i * i * 2.4);
      else setTimeout(() => { if (stopped) return; stopped = true; dlg.close(); then(); }, 650);
    };
    step();
  }

  async function homeView(platform) {
    leaveBrowse();
    sheet.hidden = true;
    pressed("x-views", "view", "");
    setStatus(t("x_loading"));
    const [lists, every] = await Promise.all([get(`x/${platform}/lists.json`), get("x/stats.json").catch(() => null)]);
    const everywhere = platform === "all";
    // The lists of all the platforms hold rows with their platform in front: it goes on the row (`row.p`), the rest is as ever.
    if (everywhere) for (const kind of ["popular", "trending", "upcoming", "recent"]) lists[kind] = (lists[kind] || []).map(([p, ...r]) => Object.assign(r, { p }));
    const of = (r) => r.p || platform;
    const home = $("x-home");
    home.dataset.platform = platform;
    const row = (title, link, items) => (items.length ? el("section", { class: "homerow" },
      el("div", { class: "homerow-head" }, el("h3", { text: title }), link),
      el("ul", { class: "cardgrid carousel" }, ...items.map((c) => el("li", {}, c)))) : null);
    const all = (view, n) => (everywhere ? null : el("a", { class: "chip", href: `#${platform}/${view}`, text: t("x_see_all", { n: num(n) }) }));
    const known = (rows) => rows.slice(0, 12).map((r) => {
      const [id, name, s, tr, , pic] = r;
      return card(`#${of(r)}/game/${encodeURIComponent(id)}`, of(r), id, name, [score(s), trend(tr)], pic);
    });
    const seen = recents().slice().reverse().slice(0, 12).map((f) => {
      const at = f.k.indexOf("/");
      return card(favHref(f.k), f.k.slice(0, at), f.k.slice(at + 1), f.name, [], picOf(f));
    });
    const dated = (r) => { const [id, name, when, , pic] = r; return card(`#${of(r)}/game/${encodeURIComponent(id)}`, of(r), id, name, [el("span", { class: "date", text: ymd(when) })], pic); };
    const soon = (lists.upcoming || []).slice(0, 12).map(dated);
    // Just out: the last two weeks of the list (it holds sixty days, the data being a few days old at most).
    const cut = new Date(Date.now() - 14 * 864e5), since = cut.getFullYear() * 10000 + (cut.getMonth() + 1) * 100 + cut.getDate();
    const out = (lists.recent || []).filter((r) => r[2] >= since).slice(0, 12).map(dated);
    // The favourites that come out soon (the coming-soon list of the platform being looked at).
    const mine = new Set(favs().map((f) => f.k));
    const mineSoon = (lists.upcoming || []).filter((r) => mine.has(`${of(r)}/${r[0]}`)).slice(0, 12).map(dated);
    // A favourite out today: a line above everything and a burst of paper, the first time that day.
    const dn = new Date(), today = dn.getFullYear() * 10000 + (dn.getMonth() + 1) * 100 + dn.getDate();
    const outToday = (lists.recent || []).concat(lists.upcoming || []).filter((r) => r[2] === today && mine.has(`${of(r)}/${r[0]}`));
    let banner = null;
    if (outToday.length) {
      banner = el("p", { class: "today", role: "status", text: t("x_fav_today", { name: outToday.map((r) => r[1]).slice(0, 3).join(", ") }) });
      let seenToday = false;
      try { seenToday = localStorage.getItem("atlas-confetti") === String(today); localStorage.setItem("atlas-confetti", String(today)); } catch (e) { /* not kept */ }
      if (!seenToday) confetti();
    }
    // Since the last visit (a day or more ago): the games that entered the trending list or came out since.
    let fresh = [];
    try {
      const key = (r) => (everywhere ? `${of(r)}/${r[0]}` : r[0]);
      const ids = (lists.trending || []).map(key).concat((lists.recent || []).map(key));
      const all = JSON.parse(localStorage.getItem("atlas-visit") || "{}"), was = all[platform];
      let e = was && Array.isArray(was.cur) ? was : null;
      if (!e) e = { d: today, prev: null, cur: ids };
      else if (e.d !== today) e = { d: today, prev: e.cur, cur: ids };
      else e = { ...e, cur: ids };
      all[platform] = e;
      localStorage.setItem("atlas-visit", JSON.stringify(all));
      if (e.prev) {
        const old = new Set(e.prev), mark = new Set();
        const rows = (lists.recent || []).map((r) => ({ k: key(r), p: of(r), id: r[0], name: r[1], s: r[3], pic: r[4] }))
          .concat((lists.trending || []).map((r) => ({ k: key(r), p: of(r), id: r[0], name: r[1], s: r[2], pic: r[5] })));
        fresh = rows.filter((r) => !old.has(r.k) && !mark.has(r.k) && mark.add(r.k)).slice(0, 12)
          .map((r) => card(`#${r.p}/game/${encodeURIComponent(r.id)}`, r.p, r.id, r.name, [score(r.s)], r.pic));
      }
    } catch (e) { /* no storage: no such row */ }
    const lead = hero(platform, home, (lists.trending || []).length >= 3 ? lists.trending : (lists.popular || []), (lists.trending || []).length >= 3 ? t("x_trending") : t("x_popular"));
    // The other platforms, the biggest first, each a tile to its own first page.
    const tiles = every && Array.isArray(every.platforms) ? every.platforms.filter((r) => PLATFORMS.includes(r[0]) && r[0] !== platform && r[1])
      .sort((x, y) => (FIRST_VISIT.indexOf(x[0]) + 1 || 99) - (FIRST_VISIT.indexOf(y[0]) + 1 || 99)).slice(0, everywhere ? 24 : 16) : [];   // today's big platforms first, then by size
    const platRow = tiles.length ? el("section", { class: "homerow" }, el("div", { class: "homerow-head" }, el("h3", { text: t("x_home_platforms") })),
      el("ul", { class: "platiles" }, ...tiles.map(([p, n]) => {
        const a = el("a", { class: "platile", href: `#${p}/home` }, el("b", { text: shortName(p) }), el("small", { class: "dim", text: `${t("x_st_games")} · ${num(n)}` }));
        a.style.setProperty("--tint", tintOf(p));
        return el("li", {}, a);
      }))) : null;
    home.replaceChildren(...[
      banner,
      lead,
      platRow,
      row(t("x_recent"), null, seen),
      row(t("x_since"), null, fresh),
      row(t("x_fav_soon"), null, mineSoon),
      row(t("x_out_now"), null, out),
      row(t("x_trending"), all("trending", (lists.trending || []).length), known(lists.trending || [])),
      row(t("x_upcoming"), all("upcoming", (lists.upcoming || []).length), soon),
      row(t("x_popular"), all("popular", (lists.popular || []).length), known(lists.popular || [])),
    ].filter(Boolean));
    bars(home);
    results.replaceChildren();
    results.hidden = true;
    home.hidden = false;
    setStatus("");
    // "On this day" comes last and on its own: a file of its own, asked after the page is up.
    const now = new Date(), day = String((now.getMonth() + 1) * 100 + now.getDate()).padStart(4, "0");
    if (!everywhere) get(`x/${platform}/days.json`).then((d) => {
      const rows = ((d.days || {})[day] || []).map(([id, name, when, , pic]) =>
        card(`#${platform}/game/${encodeURIComponent(id)}`, platform, id, name, [el("span", { class: "date", text: ymd(when) })], pic));
      const block = row(t("x_this_day"), null, rows);
      if (block && !home.hidden && home.dataset.platform === platform) { home.append(block); bars(block); }
    }, () => {});
  }

  // Close names: every word asked is within a letter or two of a word of the name (or of the start of one), so
  // a slip in the spelling still finds the game. `within` stops as soon as the distance is past `max`.
  function within(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return false;
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      let low = i;
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (cur[j] < low) low = cur[j];
      }
      if (low > max) return false;
      prev = cur;
    }
    return prev[b.length] <= max;
  }
  function near(q, name) {
    const words = fold(name).split(/[^a-z0-9]+/).filter(Boolean);
    return q.split(/\s+/).filter(Boolean).every((w) => {
      const max = w.length > 6 ? 2 : w.length > 3 ? 1 : 0;
      return max > 0 && words.some((x) => within(w, x, max) || (x.length > w.length && within(w, x.slice(0, w.length), max)));
    });
  }

  async function find(platform, words) {
    leaveBrowse();
    sheet.hidden = true;
    results.hidden = false;
    pressed("x-views", "view", "");
    const q = fold(words.trim());
    if (!q) return go(`#${platform}/popular`);
    if (/^[0-9a-f]{16}$/i.test(q) || (platform === "steam" && /^\d+$/.test(q))) {
      return go(`#${platform}/game/${platform === "switch" ? q.toUpperCase() : q}`);
    }
    setStatus(t("x_loading"));
    const names = await get(`x/${platform}/names.json`);
    // A game once, under the first name that matches (an edition's name opens its game: the rows share its id).
    const found = [], once = new Set();
    for (const [id, name, s] of names) {
      if (fold(name).includes(q) && !once.has(id)) { once.add(id); found.push([id, name, s]); }
      if (found.length >= 200) break;
    }
    // Nothing has the words as typed: the names that are a slip away from them.
    let close = false;
    if (!found.length && q.length > 3) {
      for (const [id, name, s] of names) {
        if (near(q, name) && !once.has(id)) { once.add(id); found.push([id, name, s]); }
        if (found.length >= 60) break;
      }
      close = found.length > 0;
    }
    results.replaceChildren(...found.map(([id, name, s]) => row(platform, id, name, [score(s)])));
    bars(results);
    setStatus(found.length ? (close ? t("x_near", { n: num(found.length) }) : t("x_count", { n: num(found.length) })) : "");
    if (!found.length) nothing([action(t("x_empty_all"), `#all/search/${encodeURIComponent(words.trim())}`), action(t("x_empty_browse"), `#${platform}/browse`)]);
  }

  // The search over every platform at once: all the names lists, asked only when the visitor asks for it.
  async function findAll(words) {
    leaveBrowse();
    sheet.hidden = true;
    results.hidden = false;
    pressed("x-views", "view", "");
    const q = fold(words.trim());
    if (!q) return go(`#${from || PLATFORMS[0]}/popular`);
    setStatus(t("x_loading"));
    const lists = await Promise.all(PLATFORMS.map((p) => get(`x/${p}/names.json`).then((names) => [p, names], () => [p, []])));
    const found = [];
    for (const [p, names] of lists) for (const [id, name, s] of names) if (fold(name).includes(q)) found.push([p, id, name, s]);
    found.sort((a, b) => (b[3] - a[3]) || a[2].localeCompare(b[2]));
    const once = new Set(), shown = found.filter(([p, id]) => !once.has(`${p}/${id}`) && once.add(`${p}/${id}`)).slice(0, 200);
    results.replaceChildren(...shown.map(([p, id, name, s]) => row(p, id, name, [el("span", { class: "badge", text: S._names[p] || p }), score(s)])));
    bars(results);
    setStatus(found.length ? t("x_count", { n: num(found.length) }) : "");
    if (!found.length) nothing([action(t("x_empty_browse"), `#${from || PLATFORMS[0]}/browse`)]);
  }

  function section(title, ...content) {
    return el("section", {}, el("h3", { text: title }), ...content);
  }

  // The technical details of a game (tools/tech.py): where it runs, how the Steam Deck takes it, who can
  // play together, what it offers, its languages and its age ratings; each store's, put together.
  const OS_NAMES = { windows: "Windows", mac: "macOS", linux: "Linux", xbox: "Xbox" };
  const FEATURES = ["achievements", "cloud", "controller", "controller_partial", "crossplay", "play_anywhere", "4k", "hdr", "60fps", "vrr", "keyboard_mouse"];
  const AGES = ["PEGI", "ESRB", "USK", "CERO"];
  let languageNames = null;
  const languageName = (code) => {
    try {
      languageNames = languageNames || new Intl.DisplayNames([LANG], { type: "language" });
      return languageNames.of(code) || code;
    } catch (e) { return code; }
  };

  // Whether a game's language is the visitor's (tools/tech.py's matches()): the same language, and the same region or
  // script unless one of the two names none ("pt" is "pt-BR" for the visitor, "zh-Hans" is not "zh-Hant").
  const ownLanguage = (code) => {
    const a = code.split("-"), b = LANG.split("-");
    return a[0] === b[0] && (a.length === 1 || b.length === 1 || a[1] === b[1]);
  };

  function techBlock(es, wd) {
    const techs = es.map((e) => e.tech).filter(Boolean);
    wd = wd || {};
    if (!techs.length && !(wd.age || wd.engine)) return null;
    const union = (key) => [...new Set(techs.flatMap((x) => x[key] || []))];
    const dl = el("dl", { class: "traits" });
    const row = (label, ...content) => dl.append(el("div", {}, el("dt", { text: label }), el("dd", {}, ...content)));
    const chips = (items) => items.map((x) => el("span", { class: "chip", text: x }));

    // On a sheet of several platforms these are the PC's systems only (the platforms are the tiles): "Runs on Windows"
    // would say the game is not on the consoles.
    const several = es.length > 1;
    const os = union("os").filter((o) => !several || ["windows", "mac", "linux"].includes(o));
    if (os.length) row(several ? t("x_runs_on_pc") : t("x_runs_on"), ...chips(os.map((o) => OS_NAMES[o] || o)));
    const deck = techs.map((x) => x.deck).find(Boolean);
    if (deck) row("Steam Deck", ...chips([t(`x_deck_${deck}`)]));
    const most = (key) => Math.max(0, ...techs.map((x) => (x.players && x.players[key]) || 0));
    const players = [most("local") ? t("x_players_local", { n: most("local") }) : "", most("online") ? t("x_players_online", { n: most("online") }) : ""].filter(Boolean);
    if (players.length) row(t("x_players"), ...chips(players));
    const found = new Set(union("feat"));
    if (found.has("controller")) found.delete("controller_partial");
    const feat = FEATURES.filter((f) => found.has(f));
    if (feat.length) row(t("x_features"), ...chips(feat.map((f) => t(`x_f_${f}`))));
    const access = union("access");
    if (access.length) row(t("x_accessibility"), ...chips(access.map((a) => t(`x_access_${a}`))));
    if (wd.engine && wd.engine.length) row(t("x_engine"), ...chips(wd.engine));
    const ages = [];
    for (const system of AGES) {
      // The stores' ratings first, Wikidata's for the systems they do not give.
      const one = techs.flatMap((x) => x.age || []).concat(wd.age || []).find((a) => a[0] === system);
      if (one) ages.push(`${one[0]} ${one[1]}`);
    }
    if (ages.length) row(t("x_age"), ...chips(ages));
    const list = (label, codes) => {
      if (!codes.length) return;
      // The visitor's own language first and marked (tools/tech.py's matches()).
      codes = [...codes].sort((a, b) => ownLanguage(b) - ownLanguage(a));
      const items = codes.map((c) => el("span", { class: ownLanguage(c) ? "chip mine" : "chip", text: languageName(c) }));
      const shown = items.slice(0, 6), rest = items.slice(6);
      row(label, ...shown, rest.length ? el("details", { class: "more-chips" }, el("summary", { class: "chip", text: `+${num(rest.length)}` }), ...rest) : null);
    };
    list(t("x_languages"), union("langs"));
    list(t("x_voices"), union("voices"));
    scrollFades(dl);
    return dl.childElementCount ? section(t("x_tech"), dl) : null;
  }

  // The pictures of a game (tools/tech.py's `img`: the stores' own names for them). The visitor's browser
  // never asks a store: it asks wsrv.nl (an image cache and resize service in the European Union), which asks
  // the store, hands the picture back resized and sends nothing about the visitor on. Where a game has no
  // picture, or one does not load, the page draws a cover (a colour from its name, its first genre's icon).
  const PROXY = "https://wsrv.nl/";
  const STORE_PICTURES = {
    steam: (id, name) => `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${id}/${name}`,
    gog: (id, name, shot) => `https://images.gog-statics.com/${name}${shot ? ".jpg" : ""}`,
    xbox: (id, name) => `https://store-images.s-microsoft.com/image/${name}`,
  };
  // `keep`: never enlarged (wsrv.nl's `we`), a picture smaller than the width comes back at its own.
  const proxied = (origin, width, height, keep) =>
    `${PROXY}?url=${encodeURIComponent(origin)}&w=${width}${height ? `&h=${height}&fit=cover` : ""}${keep ? "&we" : ""}&output=webp&q=75`;

  // Which pictures a sheet draws: the first store that has each kind (landscape, vertical, screenshots).
  function pictures(es) {
    const found = { shots: [], backdrops: [] };
    for (const e of es) {
      // Steam's wide library art and logo are at fixed names for the games that have them: a missing one just does not load.
      if (e.p === "steam" && STORE_PICTURES.steam) {
        found.backdrops.push(STORE_PICTURES.steam(e.id, "library_hero.jpg"));
        if (!found.logo) found.logo = STORE_PICTURES.steam(e.id, "logo.png");
      }
      const img = e.tech && e.tech.img, make = STORE_PICTURES[e.p];
      if (!img || !make) continue;
      if (!found.hero && img.h) found.hero = make(e.id, img.h);
      if (!found.poster && img.v) found.poster = make(e.id, img.v);
      if (!found.shots.length && img.s && img.s.length) found.shots = img.s.map((n) => make(e.id, n, true));
    }
    if (found.hero) found.backdrops.push(found.hero);
    // Where no store has a vertical cover, IGDB's (it has one for the consoles' games too).
    // IGDB's artwork is a wide picture too: the backdrop of the games no store has one for (the consoles' games).
    const art = es.find((e) => e.igdb_art);
    if (art) found.backdrops.push(`https://images.igdb.com/igdb/image/upload/t_1080p/${art.igdb_art}.jpg`);
    const igdb = es.find((e) => e.igdb_cover);
    if (!found.poster && igdb) found.poster = `https://images.igdb.com/igdb/image/upload/t_cover_big/${igdb.igdb_cover}.jpg`;
    return found;
  }

  const hueOf = (text) => {
    let h = 0;
    for (const c of String(text)) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0;
    return h % 360;
  };

  // A cover drawn by the page: no tracker, no request, always there.
  function drawnCover(m, extra) {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 460 215");
    svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
    svg.setAttribute("aria-hidden", "true");
    const hue = hueOf(m.qid || m.id || m.name || "");
    const rect = document.createElementNS(SVG, "rect");
    for (const [k, v] of [["width", "460"], ["height", "215"], ["fill", `hsl(${hue} 42% 22%)`]]) rect.setAttribute(k, v);
    svg.append(rect);
    const glow = document.createElementNS(SVG, "circle");
    for (const [k, v] of [["cx", "360"], ["cy", "40"], ["r", "170"], ["fill", `hsl(${(hue + 40) % 360} 60% 38%)`], ["opacity", "0.35"]]) glow.setAttribute(k, v);
    svg.append(glow);
    const genre = m.traits && m.traits.genres && m.traits.genres[0];
    if (genre && document.getElementById(`i-g-${genre}`)) {
      const use = document.createElementNS(SVG, "use");
      for (const [k, v] of [["href", `#i-g-${genre}`], ["x", "290"], ["y", "30"], ["width", "150"], ["height", "150"],
        ["fill", "none"], ["stroke", "currentColor"], ["stroke-width", "1.2"], ["opacity", "0.35"]]) use.setAttribute(k, v);
      svg.append(use);
    }
    return el("figure", { class: `cover drawn${extra ? ` ${extra}` : ""}` }, svg, el("figcaption", { text: m.name || m.id || "" }));
  }

  function pictureCover(m, origin, kind) {
    const vertical = kind === "poster";
    const img = el("img", { src: proxied(origin, vertical ? 280 : 920, vertical ? 420 : 430), alt: "", decoding: "async", referrerpolicy: "no-referrer",
      width: vertical ? "140" : "460", height: vertical ? "210" : "215" });
    const figure = el("figure", { class: `cover${vertical ? " poster" : ""}` }, img);
    img.addEventListener("error", () => figure.replaceWith(drawnCover(m, vertical ? "poster" : "")));
    return figure;
  }

  // A screenshot opens in a dialog on the page (arrows, Escape, a swipe) instead of a new tab; the link still goes
  // to the picture for a middle click. Only the opened picture is fetched at its large size.
  let viewer = null;
  function openViewer(origins, start) {
    if (!viewer) {
      const img = el("img", { alt: "", decoding: "async", referrerpolicy: "no-referrer" });
      const mk = (cls, key, text) => el("button", { type: "button", class: `viewer-btn ${cls}`, "aria-label": t(key), text });
      const prev = mk("prev", "x_prev", "‹"), next = mk("next", "x_next", "›"), close = mk("close", "x_close", "✕");
      const count = el("p", { class: "viewer-count", "aria-live": "polite" });
      const dialog = el("dialog", { class: "viewer" }, img, prev, next, close, count);
      viewer = { dialog, img, count, origins: [], at: 0 };
      const go = (d) => { const n = viewer.origins.length; viewer.at = (viewer.at + d + n) % n; viewerShow(); };
      prev.addEventListener("click", () => go(-1));
      next.addEventListener("click", () => go(1));
      close.addEventListener("click", () => dialog.close());
      dialog.addEventListener("click", (ev) => { if (ev.target === dialog || ev.target === img) dialog.close(); });
      dialog.addEventListener("keydown", (ev) => {
        if (ev.key === "ArrowLeft") go(-1);
        else if (ev.key === "ArrowRight") go(1);
      });
      let x0 = null;
      dialog.addEventListener("pointerdown", (ev) => { x0 = ev.clientX; });
      dialog.addEventListener("pointerup", (ev) => { if (x0 !== null && Math.abs(ev.clientX - x0) > 50) go(ev.clientX < x0 ? 1 : -1); x0 = null; });
      document.body.append(dialog);
    }
    viewer.origins = origins;
    viewer.at = start;
    viewerShow();
    viewer.dialog.showModal();
  }

  // The picture asked, its place among the others, and the next one fetched ahead so the arrow shows it at once.
  function viewerShow() {
    const { origins, at } = viewer, n = origins.length;
    viewer.img.src = proxied(origins[at], 1280);
    viewer.count.textContent = `${num(at + 1)} / ${num(n)}`;
    viewer.dialog.classList.toggle("single", n < 2);
    if (n > 1) {
      const ahead = new Image();
      ahead.referrerPolicy = "no-referrer";
      ahead.src = proxied(origins[(at + 1) % n], 1280);
    }
  }

  function gallery(origins) {
    if (!origins.length) return null;
    const strip = el("div", { class: `shots n${Math.min(origins.length, 5)}` });
    origins.forEach((origin, i) => {
      const img = el("img", { src: proxied(origin, i ? 320 : 480, i ? 180 : 270), alt: t("x_screenshot", { n: i + 1 }), loading: i < 2 ? "eager" : "lazy", decoding: "async",
        referrerpolicy: "no-referrer", width: i ? "240" : "360", height: i ? "135" : "203" });
      // On a wide screen the first is large and four more beside it; the last of them says how many are left.
      const link = el("a", { href: proxied(origin, 1280), target: "_blank", rel: "noreferrer noopener", referrerpolicy: "no-referrer", class: i ? "" : "first",
        "data-more": i === 4 && origins.length > 5 ? `+${num(origins.length - 5)}` : null }, img);
      link.addEventListener("click", (ev) => {
        if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button || typeof HTMLDialogElement === "undefined") return;
        ev.preventDefault();
        openViewer(origins, i);
      });
      // A picture that does not come is asked once more a moment later (the image service can answer late, a phone's
      // connection can drop); if it still does not, it goes, and a strip left with none takes its heading with it.
      let again = false;
      img.addEventListener("error", () => {
        // Steam files a newer game's screenshots in a folder of their own (steam/apps/<id>/<hash>/ss_<hash>.jpg): until the
        // build of 2026-11-16 republishes steam-store with the folder in the name, a name without it is tried that way.
        const hashed = origin.replace(/\/apps\/(\d+)\/(ss_([0-9a-f]{40})\.jpg)$/, "/apps/$1/$3/$2");
        if (!again && hashed !== origin) { again = true; origins[i] = hashed; img.src = proxied(hashed, i ? 320 : 480, i ? 180 : 270); link.href = proxied(hashed, 1280); return; }
        if (!again) { again = true; setTimeout(() => { img.src = `${img.src}${img.src.includes("?") ? "&" : "?"}retry=1`; }, 1500); return; }
        link.remove();
        if (!strip.childElementCount) strip.closest("section")?.remove();
      });
      strip.append(link);
    });
    return section(t("x_gallery"), strip);
  }

  // The wide picture behind the head of a sheet: the first of the candidates that loads, else a vertical cover
  // blurred, else nothing (the head then draws its cover). Decorative: no alt, no request without a candidate.
  function backdrop(origins, poster) {
    const layer = el("div", { class: "backdrop", "aria-hidden": "true" });
    const queue = origins.slice();
    let blur = false;
    const img = el("img", { alt: "", decoding: "async", referrerpolicy: "no-referrer", width: "1280", height: "430" });
    const next = () => {
      let origin = queue.shift();
      if (!origin && poster && !blur) { origin = poster; blur = true; layer.classList.add("blurred"); }
      if (!origin) { layer.remove(); return; }
      img.src = proxied(origin, 1280, 430);
    };
    img.addEventListener("load", () => layer.classList.add("ready"));
    img.addEventListener("error", next);
    layer.append(img);
    next();
    return layer;
  }

  // The sheet's colour from its picture: the picture asked small (32 x 18) with the CORS header wsrv.nl sends, its
  // pixels averaged (the vivid ones count most), and the hue kept for a glow behind the head. Nothing happens if the
  // picture cannot be read: the sheet keeps its platform's tint.
  let moodRun = 0;
  function mood(origin, target) {
    const mine = ++moodRun;
    target.classList.remove("moody");
    if (!origin) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("load", () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 32;
        canvas.height = 18;
        const g = canvas.getContext("2d", { willReadFrequently: true });
        g.drawImage(img, 0, 0, 32, 18);
        const d = g.getImageData(0, 0, 32, 18).data;
        let r = 0, gr = 0, b = 0, w = 0;
        for (let i = 0; i < d.length; i += 4) {
          const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
          const sat = mx ? (mx - mn) / mx : 0, wt = mx > 40 ? sat * sat + 0.01 : 0.001;
          r += d[i] * wt; gr += d[i + 1] * wt; b += d[i + 2] * wt; w += wt;
        }
        r /= w; gr /= w; b /= w;
        const mx = Math.max(r, gr, b), mn = Math.min(r, gr, b);
        if (mx - mn < 12) return;                                  // grey: no colour to take
        const c = mx - mn;
        let h = mx === r ? ((gr - b) / c) % 6 : mx === gr ? (b - r) / c + 2 : (r - gr) / c + 4;
        h = Math.round(((h * 60) + 360) % 360);
        if (mine !== moodRun) return;
        target.style.setProperty("--mood", `hsl(${h} 65% 52%)`);
        target.classList.add("moody");
      } catch (e) { /* the picture could not be read */ }
    });
    img.src = proxied(origin, 32, 18);
  }

  // The picture behind the head slides up and fades as the page is scrolled (not with reduced motion).
  let parallax = 0;
  window.addEventListener("scroll", () => {
    if (parallax || calm() || sheet.hidden) return;
    parallax = requestAnimationFrame(() => {
      parallax = 0;
      sheet.style.setProperty("--par", String(Math.min(1, Math.max(0, window.scrollY / 420)).toFixed(3)));
    });
  }, { passive: true });

  const toneOf = (v) => (v >= 75 ? "high" : v >= 50 ? "mid" : "low");

  // A score out of 100 as a ring (a dasharray set by script, as the bars' widths: the CSP allows no style attribute).
  // A ring says what it measures when pressed (a finger has no hover): its help under the rings.
  function ringSvg(v) {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 36 36");
    svg.setAttribute("aria-hidden", "true");
    for (const cls of ["track", "arc"]) {
      const c = document.createElementNS(SVG, "circle");
      for (const [k, x] of [["cx", "18"], ["cy", "18"], ["r", "15.5"], ["class", cls]]) c.setAttribute(k, x);
      if (cls === "arc") { c.setAttribute("pathLength", "100"); c.setAttribute("stroke-dasharray", `${Math.max(2, Math.min(100, v))} 100`); }
      svg.append(c);
    }
    return svg;
  }

  // A small ring with no help, for a platform's tile (the renown there; its label is the tile's text).
  const miniRing = (v, label) => el("span", { class: `mini-ring ${toneOf(v)}`, role: "img", "aria-label": `${label}: ${v} / 100` }, ringSvg(v), el("b", { text: String(v), "aria-hidden": "true" }));

  // A ring says what it is in its tooltip (the help), not in a text opened by a press.
  function ring(v, label, help) {
    const figure = el("b", { text: String(v), "aria-hidden": "true" });
    // The figure climbs to its value as the ring fills (not with reduced motion).
    if (!calm() && v > 0) {
      const t0 = performance.now();
      figure.textContent = "0";
      const tick = (now) => {
        const k = Math.min(1, (now - t0) / 800);
        figure.textContent = String(Math.round(v * (1 - (1 - k) ** 3)));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    return el("div", { class: `ring ${toneOf(v)}`, role: "img", "aria-label": `${label}: ${v} / 100`, title: help },
      ringSvg(v), figure, el("small", { text: label, "aria-hidden": "true" }));
  }

  // A sheet is drawn from one model, whether it is of a game on one platform or on several:
  //   { name, id, qid, platforms: [{ p, id, release, upcoming, popular, reviews, rating, igdb_rating, steam,
  //     gamepass, editions, edition_of }], traits, similar: [[kind, ref, name, score]], links }
  // (a similar game's kind is "u" for a game with a sheet of all its platforms, else its platform).
  const gameHref = (kind, ref) => (kind === "u" ? `#game/${encodeURIComponent(ref)}` : `#${kind}/game/${encodeURIComponent(ref)}`);
  const storeName = (p) => (p === "steam" ? "Steam" : STORE_NAMES[p] || S._names[p] || p);

  // A platform's tile on a sheet: its short name large and faint behind it, with a computer or a console drawn
  // beside, and a tint of its own (no brand's logo: the platforms' owners keep theirs).
  const SHORT = { switch: "Switch", steam: "Steam", gog: "GOG", xbox: "Xbox", ps4: "PS4", ps5: "PS5", ps3: "PS3", ps2: "PS2", ps1: "PS1",
    psp: "PSP", psv: "Vita", "3ds": "3DS", nds: "DS", wiiu: "Wii U", wii: "Wii", gamecube: "GameCube", n64: "N64", snes: "SNES", nes: "NES",
    "xbox-og": "Xbox", xbox360: "360", genesis: "Mega Drive", dreamcast: "Dreamcast", saturn: "Saturn", gb: "Game Boy", gbc: "GBC", gba: "GBA" };
  const PC = new Set(["steam", "gog", "dos", "amiga", "atarist", "c64", "msx", "zxspectrum", "amstradcpc", "apple2"]);
  // Each platform's own colour, the one its machines and stores are known by (a colour, not a mark); a hue from
  // the id for the others.
  const TINTS = { switch: "#e60012", "3ds": "#ce181e", nds: "#b8bcc6", wii: "#34bedd", wiiu: "#009ac7", gamecube: "#6a5acd",
    n64: "#2c9a3c", snes: "#8f7fd0", nes: "#e60012", fds: "#e8b400", gb: "#8bac0f", gbc: "#f5b60a", gba: "#5a4fcf",
    steam: "#1a9fff", gog: "#a649d6", xbox: "#107c10", "xbox-og": "#3fa535", xbox360: "#9bc848",
    ps1: "#b7b7b7", ps2: "#2d50c8", ps3: "#5a6e8c", ps4: "#0070d1", ps5: "#2f6ff0", psp: "#6d7c95", psv: "#1f63c6",
    genesis: "#0060a8", sms: "#e03a3e", gamegear: "#3a3d9c", saturn: "#4b5bb5", dreamcast: "#f26f22", segacd: "#2b6cc4",
    neogeo: "#d8a71d", turbografx16: "#ff6a13", atari2600: "#c8102e", colecovision: "#e4572e", c64: "#6c5eb5",
    amiga: "#ff5a1f", atarist: "#9a9a9a", msx: "#2f7ad8", zxspectrum: "#e8262e", amstradcpc: "#2fb34a", apple2: "#58b947",
    dos: "#00a6a6", "3do": "#d4af37", cdi: "#3b6fd1", arcade: "#ff3cac" };
  function platTile(p, main, store) {
    const li = el("li", { class: "plat" }, el("span", { class: "wm", "aria-hidden": "true" },
      icon(PC.has(p) ? "i-d-pc" : "i-d-console"), el("b", { text: SHORT[p] || p.toUpperCase() })), main, store || null);
    li.style.setProperty("--tint", TINTS[p] || `hsl(${hueOf(p)} 60% 50%)`);
    return li;
  }

  // The time between two releases, in the visitor's language and the unit that reads best ("11 months").
  const dayOf = (n) => { const x = String(n); return Date.UTC(+x.slice(0, 4), +x.slice(4, 6) - 1, +x.slice(6, 8)) / 86400000; };
  function gap(from, to) {
    const d = Math.round(dayOf(to) - dayOf(from));
    const [unit, n] = d < 60 ? ["day", d] : d < 730 ? ["month", Math.round(d / 30.4)] : ["year", Math.round(d / 36.5) / 10];
    return new Intl.NumberFormat(LANG, { style: "unit", unit, unitDisplay: "long", maximumFractionDigits: 1 }).format(n);
  }

  // The day each platform came out (its first machines or its store): a game's date before it is the game's, not the
  // platform's (Wikidata says one first date for every machine when it names none), and is not shown there.
  const LAUNCH = { steam: 20030912, gog: 20080908, xbox: 20131122, ps4: 20131115, ps5: 20201112, ps3: 20061111, ps2: 20000304,
    ps1: 19941203, psp: 20041212, psv: 20111217, "3ds": 20110226, nds: 20041121, wiiu: 20121118, wii: 20061119, gamecube: 20010914,
    n64: 19960623, snes: 19901121, nes: 19830715, "xbox-og": 20011115, xbox360: 20051122, genesis: 19881029, dreamcast: 19981127,
    saturn: 19941122, gb: 19890421, gbc: 19981121, gba: 20010621, switch: 20170303 };
  const shortName = (p) => SHORT[p] || S._names[p] || p;
  // A game's day on a platform, 0 when it is the game's, from before the platform existed.
  // A store's placeholder for a game not dated yet (the Microsoft Store's 9998-12-30) is no day either.
  const dayOn = (e) => { const d = e.release || e.upcoming; return d && d < 21000101 && !(LAUNCH[e.p] && d < LAUNCH[e.p]) ? d : 0; };
  const todayNum = () => Number(new Date().toISOString().slice(0, 10).replace(/-/g, ""));
  // PlayStation 4 and 5 with the same date and score are one tile (and one row of the dates): the PS4's entry.
  const joinedPlay = (es) => {
    const ps4 = es.find((e) => e.p === "ps4"), ps5 = es.find((e) => e.p === "ps5");
    const raw = (e) => e.release || e.upcoming || 0;
    return ps4 && ps5 && raw(ps4) === raw(ps5) && JSON.stringify(ps4.popular || null) === JSON.stringify(ps5.popular || null) ? ps4 : null;
  };

  // The "By platform" tiles, oldest release first (the game's story): the platform's own colour, its name, its renown as a
  // small ring (said once, under the title), the release with how long after which platform, what is known of it
  // (reviews, else the players' rating), what the platform adds (Game Pass, Steam Deck), the store's link with its word,
  // and the one it is best known on said in words. PlayStation 4 and 5 with the same figures are one tile.
  function platformTiles(es) {
    // A date before the platform existed is the game's: left off the tile and out of the order and the "first".
    const when = dayOn;
    const ordered = [...es].sort((x, y) => (when(x) || 99999999) - (when(y) || 99999999) || ((y.popular || [0])[0] - (x.popular || [0])[0]));
    const ps5 = ordered.find((e) => e.p === "ps5");
    const joined = joinedPlay(es);
    const sorted = ordered.filter((e) => e !== joined);
    const days = sorted.map(when).filter(Boolean);
    const first = days.length ? Math.min(...days) : 0;
    // The first is said only when one platform alone has it (a tie says nothing).
    const firstOnes = sorted.filter((e) => when(e) === first);
    const dated = new Set(days).size > 1;
    const firstPlat = sorted.find((e) => when(e) === first);
    const top = es.filter((e) => e.popular).sort((x, y) => y.popular[0] - x.popular[0])[0];
    const several = es.filter((e) => e.popular).length > 1;
    return sorted.map((e) => {
      const day = when(e);
      const rev = e.reviews || e.rating;
      const name = e === ps5 && joined ? `${S._names.ps4 || "PlayStation 4"} · 5` : S._names[e.p] || e.p;
      const deck = e.tech && e.tech.deck >= 2 ? `Steam Deck · ${t(`x_deck_${e.tech.deck}`)}` : "";
      const isTop = top === e && several;
      const lines = [];
      lines.push(el("span", { class: "plat-name" }, el("span", { class: "badge plat-title", text: name }),
        isTop ? el("span", { class: "chip best-chip", title: t("x_best_platform"), text: `★ ${t("x_best_short")}` }) : null));
      // The store's reviews: the share of good ones large in the rings' colours, how many beside it, a thin bar. The
      // players' rating (IGDB's) is the game's, not the platform's: it is in the head's rings, not on every tile.
      const known = rev ? el("span", { class: "rev-line", title: t("x_reviews", { n: num(rev[0]), p: rev[1] }) },
        el("b", { class: `pct ${toneOf(rev[1])}`, text: `${num(rev[1])} %` }), el("span", { class: "dim", text: t("x_review_count", { n: num(rev[0]) }) }),
        el("span", { class: "bar wide", "aria-hidden": "true" }, el("i", { "data-w": String(rev[1]) }))) : null;
      if (day) {
        const later = dated && day > first && firstPlat ? el("span", { class: "chip gap", title: t("x_later", { d: gap(first, day) }),
          text: t("x_after", { d: gap(first, day), platform: shortName(firstPlat.p) }) }) : null;
        lines.push(el("span", { class: "plat-when" }, el("span", { class: "date", text: e.release && day === e.release && day <= todayNum() ? ymd(day) : t("x_coming", { date: ymd(day) }) }), later,
          dated && day === first && firstOnes.length === 1 ? el("span", { class: "chip first", text: t("x_first") }) : null, known));
      }
      const extras = [e.gamepass ? el("span", { class: "chip", text: "Game Pass" }) : null, deck ? el("span", { class: "chip", text: deck }) : null].filter(Boolean);
      // The reviews stand on the date's line; with no date they go with the extras.
      if ((known && !day) || extras.length) lines.push(el("span", { class: "plat-more" }, day ? null : known, ...extras));
      const main = el("div", { class: `plat-main${e.popular ? " has-ring" : ""}` }, e.popular ? miniRing(e.popular[0], t("x_score")) : null, ...lines);
      const shop = storePage(e) ? el("a", { class: "store", href: storePage(e), rel: "noreferrer noopener", referrerpolicy: "no-referrer", target: "_blank",
        title: t("x_open_store", { store: name }), "aria-label": t("x_open_store", { store: name }) }, el("span", { text: t("x_store") }), el("span", { "aria-hidden": "true", text: " ↗" })) : null;
      const li = platTile(e.p, main, shop);
      if (e === ps5 && joined) li.querySelector(".wm b").textContent = "PS4·5";
      if (isTop) li.classList.add("best");
      return li;
    });
  }

  // A trailer's player: nothing is asked of YouTube until the visitor presses play (a button, the note under it says what
  // loads), then its privacy-enhanced player (youtube-nocookie.com: no cookie before the video plays) in a sandboxed frame
  // that sends YouTube the site's address only (strict-origin: the player refuses to start without a referrer, "error 153").
  // The Content-Security-Policy's frame-src is that address alone. The link out stays in "Links".
  function trailerPlayer(id) {
    const box = el("figure", { class: "trailer" });
    const play = el("button", { type: "button", class: "trailer-play" }, el("span", { "aria-hidden": "true", text: "▶" }), el("span", { text: t("x_trailer_play") }));
    play.addEventListener("click", () => {
      const frame = el("iframe", { class: "trailer-frame", title: t("x_trailer"), loading: "lazy", referrerpolicy: "strict-origin", allowfullscreen: "",
        allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", sandbox: "allow-scripts allow-same-origin allow-presentation",
        src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&playsinline=1` });
      box.replaceChildren(frame);
    });
    box.append(play, el("figcaption", { class: "dim", text: t("x_trailer_note") }));
    return box;
  }

  // The release dates of a game on several platforms on one axis: a row a platform (name, a dot where its date falls
  // between the first and the last, the date); the dot is for the eye, the names and dates are the text.
  function timeline(es) {
    const joined = joinedPlay(es);
    const dated = es.filter((e) => e.release && dayOn(e) === e.release && e !== joined).sort((x, y) => x.release - y.release || x.p.localeCompare(y.p));
    if (dated.length < 2) return null;
    const a = dayOf(dated[0].release), span = dayOf(dated[dated.length - 1].release) - a;
    // Dates a few days apart say no more than the tiles' own ("+1 day"): a line is for a real gap.
    if (span < 14) return null;
    return el("figure", { class: "timeline" }, el("figcaption", { text: t("x_timeline") }),
      el("ol", {}, ...dated.map((e) => {
        const dot = el("i", {});
        dot.style.setProperty("left", `${(((dayOf(e.release) - a) / span) * 100).toFixed(1)}%`);
        dot.style.setProperty("--tint", TINTS[e.p] || `hsl(${hueOf(e.p)} 60% 50%)`);
        return el("li", {}, el("span", { class: "tl-name", text: S._names[e.p] || e.p }), el("span", { class: "tl-track", "aria-hidden": "true" }, dot), el("span", { class: "tl-date", text: ymd(e.release) }));
      })));
  }

  // Where a score falls among the platform's: its 101 cut points counted in bands of 5, one bar a band, one line for
  // the game. The sentence under it is the chart's text.
  function distribution(q, v, platform, all) {
    const BANDS = 20, count = new Array(BANDS).fill(0);
    for (const x of q) count[Math.min(BANDS - 1, Math.floor(x / (100 / BANDS)))] += 1;
    const top = Math.max(...count, 1), W = 240, H = 56, w = W / BANDS;
    const p = Math.round((q.filter((x) => x < v).length / q.length) * 100);
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H + 4}`);
    svg.setAttribute("class", "dist-chart");
    svg.setAttribute("role", "img");
    const title = all ? t("x_dist_title_all") : t("x_dist_title", { platform });
    svg.setAttribute("aria-label", `${title}. ${t("x_dist_help", { p: num(p) })}`);
    count.forEach((n, i) => {
      const h = Math.max(n ? 2 : 0, (n / top) * H);
      const r = document.createElementNS(SVG, "rect");
      for (const [k, x] of [["x", (i * w + 0.5).toFixed(1)], ["y", (H - h).toFixed(1)], ["width", (w - 1).toFixed(1)], ["height", h.toFixed(1)], ["rx", "1.5"]]) r.setAttribute(k, x);
      r.setAttribute("class", i === Math.min(BANDS - 1, Math.floor(v / (100 / BANDS))) ? "band here" : "band");
      svg.append(r);
    });
    const at = Math.min(W - 1, Math.max(1, (v / 100) * W));
    const line = document.createElementNS(SVG, "line");
    for (const [k, x] of [["x1", at.toFixed(1)], ["x2", at.toFixed(1)], ["y1", "0"], ["y2", String(H + 4)], ["class", "mark"]]) line.setAttribute(k, x);
    svg.append(line);
    return el("figure", { class: "dist" }, el("figcaption", { text: title }), svg,
      el("p", { class: "dim", text: t("x_dist_help", { p: num(p) }) }));
  }

  // A row that scrolls sideways says so: a fade on the edge that has more beyond it (site.css, under 600px).
  function scrollFades(...rows) {
    for (const row of rows.flatMap((r) => (r.matches && r.matches("dd, nav") ? [r] : [...r.querySelectorAll("dd")]))) {
      const update = () => {
        row.classList.toggle("fade-l", row.scrollLeft > 2);
        row.classList.toggle("fade-r", Math.abs(row.scrollLeft) + row.clientWidth < row.scrollWidth - 2);
        // A row that scrolls is reached by the keyboard too (arrows scroll it once focused); one that fits is left out of the tab order.
        if (row.scrollWidth > row.clientWidth + 1) row.tabIndex = 0; else row.removeAttribute("tabindex");
      };
      row.addEventListener("scroll", update, { passive: true });
      if (window.ResizeObserver) new ResizeObserver(update).observe(row);
      update();
    }
  }

  // The bar that slides in once the head has left the window: the game, its score, the sheet's sections (the one in
  // view marked). Buttons, not links: the address belongs to the router.
  let barOff = null;
  let keepScroll = null;       // the scroll to come back to after the sheet is drawn again (its views' buttons)
  function sectionBar(head, name, score) {
    if (barOff) barOff();
    const targets = [...sheet.querySelectorAll(".cols section")].filter((x) => x.querySelector(":scope > h3"));
    if (!targets.length) return null;
    const ctl = new AbortController(), on = { signal: ctl.signal, passive: true };
    const buttons = targets.map((sec) => {
      const b = el("button", { type: "button", class: "tab", text: sec.querySelector(":scope > h3").textContent });
      b.addEventListener("click", () => sec.scrollIntoView({ behavior: MOTION.matches ? "smooth" : "auto", block: "start" }));
      return b;
    });
    // On a phone the same sections stand as a row under the head from the start (the fixed bar only comes once the head is gone).
    const jump = el("nav", { class: "jump", "aria-label": t("x_sections") }, ...targets.map((sec) => {
      const b = el("button", { type: "button", class: "tab", text: sec.querySelector(":scope > h3").textContent });
      b.addEventListener("click", () => sec.scrollIntoView({ behavior: MOTION.matches ? "smooth" : "auto", block: "start" }));
      return b;
    }));
    head.after(jump);
    scrollFades(jump);
    const bar = el("div", { class: "sheet-bar", inert: "" },
      el("p", { class: "bar-title" }, el("span", { text: name }), score ? el("b", { text: String(score) }) : null),
      el("nav", { "aria-label": t("x_sections") }, ...buttons));
    let frame = 0;
    const update = () => {
      frame = 0;
      const shownBar = head.getBoundingClientRect().bottom < 0;
      bar.classList.toggle("on", shownBar);
      bar.toggleAttribute("inert", !shownBar);
      let here = -1;
      // A section that left the page (a screenshots strip none of whose pictures came) leaves the bar too.
      targets.forEach((sec, i) => { buttons[i].hidden = jump.children[i].hidden = !sec.isConnected; if (sec.isConnected && sec.getBoundingClientRect().top <= window.innerHeight * 0.3) here = i; });
      buttons.forEach((b, i) => { b.classList.toggle("here", i === here); if (i === here) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
      const cur = buttons[here];
      if (cur && shownBar) { const nav = bar.querySelector("nav"); nav.scrollLeft = cur.offsetLeft - nav.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2; }   // offsetLeft is the bar's (it is fixed), not the nav's
    };
    const ask = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener("scroll", ask, on);
    window.addEventListener("resize", ask, on);
    barOff = () => { ctl.abort(); jump.remove(); barOff = null; };
    ask();
    return bar;
  }

  // The Atlas score of a game on its platforms, worked out here from what the sheet already holds:
  //   critics  35 %  the mean of the critics' scores of its platforms
  //   store    30 %  the stores' shares of good reviews, pooled by how many reviews each has, pulled toward 70 as if
  //                  40 more reviews at 70 had been read (few reviews cannot swing it), its weight growing with their number
  //   players  15 %  IGDB's players' rating (20 ratings or more), the same way (30 ratings at 70, weight n / (n + 30))
  //   reach    20 %  the square root of the best renown, back on 100 (renown is skewed: most games are little known)
  // The weights are worked out again over the signals that exist; one of the three quality signals at least is needed.
  // The result is the weighted mean, and `parts` says what each signal gave and how much it counted.
  function atlasScore(es) {
    const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const parts = [];
    const critics = es.map((e) => (e.popular ? e.popular[2] : 0)).filter(Boolean);
    if (critics.length) parts.push({ key: "critics", value: mean(critics), weight: 0.35 });
    let n = 0, sum = 0;
    for (const e of es) for (const r of [e.reviews, e.rating]) if (r && r[0]) { n += r[0]; sum += r[0] * r[1]; }
    if (n) parts.push({ key: "store", value: (sum + 40 * 70) / (n + 40), weight: 0.3 * (n / (n + 100)), n });
    let m2 = 0, sum2 = 0;
    for (const e of es) if (e.igdb_rating && e.igdb_rating[1] >= 20) { m2 += e.igdb_rating[1]; sum2 += e.igdb_rating[1] * e.igdb_rating[0]; }
    if (m2) parts.push({ key: "players", value: (sum2 + 30 * 70) / (m2 + 30), weight: 0.15 * (m2 / (m2 + 30)), n: m2 });
    if (!parts.length) return null;
    const renown = Math.max(0, ...es.map((e) => (e.popular ? e.popular[0] : 0)));
    if (renown) parts.push({ key: "reach", value: 100 * Math.sqrt(renown / 100), weight: 0.2 });
    const total = parts.reduce((a, x) => a + x.weight, 0);
    for (const x of parts) x.share = x.weight / total;
    return { score: Math.round(parts.reduce((a, x) => a + x.value * x.share, 0)), parts };
  }

  // How the Atlas score came out: a table, a signal a row (its value as a bar and a number, its weight, what it rests on).
  function recipe(atlas) {
    const label = { critics: "x_critics", store: "x_sig_store", players: "x_players_rating", reach: "x_sig_reach" };
    // What each signal counts for, side by side: a bar of four parts (a width each, set by script: the CSP allows no style attribute),
    // the same colours as the dots of the table's rows.
    const bar = el("div", { class: "recipe-bar", role: "img", "aria-label": atlas.parts.map((x) => `${t(label[x.key])} ${Math.round(x.share * 100)} %`).join(", ") },
      ...atlas.parts.map((x) => { const seg = el("i", { class: `seg ${x.key}` }); seg.style.flexGrow = String(x.share); return seg; }));
    const top = atlas.parts.reduce((a, x) => (x.share > a.share ? x : a), atlas.parts[0]);
    return el("details", { class: "recipe" }, el("summary", { text: `${t("x_atlas_score")} · ${t("x_atlas_how")}` }),
      atlas.parts.length > 1 ? el("p", { class: "recipe-top", text: t("x_atlas_driver", { signal: t(label[top.key]), p: num(Math.round(top.share * 100)) }) }) : null,
      bar,
      el("table", {}, el("thead", {}, el("tr", {}, el("th", { scope: "col", text: t("x_signal") }), el("th", { scope: "col", text: t("x_value") }), el("th", { scope: "col", text: t("x_weight") }))),
        el("tbody", {}, ...atlas.parts.map((x) => el("tr", {}, el("th", { scope: "row" }, el("span", { class: `dot ${x.key}`, "aria-hidden": "true" }), t(label[x.key]), x.n ? el("small", { class: "dim", text: ` ${t("x_review_count", { n: num(x.n) })}` }) : null),
          el("td", {}, el("span", { class: "score" }, el("span", { class: "bar" }, el("i", { "data-w": String(Math.round(x.value)) })), String(Math.round(x.value)))),
          el("td", { text: `${Math.round(x.share * 100)} %` }))))),
      el("p", { class: "dim", text: t("x_atlas_note") }));
  }

  // Where a sheet was opened from (kept for the tab): the list's address, how far it was scrolled, how many rows it
  // showed and its games in order. The sheet steps to the one before and after (arrows too), and the list comes
  // back as it was.
  const TRAIL = "atlas-trail";
  const trail = () => { try { return JSON.parse(sessionStorage.getItem(TRAIL) || "null"); } catch (e) { return null; } };
  let pagerNow = null;
  function pager(es) {
    pagerNow = null;
    const tr = trail();
    if (!tr || !Array.isArray(tr.rows)) return null;
    const mine = new Set([location.hash.split("?")[0], ...es.map((e) => `#${e.p}/game/${encodeURIComponent(e.id)}`)]);
    const at = tr.rows.findIndex(([h]) => mine.has(h));
    if (at < 0) return null;
    const step = (r, key, label, sign) => (r
      ? el("a", { class: `step ${key}`, href: r[0], rel: key, title: `${label}: ${r[1]}`, "aria-label": `${label}: ${r[1]}`, text: sign })
      : el("span", { class: `step ${key} off`, "aria-hidden": "true", text: sign }));
    const prev = tr.rows[at - 1], next = tr.rows[at + 1];
    pagerNow = { prev: prev && prev[0], next: next && next[0] };
    return el("span", { class: "pager fab", role: "group", "aria-label": t("x_prev") + " / " + t("x_next") }, step(prev, "prev", t("x_prev"), "‹"), el("span", { class: "dim", text: `${num(at + 1)} / ${num(tr.rows.length)}` }), step(next, "next", t("x_next"), "›"));
  }


  // The bar at the foot of a phone: where a thumb reaches (home, browse, search, favorites). Search takes the focus.
  document.querySelector('#x-bottom [data-go="search"]').addEventListener("click", () => { window.scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" }); search.focus(); });
  // A round arrow at the foot of the window (a phone's only: site.css) that takes the page back to its top, shown once
  // more than a screen has been scrolled.
  const toTopBtn = el("button", { type: "button", class: "totop", title: t("x_to_top"), "aria-label": t("x_to_top"), hidden: "", text: "↑" });
  toTopBtn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" }));
  document.body.append(toTopBtn);
  let toTopOn = false;
  const syncToTop = () => { const on = window.scrollY > window.innerHeight; if (on !== toTopOn) { toTopOn = on; toTopBtn.hidden = !on; } };
  window.addEventListener("scroll", syncToTop, { passive: true });
  syncToTop();
  // "Skip to results": the address is the router's, so the link moves the focus itself.
  document.querySelector(".skip").addEventListener("click", (e) => { e.preventDefault(); status.focus(); status.scrollIntoView({ block: "start" }); });
  // A line at the foot of the window that says what was done and, where it can be, takes it back (5 s; one at a time).
  let toastTimer = 0;
  function toast(text, undo, label) {
    document.querySelector(".toast")?.remove();
    clearTimeout(toastTimer);
    const box = el("div", { class: "toast", role: "status" }, el("span", { text }));
    if (undo) {
      const b = el("button", { type: "button", text: label || t("x_undo") });
      b.addEventListener("click", () => { undo(); box.remove(); });
      box.append(b);
    }
    document.body.append(box);
    toastTimer = setTimeout(() => box.remove(), 5000);
  }
  // A grey block that shimmers where a page of figures will be (stats, play), until it is drawn.
  function placeholders(box) {
    box.replaceChildren(...Array.from({ length: 3 }, () => el("div", { class: "block-skeleton", "aria-hidden": "true" })));
    box.hidden = false;
  }

  // Favourites: games marked with a heart, kept in this browser only (a key "<platform>/<id>", or "u/<Wikidata item>"
  // for a game on several platforms, and its name).
  const FAVS = "atlas-favs";
  const favs = () => {
    try {
      const list = JSON.parse(localStorage.getItem(FAVS) || "[]");
      // A status and a note (`s`, `n`) were kept on a favourite until 2026-11; they are dropped as the list is read, so the next write clears them (remove this with the next release).
      return Array.isArray(list) ? list.filter((f) => f && typeof f.k === "string" && f.k.includes("/")).map(({ s, n, ...f }) => f) : [];
    } catch (e) { return []; }
  };
  // Lists of its own (a name each, 12 at most): a favourite carries the name of the one it is in (`l`), none for the first.
  const LISTS = "atlas-lists";
  const listNames = () => {
    try {
      const l = JSON.parse(localStorage.getItem(LISTS) || "[]");
      return Array.isArray(l) ? [...new Set(l.filter((x) => typeof x === "string" && x && x.length <= 24))].slice(0, 12) : [];
    } catch (e) { return []; }
  };
  const keepLists = (l) => { try { localStorage.setItem(LISTS, JSON.stringify(l.slice(0, 12))); } catch (e) { /* not kept */ } };
  const keepFavs = (list) => { try { localStorage.setItem(FAVS, JSON.stringify(list.slice(-60))); } catch (e) { /* no storage: nothing kept */ } };
  // The sheets opened last (this browser only): offered when the search box is focused and empty.
  const RECENT = "atlas-recent";
  const recents = () => {
    try {
      const list = JSON.parse(localStorage.getItem(RECENT) || "[]");
      return Array.isArray(list) ? list.filter((f) => f && typeof f.k === "string" && f.k.includes("/")) : [];
    } catch (e) { return []; }
  };
  const sheetKey = (m, es) => (es.length > 1 ? (m.qid ? `u/${m.qid}` : "") : `${es[0].p}/${es[0].id}`);
  // The picture a sheet's card can be drawn with later, with nothing fetched for it (tileOrigin): Steam's header of the game
  // ("s<app>"), else IGDB's cover ("i<id>"), kept beside a viewed or favourite game's name; "" when the sheet has neither.
  function picRefOf(es) {
    const steamApp = es.find((e) => e.p === "steam" && /^\d+$/.test(String(e.id)));
    if (steamApp) return `s${steamApp.id}`;
    const cover = es.find((e) => /^\w+$/.test(e.igdb_cover || ""));
    return cover ? `i${cover.igdb_cover}` : "";
  }
  const picOf = (f) => (typeof f.pic === "string" && /^[si]\w{1,40}$/.test(f.pic) ? f.pic : "");
  function noteRecent(m, es) {
    const k = sheetKey(m, es);
    if (!k) return;
    try { localStorage.setItem(RECENT, JSON.stringify(recents().filter((r) => r.k !== k).concat({ k, name: m.name || m.id || "", pic: picRefOf(es) }).slice(-12))); } catch (e) { /* not kept */ }
  }
  const favHref = (k) => { const at = k.indexOf("/"); return gameHref(k.slice(0, at), k.slice(at + 1)); };
  const favButton = $("x-fav");
  const countFavs = () => { const n = favs().length; favButton.replaceChildren(t("x_favorites"), n ? el("span", { class: "n", text: num(n) }) : ""); };
  function heart(m, es) {
    const k = sheetKey(m, es);
    if (!k) return null;
    const b = el("button", { type: "button", class: "fav fab" });
    const sync = () => { if (b.isConnected) draw(); else document.removeEventListener("atlas-favs", sync); };
    document.addEventListener("atlas-favs", sync);
    const draw = () => {
      const on = favs().some((f) => f.k === k), label = t(on ? "x_fav_remove" : "x_fav_add");
      b.classList.toggle("on", on);
      b.textContent = on ? "♥" : "♡";
      b.title = label;
      b.setAttribute("aria-label", label);
    };
    b.addEventListener("click", () => {
      const before = favs(), had = before.some((f) => f.k === k), name = m.name || m.id || "";
      keepFavs(had ? before.filter((f) => f.k !== k) : before.concat({ k, name, pic: picRefOf(es) }));
      draw();
      countFavs();
      if (!had && !calm()) { b.classList.remove("pulse"); void b.offsetWidth; b.classList.add("pulse"); }
      toast(t(had ? "x_fav_removed" : "x_fav_added", { name }), () => { keepFavs(before); draw(); countFavs(); document.dispatchEvent(new Event("atlas-favs")); });
    });
    draw();
    return b;
  }

  // The sheet's address, shared: the system's sheet where there is one (a phone), else copied; the button says so.
  function share(m) {
    const b = el("button", { type: "button", class: "share fab", "aria-label": t("x_share"), title: t("x_share") }, icon("i-ui-share-2"));
    let timer = 0, link = "";
    // A best known game of one platform has a page of its own that gives a preview in chats (g/…, SHARE_LIST in site_data.py).
    const only = m.platforms.length === 1 ? m.platforms[0] : null;
    if (only && /^[A-Za-z0-9_.-]+$/.test(String(only.id))) {
      get(`x/${only.p}/lists.json`).then((l) => {
        if ((l.popular || []).slice(0, SHARE_LIST).some((r) => r[0] === only.id)) link = new URL(`${ROOT}g/${only.p}/${only.id}/`, location.href).href;
      }, () => {});
    }
    b.addEventListener("click", async () => {
      const url = link || location.href;
      try {
        if (navigator.share) { await navigator.share({ title: m.name || "", url }); return; }
        await navigator.clipboard.writeText(url);
        b.title = t("x_link_copied");
        b.classList.add("done");
        clearTimeout(timer);
        timer = setTimeout(() => { b.classList.remove("done"); b.title = t("x_share"); }, 1800);
      } catch (e) { /* cancelled, or no clipboard: nothing to say */ }
    });
    return b;
  }

  // The games picked to compare (this browser only, three at most, what the compare view shows): the button of a sheet
  // adds or takes off its game and counts them; from two, its message opens the comparison. Favorites' boxes share it.
  const CMP = "atlas-compare", CMP_MAX = 3;
  const compared = () => {
    try {
      const l = JSON.parse(localStorage.getItem(CMP) || "[]");
      return Array.isArray(l) ? l.filter((f) => f && typeof f.k === "string" && f.k.includes("/")).slice(0, CMP_MAX) : [];
    } catch (e) { return []; }
  };
  const keepCompared = (l) => {
    try { localStorage.setItem(CMP, JSON.stringify(l.slice(0, CMP_MAX))); } catch (e) { /* no storage: nothing kept */ }
    document.dispatchEvent(new Event("atlas-compare"));
  };
  const compareHref = (l) => `#${route().platform}/compare?${new URLSearchParams(l.map((f) => ["g", f.k]))}`;
  function comparer(m, es) {
    const k = sheetKey(m, es);
    if (!k) return null;
    const count = el("span", { class: "n" });
    const b = el("button", { type: "button", class: "cmp fab" }, icon("i-ui-git-compare-arrows"), count);
    const draw = () => {
      const l = compared(), on = l.some((f) => f.k === k), label = t(on ? "x_cmp_remove" : "x_cmp_add");
      b.setAttribute("aria-pressed", String(on));
      count.textContent = l.length ? num(l.length) : "";
      b.title = label;
      b.setAttribute("aria-label", l.length ? `${label} (${num(l.length)})` : label);
    };
    const sync = () => { if (b.isConnected) draw(); else document.removeEventListener("atlas-compare", sync); };
    document.addEventListener("atlas-compare", sync);
    b.addEventListener("click", () => {
      const before = compared(), had = before.some((f) => f.k === k), name = m.name || m.id || "";
      if (!had && before.length >= CMP_MAX) {
        toast(t("x_cmp_full", { n: num(CMP_MAX) }), () => go(compareHref(before)), t("x_compare_n", { n: num(before.length) }));
        return;
      }
      const after = had ? before.filter((f) => f.k !== k) : before.concat({ k, name });
      keepCompared(after);
      if (!had && !calm()) { b.classList.remove("pulse"); void b.offsetWidth; b.classList.add("pulse"); }
      if (!had && after.length >= 2) toast(t("x_cmp_added", { name, n: num(after.length) }), () => go(compareHref(after)), t("x_compare_n", { n: num(after.length) }));
      else toast(t(had ? "x_cmp_removed" : "x_cmp_added", { name, n: num(after.length) }), () => keepCompared(before));
    });
    draw();
    return b;
  }

  function renderSheet(m, backHref, views) {
    if (barOff) barOff();
    document.body.classList.remove("x-sheet-find");
    sheet.replaceChildren();
    sheet.hidden = false;
    const es = m.platforms;
    // A sheet is the game's as a whole (several platforms: what they have in common, an Atlas score) or one
    // platform's, which takes its colour and holds what is its own (its store's reviews, its figures, its tech).
    const multi = es.length > 1;
    sheet.classList.toggle("platform", !multi);
// A sheet of several platforms takes a soft colour of its own, from the game's id (the same game, the same colour).
    sheet.classList.toggle("tinted", multi);
    if (multi) sheet.style.setProperty("--tint", `hsl(${hueOf(m.qid || m.id || m.name || "")} 55% 52%)`); else sheet.style.setProperty("--tint", TINTS[es[0].p] || `hsl(${hueOf(es[0].p)} 60% 50%)`);
    // The way back is a round button that stays in the corner of the window, not a link on the picture.
    const back = el("a", { class: "back fab", href: backHref, title: t("x_back"), "aria-label": t("x_back"), text: "←" });
    const shown = pictures(es);
    const wide = shown.backdrops.length || shown.poster;
    const cover = wide ? null : shown.hero ? pictureCover(m, shown.hero, "hero") : drawnCover(m);
    const best = es.filter((e) => e.popular).sort((x, y) => y.popular[0] - x.popular[0])[0];
    const criticList = es.map((e) => (e.popular ? e.popular[2] : 0)).filter(Boolean);
    const critics = criticList.length ? Math.round(criticList.reduce((a, b) => a + b, 0) / criticList.length) : 0;
    const atlas = multi ? atlasScore(es) : null;
    const title = el("h2", { tabindex: "-1" }, m.name || m.id || "");
    const logo = shown.logo ? el("img", { class: "logo", src: proxied(shown.logo, 560), alt: "", decoding: "async", referrerpolicy: "no-referrer" }) : null;
    const rings = el("div", { class: "rings" });
    if (atlas) {
      rings.append(ring(atlas.score, t("x_atlas_score"), t("x_atlas_help", { n: num(atlas.parts.length) })));
      rings.lastChild.classList.add("atlas");
    }
    if (best && !multi) rings.append(ring(best.popular[0], t("x_score"), t("x_score_help")));
    if (critics) rings.append(ring(critics, t("x_critics"), t("x_critics_help")));
    // The players' rating (IGDB, from 20 ratings) and each store's share of good reviews are rings too.
    const voters = es.filter((e) => e.igdb_rating && e.igdb_rating[1] >= 20).sort((x, y) => y.igdb_rating[1] - x.igdb_rating[1])[0];
    if (voters) rings.append(ring(voters.igdb_rating[0], t("x_players_rating"), t("x_players_help", { n: num(voters.igdb_rating[1]) })));
    for (const e of multi ? [] : es) {
      for (const r of [e.reviews, e.rating]) {
        if (r && r[0]) rings.append(ring(r[1], storeName(e.p), t("x_store_help", { p: r[1], n: num(r[0]), store: storeName(e.p) })));
      }
    }
    // The platforms are the tiles' where there are several: the line under the title is then the id alone (and its
    // missing name). The Wikidata item is among the links.
    const ids = el("p", { class: "ids" }, es.length === 1 ? el("span", { class: "badge", text: S._names[es[0].p] || es[0].p }) : null,
      m.name && m.id ? el("code", { text: m.id }) : null,
      !multi && es[0].gamepass ? el("span", { class: "chip", text: "Game Pass" }) : null,
      !multi && es[0].tech && es[0].tech.deck >= 2 ? el("span", { class: "chip", text: `Steam Deck · ${t(`x_deck_${es[0].tech.deck}`)}` }) : null,
      !m.name ? el("small", { text: t("x_no_name") }) : null);
    // One line under the title that says what the game is, from what the sheet already holds: genres, studio, year.
    const tr = m.traits || {}, born = es.filter((e) => e.release && dayOn(e) === e.release).map((e) => e.release).filter(realDay);
    const tag = [(tr.genres || []).slice(0, 2).map((g) => labelOf("genres", g)).join(", "), (tr.developers || [])[0],
      born.length ? String(Math.floor(Math.min(...born) / 10000)) : ""].filter(Boolean).join(" · ");
    const tagline = tag ? el("p", { class: "tagline", text: tag }) : null;
    const info = el("div", { class: "info" }, logo, title, tagline, ids.childElementCount ? ids : null,
      rings.childElementCount ? rings : null, null);
    // On a platform's own sheet: its store, and the way back to the game's sheet of all its platforms.
    const p1 = es[0], shop = !multi && storePage(p1)
      ? el("a", { class: "chip store-link", href: storePage(p1), rel: "noreferrer noopener", referrerpolicy: "no-referrer", target: "_blank", "aria-label": t("x_open_store", { store: storeName(p1.p) }) },
        el("span", { class: "long", text: t("x_open_store", { store: storeName(p1.p) }) }), el("span", { class: "short", text: storeName(p1.p) }), " ↗") : null;
    const top = shop ? el("div", { class: "topline" }, shop) : null;
    const head = el("header", { class: wide ? "masthead" : "" }, top, cover,
      wide ? el("div", { class: "banner" }, shown.poster ? pictureCover(m, shown.poster, "poster") : null, info) : info);
    if (logo) {
      logo.addEventListener("load", () => head.classList.add("has-logo"));
      logo.addEventListener("error", () => logo.remove());
    }
    if (wide) sheet.append(backdrop(shown.backdrops, shown.poster));
    mood(wide ? (shown.backdrops[0] || shown.poster) : null, sheet);
    sheet.style.setProperty("--par", "0");
    sheet.classList.toggle("with-backdrop", !!wide);
    noteRecent(m, es);
    // The way back, the steps through the list, the search, the comparison, the share and the heart: they float in the window's corners
    // and bottom, and on a phone make one bar at its foot (site.css); outside the head, whose entrance animation would
    // make it their frame. The search, a phone's only (its search box is folded away on a sheet), brings the box back.
    const find = el("button", { type: "button", class: "find fab", title: t("x_search"), "aria-label": t("x_search") }, icon("i-ui-search"));
    find.addEventListener("click", () => { document.body.classList.add("x-sheet-find"); toTop(() => search.focus()); });
    sheet.append(el("div", { class: "dock" }, ...[back, pager(es), find, comparer(m, es), share(m), heart(m, es)].filter(Boolean)), head);
    if (!multi) {
      sheet.append(el("span", { class: "sheet-wm", "aria-hidden": "true" }, icon(PC.has(es[0].p) ? "i-d-pc" : "i-d-console"), el("b", { text: SHORT[es[0].p] || es[0].p.toUpperCase() })));
    }

    if (views) {
      const href = (p) => `${gameHref("u", views.qid)}${p ? `?p=${encodeURIComponent(p)}` : ""}`;
      const one = (p, text) => {
        const a = el("a", { class: "chip view", href: href(p), text });
        if (p === views.on) a.setAttribute("aria-current", "true");
        if (p) a.style.setProperty("--tint", TINTS[p] || `hsl(${hueOf(p)} 60% 50%)`);
        // The same sheet, said another way: the place in the page is kept, and the address is replaced, so that the way
        // back leaves the sheet in one step (a link all the same: it opens in a new tab, and can be shared).
        a.addEventListener("click", (ev) => {
          if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return;
          ev.preventDefault();
          keepScroll = window.scrollY;
          history.replaceState(history.state, "", a.href);
          render();
        });
        return a;
      };
      sheet.append(el("nav", { class: "viewswitch", "aria-label": t("x_view_of") }, one("", t("x_all_platforms")), ...views.all.map((e) => one(e.p, shortName(e.p)))));
    }

    const stats = el("dl", { class: "stats" });
    const stat = (label, value) => { if (value !== null && value !== undefined && value !== "") stats.append(el("div", {}, el("dt", { text: label }), el("dd", {}, value))); };
    // A store's reviews: the share of good ones large, in the rings' colours, how many under it.
    // (The stores' shares of good reviews and the players' rating are rings in the head; their counts here.)
    if (multi) {
      // The game as a whole: the stores' reviews pooled, how many platforms, the renown on average.
      let n = 0, sum = 0;
      for (const e of es) for (const r of [e.reviews, e.rating]) if (r && r[0]) { n += r[0]; sum += r[0] * r[1]; }
      if (n) {
        // The share of good reviews large in the rings' colours, a thin bar under it, how many reviews beside the word.
        const pct = Math.round(sum / n);
        stats.append(el("div", { class: "rev pooled" }, el("dt", { text: t("x_pooled_label") }),
          el("dd", {}, el("span", { class: `pct ${toneOf(pct)}`, text: `${num(pct)} %` }), el("small", { text: t("x_pooled_value", { n: num(n) }) }),
            el("span", { class: "bar wide", "aria-hidden": "true" }, el("i", { "data-w": String(pct) })))));
      }
      if (best) stat(t("x_score"), String(best.popular[0]));
    } else {
      if (best && best.popular[1]) stat(t("x_trend"), trend(best.popular[1]));
      for (const e of es) {
        for (const r of [e.reviews, e.rating]) if (r && r[0]) stat(storeName(e.p), t("x_review_count", { n: num(r[0]) }));
      }
    }
    const out = es.filter((e) => e.release && dayOn(e) === e.release).map((e) => e.release);   // not a date from before the platform
    const soon = es.map((e) => e.upcoming).filter(Boolean);
    if (out.length) stat(t("x_release"), ymd(Math.min(...out)));
    else if (soon.length) stat(t("x_release"), t("x_coming", { date: ymd(Math.min(...soon)) }));
    if (stats.childElementCount) sheet.append(stats);
    if (atlas) sheet.append(recipe(atlas));
    // Where the game stands on its platform (its stats.json, a few kB, asked after the sheet is drawn).
    if (best) {
      const where = el("p", { class: "insights", hidden: "" });
      sheet.append(where);
      // A game on several platforms stands among the games of all of them (each once, its best renown, its critics' mean:
      // x/all/stats.json); a game on one, among its platform's.
      get(multi ? "x/all/stats.json" : `x/${best.p}/stats.json`).then((st) => {
        const plat = S._names[best.p] || best.p, items = [];
        const q = (st.renown && st.renown.q) || [];
        if (q.length) {
          const p = Math.round((q.filter((x) => x < best.popular[0]).length / q.length) * 100);
          if (p >= 50) items.push(el("span", { class: "chip insight" }, multi ? t("x_rank_all", { p: num(p) }) : t("x_rank", { p: num(p), platform: plat })));
        }
        const c = multi ? critics : best.popular[2], avg = st.critics && st.critics.mean;
        if (c && avg) {
          const d = Math.round(c - avg);
          if (d) items.push(el("span", { class: `chip insight ${d > 0 ? "above" : "below"}` },
            multi ? t(d > 0 ? "x_vs_above_all" : "x_vs_below_all", { d: num(Math.abs(d)), avg: fmt1.format(avg) })
              : t(d > 0 ? "x_vs_above" : "x_vs_below", { d: num(Math.abs(d)), platform: plat, avg: fmt1.format(avg) })));
        }
        where.replaceChildren(...items);
        where.hidden = !items.length;
        if (q.length) where.after(distribution(q, best.popular[0], plat, multi));
      }, () => where.remove());
    }
    for (const e of es) {
      if (e.steam && (e.steam.owners || e.steam.ccu)) {
        sheet.append(el("p", { class: "dim figures", text: t("x_steam_figures", { owners: num(e.steam.owners || 0), ccu: num(e.steam.ccu || 0) }) }));
        break;
      }
    }

    // Wide screens: the story (pictures, traits, text, alike games) beside what stays in view (the facts, platforms, team, links).
    const main = el("div", { class: "main" }), side = el("aside", { class: "side" });
    sheet.append(el("div", { class: "cols" }, main, side));
    const shots = gallery(shown.shots);
    if (shots) main.append(shots);
    // The trailer comes right after the screenshots (the same column on a wide screen, the story's end on a phone).
    const trailerIds = ((m.wd || {}).yt || []).filter((id) => /^[\w-]{11}$/.test(id));
    if (trailerIds.length) main.append(section(t("x_trailer"), trailerPlayer(trailerIds[0])));

    // A trait is a way into the platform's games with it: the studio's, the series', the genre's page is the browse view filtered.
    const home = (es[0] && es[0].p) || from || PLATFORMS[0];
    const traitHref = (kind, value) => (BROWSABLE.includes(kind) ? `#${home}/browse?${new URLSearchParams([[kind, value]])}` : undefined);
    if (m.traits) {
      const dl = el("dl", { class: "traits" });
      for (const [kind, names] of Object.entries(m.traits)) {
        dl.append(el("div", { class: MAKERS_KINDS.has(kind) ? "makers" : "" }, el("dt", {}, icon(`i-k-${kind}`), t(`x_${kind}`)), el("dd", {}, ...names.map((n) => {
          const c = chip(kind, n, traitHref(kind, n));
          if (c.href) { c.dataset.kind = kind; c.dataset.value = n; }
          return c;
        }))));
      }
      main.append(dl);
      scrollFades(dl);
      // How many games of the platform have it, once its menus are in (a few kB, the browse view's own).
      const homeName = S._names[home] || home;
      get(`x/${home}/facets.json`).then((f) => {
        for (const c of dl.querySelectorAll("a.chip[data-kind]")) {
          const found = ((f.facets || {})[c.dataset.kind] || []).find(([v]) => v === c.dataset.value);
          if (!found) continue;
          const sentence = t("x_trait_count", { n: num(found[1]), platform: homeName });
          const label = c.textContent;
          c.append(el("small", { class: "n", text: num(found[1]) }));
          c.title = sentence;
          c.setAttribute("aria-label", `${label}: ${sentence}`);
        }
      }, () => {});
    }
    const technical = techBlock(es, m.wd);       // the platforms' together: where it runs, languages, ages, options, the engine
    if (technical) side.append(technical);

    if (es.length > 1) {
      side.append(section(t("x_by_platform"),
        // The rings on the tiles are the game's renown on that platform (not a rating): said once, under the title.
        es.some((e) => e.popular) ? el("p", { class: "dim ring-note", text: `${t("x_score")} / 100` }) : null,
        el("ul", { class: "byplat" }, ...platformTiles(es)), timeline(es)));
    }

    // The first lines of the Wikipedia page, in the visitor's language else English, with its credit (CC BY-SA 4.0).
    const about = m.wd && m.wd.about;
    if (about) {
      const own = LANG.split("-")[0], l = about[own] ? own : about.en ? "en" : null;
      if (l) {
        const page = m.wd.wiki && m.wd.wiki[l];
        main.append(section(t("x_about"), el("div", { class: "about" },
          el("p", { text: about[l] }),
          page ? el("p", { class: "dim" }, el("a", { class: "out-link", href: `https://${l}.wikipedia.org/wiki/${page}`, rel: "noreferrer noopener", referrerpolicy: "no-referrer", text: `${t("x_wikipedia_text")} ↗` })) : el("p", { class: "dim", text: t("x_wikipedia_text") }))));
      }
    }

    // Where the game is read on Wikipedia: its pages' views by language, as shares (tools/trends.py's reach.json), the
    // visitor's own language marked. Bars for the eye; the names and the figures are the text.
    const reach = (es.find((e) => e.reach) || {}).reach;
    const reachBox = reach && reach.length > 1 ? el("figure", { class: "reach" }, el("figcaption", { class: "dim", text: t("x_reach_help") }),
      el("ul", {}, ...reach.map(([lang, share, rank, many, ratio]) => {
        const bar = el("i", { "aria-hidden": "true" });
        bar.style.setProperty("width", `${Math.max(2, share)}%`);
        // Among the platform's best known games read in that language: its rank, and whether it is read there more or
        // less than games are (its share against the language's share of all the views).
        const notes = [];
        if (rank) notes.push(el("span", { class: "reach-rank", title: t("x_reach_rank_tip", { n: num(many) }), tabindex: "0",
          text: t("x_reach_rank", { r: num(rank), n: num(many) }) }));
        if (ratio && (ratio >= 1.3 || ratio <= 0.7)) {
          const up = ratio >= 1;
          notes.push(el("span", { class: `reach-ratio ${up ? "reach-hi" : "reach-lo"}`, tabindex: "0", title: t("x_reach_ratio", { x: fmt1.format(ratio) }),
            "aria-label": t("x_reach_ratio", { x: fmt1.format(ratio) }), text: `${up ? "▲" : "▼"} ×${fmt1.format(ratio)}` }));
        }
        return el("li", { class: ownLanguage(lang) ? "mine" : "" }, el("span", { class: "reach-lang", text: languageName(lang) }),
          el("span", { class: "reach-track" }, bar), el("span", { class: "reach-n", text: `${num(share)} %` }),
          notes.length ? el("span", { class: "reach-notes" }, ...notes) : null);
      }))) : null;

    // How much Wikipedia read the game, a week at a time (the best known games': tools/trends.py).
    const curve = (es.find((e) => e.views) || {}).views;
    if (curve && curve.length >= 4) {
      const W = 240, H = 48, top = Math.max(...curve, 1), step = W / (curve.length - 1);
      const svg = document.createElementNS(SVG, "svg");
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.setAttribute("class", "curve");
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", t("x_views_curve", { n: curve.length, first: num(curve[0]), last: num(curve[curve.length - 1]) }));
      const points = curve.map((v, i) => `${(i * step).toFixed(1)},${(H - 3 - (v / top) * (H - 8)).toFixed(1)}`);
      const area = document.createElementNS(SVG, "polygon");
      for (const [k, v] of [["points", `0,${H} ${points.join(" ")} ${W},${H}`], ["fill", "currentColor"], ["opacity", "0.15"]]) area.setAttribute(k, v);
      const line = document.createElementNS(SVG, "polyline");
      for (const [k, v] of [["points", points.join(" ")], ["fill", "none"], ["stroke", "currentColor"], ["stroke-width", "2"], ["stroke-linejoin", "round"], ["pathLength", "1"]]) line.setAttribute(k, v);
      svg.append(area, line);
      // The peak and the latest week are marked; a pointer over the curve reads the week under it.
      const mark = (i, cls) => {
        const dot = document.createElementNS(SVG, "circle");
        for (const [k, v] of [["cx", (i * step).toFixed(1)], ["cy", (H - 3 - (curve[i] / top) * (H - 8)).toFixed(1)], ["r", "3"], ["class", cls]]) dot.setAttribute(k, v);
        svg.append(dot);
      };
      mark(curve.indexOf(top), "peak");
      if (curve.indexOf(top) !== curve.length - 1) mark(curve.length - 1, "now");
      const tipText = el("span", { class: "views-tip", "aria-hidden": "true", hidden: "" });
      const wrap = el("div", { class: "views" }, svg, tipText);
      svg.addEventListener("pointermove", (ev) => {
        const box = svg.getBoundingClientRect(), i = Math.max(0, Math.min(curve.length - 1, Math.round(((ev.clientX - box.left) / box.width) * (curve.length - 1))));
        const ago = curve.length - 1 - i;
        tipText.textContent = ago ? t("x_views_ago", { w: String(ago), n: num(curve[i]) }) : num(curve[i]);
        tipText.style.setProperty("left", `${((i * step) / W) * 100}%`);
        tipText.hidden = false;
      });
      svg.addEventListener("pointerleave", () => { tipText.hidden = true; });
      main.append(section(t("x_views_title"), el("div", { class: "views-box" }, wrap,
        el("p", { class: "dim", text: `${t("x_views_peak", { n: num(top) })} · ${t("x_views_curve", { n: curve.length, first: num(curve[0]), last: num(curve[curve.length - 1]) })}` }))));
    }
    if (reachBox) main.append(section(t("x_reach_title"), reachBox));

    const won = m.wd && m.wd.awards;
    if (won && won.length) {
      // Four are shown, the others fold behind "See all n".
      const list = el("ul", { class: "awards" }, ...won.map(([name, year], i) => el("li", i >= 4 ? { class: "extra", hidden: "" } : {}, el("span", { class: "chip", text: year ? `${name} (${year})` : name }))));
      const sect = section(t("x_awards"), list);
      if (won.length > 5) {
        const more = el("button", { type: "button", class: "see", "aria-expanded": "false", text: t("x_see_all", { n: num(won.length) }) });
        more.addEventListener("click", () => {
          const open = more.getAttribute("aria-expanded") !== "true";
          for (const li of list.querySelectorAll("li.extra")) li.hidden = !open;
          more.setAttribute("aria-expanded", String(open));
          more.textContent = open ? t("x_see_less") : t("x_see_all", { n: num(won.length) });
        });
        sect.append(more);
      } else for (const li of list.querySelectorAll("li.extra")) li.hidden = false;
      main.append(sect);
    }

    const team = m.wd && m.wd.team;
    if (team) {
      const dl = el("dl", { class: "traits" });
      for (const [role, key] of [["director", "x_director"], ["composer", "x_composer"], ["writer", "x_writer"]]) {
        if (team[role] && team[role].length) dl.append(el("div", {}, el("dt", { text: t(key) }), el("dd", {}, ...team[role].map((n) => el("span", { class: "chip", text: n })))));
      }
      scrollFades(dl);
      if (dl.childElementCount) side.append(section(t("x_team"), dl));
    }

    // Its background, from Wikidata: where and when it is set, what it is based on, the copies sold.
    const wdb = m.wd || {};
    if ((wdb.setting && wdb.setting.length) || (wdb.based_on && wdb.based_on.length) || wdb.sold) {
      const dl = el("dl", { class: "traits" });
      const line = (label, ...content) => dl.append(el("div", {}, el("dt", { text: label }), el("dd", {}, ...content)));
      if (wdb.setting && wdb.setting.length) line(t("x_setting"), ...wdb.setting.map((x) => el("span", { class: "chip", text: x })));
      if (wdb.based_on && wdb.based_on.length) line(t("x_based_on"), ...wdb.based_on.map((x) => el("span", { class: "chip", text: x })));
      if (wdb.sold) line(t("x_sold"), el("span", { class: "chip", text: new Intl.NumberFormat(LANG, { notation: "compact", maximumFractionDigits: 1 }).format(wdb.sold) }));
      scrollFades(dl);
      side.append(section(t("x_background"), dl));
    }

    // The games of its series, oldest first (the build's `family`): the one on this sheet marked.
    if (m.family && m.family[1].length > 1) {
      main.append(section(`${t("x_series")} · ${labelOf("series", m.family[0])}`, el("ul", { class: "cardgrid family carousel" }, ...m.family[1].map(([kind, ref, name, when, pic]) => {
        const here = es.some((e) => e.p === kind && e.id === ref);
        const c = card(gameHref(kind, ref), kind, ref, name, realDay(when) ? [el("span", { class: "dim", text: String(Math.floor(when / 10000)) })] : [], pic);
        if (here) { c.setAttribute("aria-current", "page"); c.classList.add("here"); }
        return el("li", {}, c);
      }))));
    }

    // Not the game itself (a platform's list can name the sheet of all its platforms, or one of them).
    // Nor another entry of it under the same name (an edition the links do not tie to it).
    // Nor the games of its series, which have their own row above.
    const kin = new Set(), kinNames = new Set();
    for (const [k, r, n] of (m.family && m.family[1]) || []) { kin.add(`${k}/${r}`); if (n) kinNames.add(fold(n)); }
    // Below ALIKE_MIN % it is a stretch, not a game like it: left out (no row at all if none is left).
    const ALIKE_MIN = 30;
    const alike = (m.similar || []).filter(([kind, ref, name, s]) => s >= ALIKE_MIN && !(kind === "u" && ref === m.qid) && !es.some((e) => e.p === kind && e.id === ref)
      && !(name && m.name && fold(name) === fold(m.name)) && !kin.has(`${kind}/${ref}`) && !(name && kinNames.has(fold(name))));
    if (alike.length) {
      // On a sheet of several platforms a game that is on one only says which; the figure is how alike, not how known.
      main.append(section(t("x_similar"), el("ul", { class: "cardgrid alike carousel" }, ...alike.map(([kind, ref, name, s, pic, shared]) =>
        el("li", {}, card(gameHref(kind, ref), kind, ref, name, [el("span", { class: "sim", text: t("x_alike_pct", { n: num(s) }) })], pic,
          { shared, badge: es.length > 1 && kind !== "u" ? S._names[kind] || kind : "" }))))));
    }
    for (const e of es) {
      if (e.edition_of) {
        const [o, name] = e.edition_of;
        main.append(section(t("x_edition_of"), el("ul", { class: "cardgrid" }, el("li", {}, card(gameHref(e.p, o), e.p, o, name, [])))));
      }
      if (e.editions) {
        main.append(section(t("x_editions"), el("ul", { class: "cardgrid" }, ...e.editions.map(([o, name]) =>
          el("li", {}, card(gameHref(e.p, o), e.p, o, name, []))))));
      }
    }
    const wd = m.wd || {};
    const outside = [];
    const open = (label, href) => outside.push(el("li", {}, el("a", { class: "out-link", href, rel: "noreferrer noopener", referrerpolicy: "no-referrer", text: `${label} ↗` })));
    if (wd.web) open(t("x_official_site"), wd.web);
    if (/^Q\d+$/.test(m.qid || "")) open("Wikidata", `https://www.wikidata.org/wiki/${m.qid}`);
    if (wd.wiki) {
      // The visitor's language first (the catalogs' es-419, fr-CA, pt-BR… are Spanish, French, Portuguese), English after.
      const own = LANG.split("-")[0], langs = [own, "en"].filter((l, i, all) => wd.wiki[l] && all.indexOf(l) === i);
      for (const l of langs) open(langs.length > 1 ? `Wikipedia (${l})` : "Wikipedia", `https://${l}.wikipedia.org/wiki/${wd.wiki[l]}`);
    }
    if (wd.pcgw) open("PCGamingWiki", `https://www.pcgamingwiki.com/wiki/${encodeURIComponent(wd.pcgw)}`);
    const trailers = (wd.yt || []).filter((id) => /^[\w-]{11}$/.test(id));
    trailers.forEach((id, i, all) => open(all.length > 1 ? `${t("x_trailer")} ${i + 1}` : t("x_trailer"), `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`));
    if (outside.length) side.append(section(t("x_links"), el("ul", { class: "links" }, ...outside)));
    if (m.links && Object.keys(m.links).length) {
      const items = [];
      for (const [p, ids] of Object.entries(m.links)) {
        if (p === "ps_product") continue;
        for (const other of ids) {
          const inData = PLATFORMS.includes(p) && !es.some((e) => e.p === p);
          // A machine's id is the game's Wikidata item, shown on the platform's own sheet: the link says where it goes,
          // not the id. The PlayStation's ids are those of its store (concepts, products), not of a machine.
          const label = /^ps(_product)?$/.test(p) ? "PlayStation Store" : STORE_NAMES[p] || p;
          if (inData) { items.push(el("li", {}, el("a", { class: "out-link", href: gameHref(p, other), text: `${label} →` }))); continue; }
          items.push(el("li", {}, el("span", { class: "badge", text: label }),
            el("code", { text: other }),
            STORES[p] ? el("a", { class: "out", href: STORES[p](other), rel: "noreferrer noopener", referrerpolicy: "no-referrer", text: "↗", "aria-label": `${STORE_NAMES[p]} ${other}` }) : null));
        }
      }
      if (items.length) side.append(section(t("x_other_platforms"), el("ul", { class: "links stores" }, ...items)));
    }
    const bar = sectionBar(head, m.name || m.id || "", best ? best.popular[0] : 0);
    if (bar) sheet.append(bar);
    bars(sheet);
    reveal(sheet);
    fitSide();
    setStatus("");
    head.querySelector("h2").focus({ preventScroll: true });
    // Drawn again by one of its views' buttons: where the page was (the row of buttons stays under the finger).
    if (keepScroll !== null) { window.scrollTo({ top: keepScroll }); keepScroll = null; }
    else window.scrollTo({ top: sheet.getBoundingClientRect().top + window.scrollY - 16 });
  }

  // The facts' column stays in view while the story scrolls, only when it fits the window: a taller one scrolls
  // with the page (a scroll inside a scroll hides its end).
  function fitSide() {
    const side = sheet.querySelector(".side");
    if (side) side.classList.toggle("stuck", side.scrollHeight <= window.innerHeight - 32);
  }
  window.addEventListener("resize", () => { if (!sheet.hidden) fitSide(); });

  const backTo = (platform) => (lastBrowse.startsWith(`#${platform}/browse`) ? lastBrowse : `#${platform}/popular`);

  // The platform's figures: stats.json, condensed at the build (tools/site_data.py `stats()`), and x/stats.json,
  // every platform's headline figures side by side. One hue for every series (Boréale's ice): one measure a chart.
  const statsBox = $("x-stats"), playBox = $("x-play"), tipBox = $("x-tip");
  const fmt1 = new Intl.NumberFormat(LANG, { maximumFractionDigits: 1 });

  function figure(label, value, digits, i) {
    if (value === null || value === undefined) return null;
    const b = el("b", { "data-count": String(value), "data-digits": String(digits || 0), text: digits ? fmt1.format(value) : num(value) });
    const d = el("div", { class: "fig" }, b, el("span", { text: label }));
    d.style.setProperty("--i", String(i || 0));
    return d;
  }

  // Columns: [label, value, tip], the tallest full height. The marks are a picture (aria-hidden); the same figures
  // are a table under it for screen readers and for reading the numbers.
  function columns(items, every, head) {
    const top = Math.max(1, ...items.map((x) => x[1]));
    const chart = el("div", { class: "colchart", "aria-hidden": "true" }, ...items.map(([label, value, tip], i) =>
      el("div", { class: "col", "data-tip": tip }, el("span", { class: "colbar" }, el("i", { "data-h": String((value / top) * 100) })),
        el("small", { text: i % every === 0 || i === items.length - 1 ? label : "" }))));
    const table = el("details", { class: "as-table" }, el("summary", { text: t("x_st_table") }),
      el("table", {}, el("thead", {}, el("tr", {}, el("th", { scope: "col", text: head }), el("th", { scope: "col", class: "num", text: t("x_st_games") }))),
        el("tbody", {}, ...items.map(([label, value]) => el("tr", {}, el("th", { scope: "row", text: label }), el("td", { class: "num", text: num(value) }))))));
    return [chart, table];
  }

  // Horizontal bars: [label, value, aside, href, icon], each a row of text a screen reader reads as it is.
  // (`scale`, the value of a full bar, when several lists share one.)
  function hbars(items, scale) {
    const top = scale || Math.max(1, ...items.map((x) => x[1]));
    return el("ol", { class: "hbars" }, ...items.map(([label, value, aside, href, ico]) => {
      const inner = [el("span", { class: "hb-name" }, ico || null, el("span", { text: label })),
        el("span", { class: "hb-bar" }, el("i", { "data-w": String((value / top) * 100) })),
        el("span", { class: "hb-n", text: num(value) }), aside ? el("span", { class: "hb-aside", text: aside }) : el("span", { class: "hb-aside" })];
      return el("li", {}, href ? el("a", { href }, ...inner) : el("div", {}, ...inner));
    }));
  }

  async function statsView(platform) {
    leaveBrowse();
    sheet.hidden = true;
    results.hidden = true;
    pressed("x-views", "view", "stats");
    setStatus(t("x_loading"));
    placeholders(statsBox);
    const [st, every] = await Promise.all([get(`x/${platform}/stats.json`), get("x/stats.json").catch(() => null)]);
    const avg = (v) => (v === null || v === undefined ? "" : t("x_st_avg", { n: fmt1.format(v) }));
    const browseBy = (kind, value) => `#${platform}/browse?${new URLSearchParams([[kind, value]])}`;
    const parts = [];
    const share = st.games ? Math.round((st.critics.n / st.games) * 100) : 0;
    const figs = el("div", { class: "figs" },
      figure(t("x_st_games"), st.games, 0, 0), figure(t("x_st_mean"), st.critics.mean, 1, 1),
      figure(`${t("x_st_rated")} (%)`, share, 0, 2), figure(t("x_score"), st.renown.mean, 1, 3));
    parts.push(el("p", { class: "dim", text: t("x_st_note", { n: num(st.games), date: st.generated || "" }) }), figs);
    if (st.critics.n) {
      const bins = st.critics.hist.map((n, i) => [`${i * 10}`, n, t("x_st_tip_bin", { from: i * 10, to: i === 9 ? 100 : i * 10 + 9, n: num(n) })]);
      parts.push(section(t("x_st_critics_dist"), ...columns(bins, 1, t("x_critics"))));
    }
    if (st.years.length > 2) {
      const ys = st.years.map(([y, n, c]) => [String(y), n, `${t("x_st_tip_year", { year: y, n: num(n) })}${c ? ` · ${avg(c)}` : ""}`]);
      parts.push(section(t("x_st_years"), ...columns(ys, 5, t("x_year"))));
    }
    // The timeline: a track to scroll sideways, a column a year with its best known games.
    if (st.by_year && st.years.length > 2) {
      const cols = st.years.slice().reverse().map(([y, n]) => el("li", { class: "yr" }, el("h4", {}, el("span", { text: String(y) }), el("small", { text: t("x_count", { n: num(n) }) })),
        el("ul", {}, ...(st.by_year[String(y)] || []).map(([id, name, r, pic]) => el("li", {}, card(`#${platform}/game/${encodeURIComponent(id)}`, platform, id, name, [score(r)], pic))))));
      parts.push(section(t("x_st_timeline"), el("ol", { class: "timeline-years", tabindex: "0", "aria-label": t("x_st_timeline") }, ...cols)));
    }
    // The genres as a map of bubbles: the area of each follows the number of games; a press opens the genre.
    if (st.genres.length > 3) {
      const top = Math.max(...st.genres.map((g) => g[1])), bubbles = st.genres.map(([g, n]) => {
        const d = Math.round(72 + 96 * Math.sqrt(n / top));
        const a = el("a", { class: "bubble", href: browseBy("genres", g), title: `${labelOf("genres", g)} · ${num(n)}` }, iconOf("genres", g), el("span", { class: "bn", text: labelOf("genres", g) }), el("small", { text: num(n) }));
        a.style.setProperty("--d", `${d}px`);
        a.style.setProperty("--h", String(hueOf(g)));
        return a;
      });
      parts.push(section(t("x_st_map"), el("div", { class: "bubbles" }, ...bubbles)));
    }
    const grid = el("div", { class: "fig-grid" });
    if (st.genres.length) grid.append(section(t("x_st_genres"), hbars(st.genres.map(([g, n, c]) => [labelOf("genres", g), n, avg(c), browseBy("genres", g), iconOf("genres", g)]))));
    if (st.modes && st.modes.length) grid.append(section(t("x_modes"), hbars(st.modes.map(([m, n]) => [labelOf("modes", m), n, "", browseBy("modes", m), iconOf("modes", m)]))));
    if (st.developers.length) grid.append(section(t("x_st_developers"), hbars(st.developers.map(([d, n, c]) => [d, n, avg(c), browseBy("developers", d)]))));
    if (st.publishers.length) grid.append(section(t("x_st_publishers"), hbars(st.publishers.map(([d, n, c]) => [d, n, avg(c), browseBy("publishers", d)]))));
    if (grid.childElementCount) parts.push(grid);
    const games = (list) => el("ul", { class: "cardgrid carousel" }, ...list.map(([id, name, c, r, pic]) =>
      el("li", {}, card(`#${platform}/game/${encodeURIComponent(id)}`, platform, id, name, [el("span", { class: `pct ${toneOf(c)}`, text: String(c) }), score(r)], pic))));
    if (st.best.length) parts.push(section(t("x_st_best"), games(st.best)));
    if (st.gems.length) parts.push(section(t("x_st_gems"), el("p", { class: "dim", text: t("x_st_gems_note") }), games(st.gems)));
    if (every && every.platforms.length > 1) {
      // The fifteen with the most games in view, the others behind one fold (the same scale for all).
      const rowsOf = every.platforms.map(([p, n, , c]) => [S._names[p] || p, n, avg(c), `#${p}/stats`]);
      const top = Math.max(1, ...rowsOf.map((r) => r[1]));
      const rest = rowsOf.slice(15);
      parts.push(section(t("x_st_platforms"), hbars(rowsOf.slice(0, 15), top),
        rest.length ? el("details", { class: "as-table" }, el("summary", { text: `+${num(rest.length)}` }), hbars(rest, top)) : null));
    }
    statsBox.replaceChildren(...parts);
    statsBox.hidden = false;
    bars(statsBox);
    countUp(statsBox);
    reveal(statsBox);
    setStatus("");
  }

  // One tooltip for every chart's marks (data-tip), placed by the pointer; a mark's figures are in its table too.
  document.addEventListener("pointerover", (e) => {
    const m = e.target.closest && e.target.closest("[data-tip]");
    if (!m) { tipBox.hidden = true; return; }
    tipBox.textContent = m.dataset.tip;
    tipBox.hidden = false;
  });
  document.addEventListener("pointermove", (e) => {
    if (tipBox.hidden) return;
    const w = tipBox.offsetWidth, x = Math.min(window.innerWidth - w - 8, Math.max(8, e.clientX - w / 2));
    tipBox.style.left = `${x}px`;
    tipBox.style.top = `${Math.max(8, e.clientY - tipBox.offsetHeight - 14)}px`;
  });

  // The sheet of a game on several platforms, by its Wikidata item.
  async function unified(qid, query) {
    leaveBrowse();
    results.hidden = true;
    pressed("x-views", "view", "");
    setStatus(t("x_loading"));
    const meta = await get("x/u/meta.json");
    const part = await get(`x/u/${shard(qid, meta.shards)}.json`);
    const u = part[qid];
    if (!u) {
      sheet.replaceChildren(el("a", { class: "back", href: backTo(from || PLATFORMS[0]) }, `← ${t("x_back")}`), el("p", { text: t("x_not_found") }));
      sheet.hidden = false;
      setStatus("");
      return;
    }
    if (!from) {
      // Arrived by the address alone: the first of its platforms that has a button is the one shown.
      from = (u.platforms.find((e) => document.querySelector(`#x-platforms button[data-platform="${e.p}"]`)) || u.platforms[0]).p;
      pressed("x-platforms", "platform", from);
      syncPlatform(from);
    }
    // The game as a whole, or what one of its platforms says of it (`?p=<platform>`): the same sheet, the same
    // address but for that, and a row of buttons on it to pass from one to the other.
    const only = query && u.platforms.length > 1 ? u.platforms.find((e) => e.p === query.get("p")) : null;
    renderSheet(only ? { ...u, platforms: [only] } : u, backTo(from), u.platforms.length > 1 ? { qid, all: u.platforms, on: only ? only.p : "" } : null);
  }

  // The sheet of a game on one platform; a game on several goes to the sheet of all of them (the address is replaced):
  // a game has one sheet, and what is its platforms' own is on it.
  async function game(platform, id, query) {
    leaveBrowse();
    results.hidden = true;
    pressed("x-views", "view", "");
    setStatus(t("x_loading"));
    const lists = await get(`x/${platform}/lists.json`);
    const part = await get(`x/${platform}/g/${shard(id, lists.shards)}.json`);
    const g = part[id];
    if (g && g.unified) {
      history.replaceState(null, "", gameHref("u", g.qid));
      from = platform;
      return unified(g.qid);
    }
    if (!g) {
      sheet.replaceChildren(el("a", { class: "back", href: backTo(platform) }, `← ${t("x_back")}`), el("p", { text: t("x_not_found") }));
      sheet.hidden = false;
      setStatus("");
      return;
    }
    renderSheet(platformSheet(platform, id, g), backTo(platform));
  }

  // The sheet of one platform's game, as renderSheet and the comparison take it.
  function platformSheet(platform, id, g) {
    const entry = { p: platform, id };
    for (const k of ["release", "upcoming", "popular", "reviews", "rating", "igdb_rating", "igdb_cover", "igdb_art", "views", "reach", "steam", "gamepass", "tech", "editions", "edition_of", "slug"]) if (g[k]) entry[k] = g[k];
    return { name: g.name, id, qid: g.qid, unified: g.unified ? g.qid : "", wd: g.wd, platforms: [entry], traits: g.traits,
      similar: (g.similar || []).map(([o, name, s, pic, shared]) => [platform, o, name, s, pic, shared]),
      family: g.family ? [g.family[0], g.family[1].map((r) => [platform, ...r])] : null, links: g.links };
  }

  // The favourites as a list, each with a box: two or three ticked are compared.

  // Play: a duel between two games of the best known (the ranking it builds is kept in this browser only) and a quiz of
  // the day (one game a day, found from its clues; the same for everyone, drawn from the date).
  const DUEL = "atlas-duel", QUIZ = "atlas-quiz";
  const readJSON = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key) || ""); return v && typeof v === "object" ? v : fallback; } catch (e) { return fallback; } };
  const keepJSON = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* not kept */ } };
  const today = () => new Date().toISOString().slice(0, 10);
  const squash = (s) => fold(s || "").replace(/[^\p{L}\p{N}]+/gu, "");

  async function playView(platform) {
    leaveBrowse();
    sheet.hidden = true;
    results.hidden = true;
    pressed("x-views", "view", "play");
    setStatus(t("x_loading"));
    placeholders(playBox);
    const lists = await get(`x/${platform}/lists.json`);
    const pool = lists.popular.filter((r) => r[1]);
    playBox.replaceChildren(section(t("x_duel"), duelBox(platform, pool)), section(t("x_quiz"), await quizBox(platform, lists, pool)));
    reveal(playBox);
    setStatus("");
  }

  function duelBox(platform, pool) {
    const box = el("div", { class: "duel" });
    const key = (r) => `${platform}/${r[0]}`;
    let last = "";
    const board = el("div", { class: "duel-rank" });
    const drawBoard = () => {
      const all = readJSON(DUEL, {});
      const top = Object.entries(all).filter(([k, v]) => k.startsWith(`${platform}/`) && v.n).sort((a, b) => (b[1].w + 1) / (b[1].n + 2) - (a[1].w + 1) / (a[1].n + 2) || b[1].n - a[1].n).slice(0, 10);
      const reset = el("button", { type: "button", class: "compare", text: t("x_duel_reset") });
      reset.addEventListener("click", () => { const keep = readJSON(DUEL, {}); for (const k of Object.keys(keep)) if (k.startsWith(`${platform}/`)) delete keep[k]; keepJSON(DUEL, keep); drawBoard(); });
      board.replaceChildren(...(top.length ? [el("h4", { text: t("x_duel_rank") }),
        el("ol", {}, ...top.map(([k, v]) => el("li", {}, el("a", { href: favHref(k), text: v.name }), el("span", { class: "dim", text: `${v.w} / ${v.n}` })))), reset] : []));
    };
    const deal = () => {
      let a, b, id;
      do { a = pool[Math.floor(Math.random() * pool.length)]; b = pool[Math.floor(Math.random() * pool.length)]; id = [a[0], b[0]].sort().join("|"); } while ((a === b || id === last) && pool.length > 2);
      last = id;
      const vote = (win, lose) => {
        const all = readJSON(DUEL, {});
        for (const [r, won] of [[win, 1], [lose, 0]]) { const k = key(r), v = all[k] || { name: r[1], w: 0, n: 0 }; v.name = r[1]; v.w += won; v.n += 1; all[k] = v; }
        // Kept small: only the 200 most played.
        const keep = Object.entries(all).sort((x, y) => y[1].n - x[1].n).slice(0, 200);
        keepJSON(DUEL, Object.fromEntries(keep));
        drawBoard();
        deal();
      };
      const side = (r, other) => {
        const btn = el("button", { type: "button", class: "duel-side" }, tile(platform, r[0], r[1], false, r[5]), el("span", { class: "name", text: r[1] }));
        btn.addEventListener("click", () => vote(r, other));
        return btn;
      };
      const skip = el("button", { type: "button", class: "compare", text: t("x_duel_skip") });
      skip.addEventListener("click", deal);
      box.replaceChildren(el("p", { class: "dim", text: t("x_duel_hint") }), el("div", { class: "duel-pair" }, side(a, b), el("span", { class: "duel-vs", "aria-hidden": "true", text: "vs" }), side(b, a)), skip);
    };
    deal();
    drawBoard();
    return el("div", {}, box, board);
  }

  async function quizBox(platform, lists, pool) {
    const day = today();
    const box = el("div", { class: "quiz" });
    if (!pool.length) return box;
    const answer = pool[shard(`${day}/${platform}`, pool.length)];
    const part = await get(`x/${platform}/g/${shard(answer[0], lists.shards)}.json`);
    const g = part[answer[0]] || {};
    const tr = g.traits || {};
    const year = g.release ? String(g.release).slice(0, 4) : "";
    const clues = [
      (tr.genres || []).length ? `${t("x_clue_genres")}: ${tr.genres.slice(0, 4).map((v) => labelOf("genres", v)).join(", ")}` : null,
      year && year !== "0" ? `${t("x_clue_year")}: ${year}` : null,
      (tr.developers || [])[0] ? `${t("x_clue_dev")}: ${tr.developers[0]}` : null,
      (tr.publishers || [])[0] ? `${t("x_clue_pub")}: ${tr.publishers[0]}` : null,
      `${t("x_clue_letter")}: ${answer[1].trim()[0].toUpperCase()}`,
    ].filter(Boolean);
    const state = readJSON(QUIZ, {});
    state.plays = state.plays && typeof state.plays === "object" ? state.plays : {};
    let play = state.plays[platform];
    if (!play || play.d !== day) play = state.plays[platform] = { d: day, n: 0, w: false, done: false };
    const finish = (won) => {
      play.done = true; play.w = won;
      if (won) {
        const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
        state.streak = state.lastWin === day ? state.streak : state.lastWin === yesterday ? (state.streak || 0) + 1 : 1;
        state.lastWin = day;
        confetti();
      }
      keepJSON(QUIZ, state);
    };
    const draw = () => {
      const shown = Math.min(play.n + 1, clues.length);
      const parts = [el("p", { class: "dim", text: t("x_quiz_clue", { n: num(shown), max: num(clues.length) }) }),
        el("ul", { class: "clues" }, ...clues.slice(0, shown).map((c) => el("li", { text: c })))];
      if (play.done) {
        parts.push(el("p", { class: "quiz-result", role: "status" }, play.w ? t("x_quiz_won", { n: num(play.n + 1) }) : t("x_quiz_lost"), " ",
          el("a", { href: `#${platform}/game/${encodeURIComponent(answer[0])}`, text: answer[1] })));
        if (state.streak && state.lastWin) parts.push(el("p", { class: "dim", text: t("x_quiz_streak", { n: num(state.streak) }) }));
      } else {
        const list = el("datalist", { id: "x-quiz-names" }, ...pool.map((r) => el("option", { value: r[1] })));
        const input = el("input", { type: "text", list: "x-quiz-names", autocomplete: "off", placeholder: t("x_quiz_guess"), "aria-label": t("x_quiz_guess"), maxlength: "80" });
        const go1 = el("button", { type: "submit", class: "compare", text: t("x_quiz_go") });
        const form = el("form", { class: "quiz-form" }, input, go1);
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          if (!input.value.trim()) return;
          const ok = squash(input.value) === squash(answer[1]);
          play.n += ok ? 0 : 1;
          if (ok) finish(true);
          else if (play.n >= clues.length) finish(false);
          else { keepJSON(QUIZ, state); }
          draw();
          if (!ok && !play.done) { const m = box.querySelector(".quiz-miss"); if (m) m.textContent = t("x_quiz_wrong"); const i = box.querySelector("input"); if (i) i.focus(); }
        });
        parts.push(form, list, el("p", { class: "dim quiz-miss", role: "status" }));
      }
      box.replaceChildren(el("p", { class: "dim", text: t("x_quiz_hint") }), ...parts);
    };
    draw();
    return box;
  }


  // The five latest favourites as a picture to keep or send (a canvas drawn here, nothing leaves the page): a cover
  // where the store's picture can be read (wsrv.nl allows it), else a colour from the name.
  async function favImage(list, button) {
    const top = list.slice().reverse().slice(0, 5), W = 1080, H = 1350, c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#17142b"); bg.addColorStop(1, "#0b2a3a");
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = "#fff"; g.font = "700 64px system-ui, sans-serif"; g.textBaseline = "alphabetic";
    g.fillText(t("x_favorites"), 70, 140);
    const load = (src) => new Promise((ok) => {
      const i = new Image();
      i.crossOrigin = "anonymous"; i.referrerPolicy = "no-referrer";
      const done = setTimeout(() => ok(null), 5000);
      i.onload = () => { clearTimeout(done); ok(i); };
      i.onerror = () => { clearTimeout(done); ok(null); };
      i.src = src;
    });
    const covers = await Promise.all(top.map((f) => { const at = f.k.indexOf("/"), o = tileOrigin(f.k.slice(0, at), f.k.slice(at + 1), ""); return o ? load(proxied(o, 460, 215)) : null; }));
    top.forEach((f, i) => {
      const y = 200 + i * 220, name = f.name || f.k.slice(f.k.indexOf("/") + 1);
      g.fillStyle = "rgba(255,255,255,.08)"; g.fillRect(70, y, W - 140, 190);
      if (covers[i]) g.drawImage(covers[i], 70, y, 405, 190);
      else { g.fillStyle = `hsl(${hueOf(name)} 55% 38%)`; g.fillRect(70, y, 405, 190); g.fillStyle = "#fff"; g.font = "700 90px system-ui, sans-serif"; g.fillText(name.trim()[0] ? name.trim()[0].toUpperCase() : "?", 240, y + 125); }
      g.fillStyle = "#ffd166"; g.font = "700 56px system-ui, sans-serif"; g.fillText(String(i + 1), 505, y + 75);
      g.fillStyle = "#fff"; g.font = "600 42px system-ui, sans-serif";
      let line = name;
      while (line.length > 3 && g.measureText(line).width > 440) line = line.slice(0, -2);
      g.fillText(line === name ? line : `${line.trimEnd()}…`, 505, y + 135);
    });
    g.fillStyle = "rgba(255,255,255,.7)"; g.font = "500 32px system-ui, sans-serif";
    g.fillText(location.host || "Atlas", 70, H - 60);
    const blob = await new Promise((ok) => { try { c.toBlob(ok, "image/png"); } catch (e) { ok(null); } });
    if (!blob) { button.textContent = t("x_fav_image_fail"); setTimeout(() => { button.textContent = t("x_fav_image"); }, 2500); return; }
    const file = new File([blob], "atlas-favorites.png", { type: "image/png" });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: t("x_favorites") }); return; }
    } catch (e) { return; /* cancelled */ }
    const url = URL.createObjectURL(blob), a = el("a", { href: url, download: "atlas-favorites.png" });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // A shared list in the address (`?share=`): [key, name] pairs as JSON, in base64 the address allows (- and _ for + and /,
  // no padding). Read back, what is not a game of a platform the data has is left out (60 at most); a code that is no list
  // gives none.
  function encodeShare(list) {
    return btoa(unescape(encodeURIComponent(JSON.stringify(list.map((f) => [f.k, f.name || ""]))))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function decodeShare(code) {
    try {
      const json = decodeURIComponent(escape(atob(code.replace(/-/g, "+").replace(/_/g, "/"))));
      return JSON.parse(json).filter((g) => Array.isArray(g) && typeof g[0] === "string" && /^(u|[a-z0-9-]+)\/[^/\s]+$/.test(g[0]) && (g[0].startsWith("u/") || PLATFORMS.includes(g[0].split("/")[0])))
        .slice(0, 60).map(([k, name]) => ({ k, name: typeof name === "string" ? name.slice(0, 120) : "" }));
    } catch (e) { return []; /* not a list */ }
  }
  async function favoritesView(query) {
    leaveBrowse();
    sheet.hidden = true;
    results.hidden = false;
    pressed("x-views", "view", "favorites");
    // A list opened from a shared address: its games, to look at and to add to one's own favourites.
    const shared = query && query.get("share");
    if (shared) {
      const games = decodeShare(shared);
      const add = el("button", { type: "button", class: "compare", text: t("x_fav_shared_add") });
      add.addEventListener("click", () => {
        const have = new Set(favs().map((f) => f.k));
        keepFavs(favs().concat(games.filter((g) => !have.has(g.k))));
        countFavs();
        go(`#${route().platform}/favorites`);
      });
      results.replaceChildren(el("li", { class: "fav-bar" }, el("span", { class: "dim", text: t("x_fav_shared") }), el("span", { class: "fav-actions" }, games.length ? add : "")),
        ...games.map((f) => { const at = f.k.indexOf("/"); return el("li", { class: "fav-item" }, el("a", { href: favHref(f.k) }, tile(f.k.slice(0, at), f.k.slice(at + 1), f.name, true, picOf(f)), nameOf(f.k.slice(at + 1), f.name))); }));
      setStatus(games.length ? t("x_count", { n: num(games.length) }) : t("x_not_found"));
      return;
    }
    const cur = (query && query.get("list")) || "";
    const names = listNames(), here = names.includes(cur) ? cur : "";
    const every = favs();
    const list = every.filter((f) => (f.l || "") === here);
    const again = () => favoritesView(query);
    // The lists side by side: the first, then each of its own, and a button for one more.
    const tab = (name, label) => el("a", { class: "chip", href: `#${route().platform}/favorites${name ? `?${new URLSearchParams([["list", name]])}` : ""}`,
      "aria-current": name === here ? "page" : null }, label, el("span", { class: "n", text: num(every.filter((f) => (f.l || "") === name).length) }));
    const add = el("input", { type: "text", maxlength: "24", placeholder: t("x_list_name"), "aria-label": t("x_list_name"), hidden: "" });
    const addBtn = el("button", { type: "button", class: "compare", text: t("x_list_new") });
    addBtn.addEventListener("click", () => {
      if (add.hidden) { add.hidden = false; add.focus(); return; }
      const name = add.value.trim().slice(0, 24);
      if (!name || names.length >= 12) return;
      keepLists(names.concat(names.includes(name) ? [] : [name]));
      go(`#${route().platform}/favorites?${new URLSearchParams([["list", name]])}`);
    });
    add.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); addBtn.click(); } });
    const tabs = el("li", { class: "fav-tabs" }, tab("", t("x_favorites")), ...names.map((n) => tab(n, n)), add, addBtn);
    // From a sheet's "Compare with…": that game is on the list, ticked, whether it is a favourite or not.
    // A list saved by "Export" (JSON with a `schema`): read here, the games it names joined to the list. A newer
    // `schema` than this page knows is left alone, and what it does not know of a game is skipped.
    const importIn = el("input", { type: "file", accept: "application/json,.json", hidden: "" });
    const importBtn = el("button", { type: "button", class: "compare", text: t("x_fav_import") });
    importBtn.addEventListener("click", () => importIn.click());
    // Dropping a list keeps its games: they go back to the first list.
    const delList = () => {
      if (!here) return "";
      const b = el("button", { type: "button", class: "compare", text: t("x_list_delete") });
      b.addEventListener("click", () => {
        keepFavs(favs().map((f) => { if ((f.l || "") !== here) return f; const { l, ...rest } = f; return rest; }));
        keepLists(listNames().filter((n) => n !== here));
        go(`#${route().platform}/favorites`);
      });
      return b;
    };
    importIn.addEventListener("change", async () => {
      const file = importIn.files && importIn.files[0];
      if (!file) return;
      try {
        const doc = JSON.parse(await file.text());
        if (!doc || !Number.isInteger(doc.schema) || doc.schema > 1 || !Array.isArray(doc.games)) throw new Error("schema");
        const have = new Set(favs().map((f) => f.k));
        const add = doc.games.filter((g) => g && typeof g.key === "string" && /^(u|[a-z0-9-]+)\/[^/\s]+$/.test(g.key) && !have.has(g.key) && (g.key.startsWith("u/") || PLATFORMS.includes(g.key.split("/")[0])))
          .map((g) => ({ k: g.key, name: typeof g.name === "string" ? g.name.slice(0, 120) : "", l: typeof g.list === "string" ? g.list.trim().slice(0, 24) : "" }));
        const known = new Set(listNames());
        for (const g of add) if (g.l && !known.has(g.l) && known.size < 12) known.add(g.l);
        keepLists([...known]);
        keepFavs(favs().concat(add.map((g) => { const { l, ...rest } = g; return g.l && known.has(g.l) ? g : rest; })));
        countFavs();
        await favoritesView();
        setStatus(t("x_fav_imported", { n: num(add.length) }));
      } catch (e) { setStatus(t("x_fav_import_bad")); }
    });
    if (!list.length) {
      results.replaceChildren(tabs, el("li", { class: "fav-bar" }, el("span", { class: "dim", text: t("x_fav_empty") }), el("span", { class: "fav-actions" }, delList(), importBtn, importIn)));
      setStatus("");
      return;
    }
    const picked = new Set(), boxes = [], inCompare = new Set(compared().map((c) => c.k));
    const exportBtn = el("button", { type: "button", class: "compare", text: t("x_fav_export") });
    exportBtn.addEventListener("click", () => {
      // A document read elsewhere carries its `schema` (an integer, as the data's formats do).
      const base = location.origin + location.pathname;
      const doc = { schema: 1, games: every.map((f) => ({ name: f.name || "", key: f.k, ...(f.l ? { list: f.l } : {}), url: base + favHref(f.k) })) };
      const url = URL.createObjectURL(new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" }));
      const a = el("a", { href: url, download: "atlas-favorites.json" });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    const shareBtn = el("button", { type: "button", class: "compare", text: t("x_fav_share") });
    shareBtn.addEventListener("click", async () => {
      // The list in the address (names and keys, 60 at most), read by whoever opens it: nothing is sent anywhere.
      const code = encodeShare(list);
      const link = `${location.origin}${location.pathname}#${route().platform}/favorites?share=${code}`;
      try {
        if (navigator.share) await navigator.share({ title: t("x_favorites"), url: link });
        else { await navigator.clipboard.writeText(link); shareBtn.textContent = t("x_link_copied"); setTimeout(() => { shareBtn.textContent = t("x_fav_share"); }, 1800); }
      } catch (e) { /* cancelled */ }
    });
    const imageBtn = el("button", { type: "button", class: "compare", text: t("x_fav_image") });
    imageBtn.addEventListener("click", () => favImage(list, imageBtn));
    const compare = el("button", { type: "button", class: "compare", disabled: "", text: t("x_compare_pick") });
    const sync = () => {
      compare.disabled = picked.size < 2;
      compare.textContent = picked.size >= 2 ? t("x_compare_n", { n: num(picked.size) }) : t("x_compare_pick");
      for (const b of boxes) b.disabled = picked.size >= CMP_MAX && !b.checked;
    };
    compare.addEventListener("click", () => go(`#${route().platform}/compare?${new URLSearchParams([...picked].map((k) => ["g", k]))}`));
    const items = list.slice().reverse().map((f) => {
      const at = f.k.indexOf("/"), kind = f.k.slice(0, at), ref = f.k.slice(at + 1);
      const box = el("input", { type: "checkbox", "aria-label": `${t("x_compare")}: ${f.name || ref}` });
      box.addEventListener("change", () => {
        if (box.checked) picked.add(f.k); else picked.delete(f.k);
        keepCompared([...compared().filter((c) => c.k !== f.k), ...(box.checked ? [{ k: f.k, name: f.name || "" }] : [])].slice(-CMP_MAX));
        sync();
      });
      boxes.push(box);
      if (inCompare.has(f.k) && picked.size < CMP_MAX) { box.checked = true; picked.add(f.k); }
      const drop = el("button", { type: "button", class: "unfav", title: t("x_fav_remove"), "aria-label": `${t("x_fav_remove")}: ${f.name || ref}`, text: "×" });
      drop.addEventListener("click", () => {
        const before = favs();
        keepFavs(before.filter((x) => x.k !== f.k)); countFavs(); again();
        toast(t("x_fav_removed", { name: f.name || ref }), () => { keepFavs(before); countFavs(); again(); });
      });
      // Move it to another list.
      const move = names.length ? el("select", { class: "move", title: t("x_list_move"), "aria-label": `${t("x_list_move")}: ${f.name || ref}` },
        ...["", ...names].map((n) => el("option", n === (f.l || "") ? { value: n, selected: "" } : { value: n }, n || t("x_favorites")))) : "";
      if (names.length) move.addEventListener("change", () => {
        keepFavs(favs().map((x) => { if (x.k !== f.k) return x; const { l, ...rest } = x; return move.value ? { ...rest, l: move.value } : rest; }));
        again();
      });
      return el("li", { class: "fav-item" }, box, el("a", { href: favHref(f.k) }, tile(kind, ref, f.name, true, picOf(f)), nameOf(ref, f.name)), move, drop);
    });
    sync();
    results.replaceChildren(tabs, el("li", { class: "fav-bar" }, el("span", { class: "dim", text: t("x_fav_note") }), el("span", { class: "fav-actions" }, delList(), importBtn, importIn, exportBtn, shareBtn, imageBtn, compare)), ...items);
    setStatus(`${t("x_favorites")} · ${num(list.length)}`);
  }

  // A game's sheet from a favourite's key.
  async function sheetOfKey(k) {
    const at = k.indexOf("/"), kind = k.slice(0, at), ref = k.slice(at + 1);
    if (kind === "u") {
      const meta = await get("x/u/meta.json");
      const u = (await get(`x/u/${shard(ref, meta.shards)}.json`))[ref];
      return u ? Object.assign({ qid: ref }, u) : null;
    }
    if (!PLATFORMS.includes(kind)) return null;
    const lists = await get(`x/${kind}/lists.json`);
    const g = (await get(`x/${kind}/g/${shard(ref, lists.shards)}.json`))[ref];
    return g ? platformSheet(kind, ref, g) : null;
  }

  // Two or three games side by side: a table, a game a column, the figures as small rings, the highest marked.
  async function compareView(query) {
    leaveBrowse();
    results.hidden = true;
    pressed("x-views", "view", "favorites");
    setStatus(t("x_loading"));
    const got = (await Promise.all(query.getAll("g").slice(0, 3).map((k) => sheetOfKey(k).catch(() => null)))).filter(Boolean);
    const back = el("a", { class: "back", href: `#${route().platform}/favorites` }, `← ${t("x_favorites")}`);
    sheet.hidden = false;
    sheet.classList.remove("with-backdrop");
    if (got.length < 2) {
      sheet.replaceChildren(back, el("p", { text: t("x_not_found") }));
      setStatus("");
      return;
    }
    const facts = got.map((m) => {
      const es = m.platforms, top = es.filter((e) => e.popular).sort((x, y) => y.popular[0] - x.popular[0])[0];
      const voters = es.filter((e) => e.igdb_rating && e.igdb_rating[1] >= 20).sort((x, y) => y.igdb_rating[1] - x.igdb_rating[1])[0];
      const out = es.map((e) => e.release).filter(Boolean);
      const a = atlasScore(es);
      return { atlas: a ? a.score : 0, score: top ? top.popular[0] : 0, critics: Math.max(0, ...es.map((e) => (e.popular ? e.popular[2] : 0))), players: voters ? voters.igdb_rating[0] : 0,
        release: out.length ? Math.min(...out) : 0 };
    });
    const figure = (key, label) => {
      const values = facts.map((f) => f[key]), best = Math.max(...values);
      return [label, values.map((v) => (v ? el("span", { class: "cv" }, miniRing(v, label),
        best > 0 && v === best && values.some((x) => x !== best) ? el("span", { class: "lead", title: t("x_highest"), "aria-label": t("x_highest"), text: "★" }) : null) : el("span", { class: "dim", text: "–" }))),
        values.map((v) => best > 0 && v === best && values.some((x) => x !== best))];
    };
    // The latest release wins its row too (when the dates differ).
    const newest = facts.map((f) => f.release), latest = Math.max(...newest);
    const names = (m) => m.platforms.map((e) => S._names[e.p] || e.p).join(", ");
    const rows = [figure("atlas", t("x_atlas_score")), figure("score", t("x_score")), figure("critics", t("x_critics")), figure("players", t("x_players_rating")),
      [t("x_release"), facts.map((f) => (f.release ? el("span", { text: ymd(f.release) }) : el("span", { class: "dim", text: "–" }))),
        newest.map((v) => v > 0 && v === latest && newest.some((x) => x !== latest))],
      [t("x_by_platform"), got.map((m) => el("span", { text: names(m) }))],
      [t("x_genres"), got.map((m) => el("span", { class: "chips" }, ...((m.traits && m.traits.genres) || []).slice(0, 4).map((n) => chip("genres", n))))],
      [t("x_series"), got.map((m) => ((m.traits && m.traits.series) ? el("span", { text: labelOf("series", m.traits.series[0]) }) : el("span", { class: "dim", text: "–" })))]];
    const heads = got.map((m) => {
      const e = m.platforms[0], cover = (m.platforms.find((x) => x.igdb_cover) || {}).igdb_cover;
      return el("th", { scope: "col" }, el("a", { href: m.platforms.length > 1 ? gameHref("u", m.qid) : gameHref(e.p, e.id) },
        tile(e.p, e.id, m.name, false, cover ? `i${cover}` : ""), el("span", { class: "name", text: m.name || e.id })));
    });
    const table = el("table", { class: "compare" }, el("thead", {}, el("tr", {}, el("th", { scope: "col", class: "corner", text: t("x_compare") }), ...heads)),
      el("tbody", {}, ...rows.map(([label, cells, wins]) => el("tr", {}, el("th", { scope: "row", text: label }), ...cells.map((c, i) => el("td", wins && wins[i] ? { class: "win" } : {}, c))))));
    sheet.replaceChildren(back, el("h2", { tabindex: "-1", text: t("x_compare_n", { n: num(got.length) }) }), el("div", { class: "compare-wrap" }, table));
    setStatus("");
    window.scrollTo({ top: sheet.getBoundingClientRect().top + window.scrollY - 16 });
  }

  // Browsing: facets.json gives the menus, then the pages of games, best known
  // first, a page at a time. Every filter narrows (a game must have all the
  // values picked); the rows are filtered here, in the browser.
  const FACETS = ["genres", "themes", "modes", "perspectives", "styles", "moods", "gameplay", "content", "access", "series", "developers", "publishers", "tags", "year"];
  const SORTS = ["popular", "atlas", "trending", "critics", "year", "name"];
  const STEP = 50;
  const FEW = 6;           // the values a facet shows before its "See all"
  let B = null;            // what is loaded of the platform being browsed
  let V = null;            // the games the filters keep, and how they are shown
  let limit = STEP;        // how many of them are listed
  let last = "";           // the filters of the last view, to start again from a first screen when they change
  let lastBrowse = "";     // where a sheet's back link goes
  let restore = null;      // the trail of the list being shown again, to put it back as it was
  let run = 0;

  // The filters, the sort and the menu belong to Browse alone (`.b-only`).
  function browseUi(on) {
    panel.hidden = !on;
    for (const e of document.querySelectorAll(".b-only")) e.hidden = !on;
    if (!on) closeFilters(false);
  }

  function leaveBrowse() {
    browseUi(false);
    more.hidden = true;
    active.hidden = true;
  }

  // The values picked, above the list: each one a link to the same view without it.
  function drawActive(b, v) {
    const items = [];
    for (const [kind, n] of v.found) {
      const value = b.f.facets[kind][n][0], name = labelOf(kind, value);
      const params = new URLSearchParams(v.query);
      const rest = params.getAll(kind).filter((x) => x !== value);
      params.delete(kind);
      for (const x of rest) params.append(kind, x);
      items.push(el("a", { class: "chip on", href: hashOf(b.platform, params), "aria-label": t("x_remove_filter", { name }) },
        iconOf(kind, value), el("span", { text: name }), el("span", { class: "x", "aria-hidden": "true", text: "×" })));
    }
    if (items.length > 1 || v.unknown) items.push(el("a", { class: "clear", href: hashOf(b.platform, new URLSearchParams(v.how !== "popular" ? [["sort", v.how]] : [])), text: t("x_clear") }));
    active.replaceChildren(...items);
    active.hidden = !items.length;
  }

  async function browseState(platform) {
    if (B && B.platform === platform) return B;
    const f = await get(`x/${platform}/facets.json`);
    B = { platform, f, rows: [], have: {}, index: {}, boxes: new Map(), loaded: 0, chain: Promise.resolve() };
    for (const [kind, values] of Object.entries(f.facets)) {
      B.have[kind] = values.map(() => []);
      B.index[kind] = new Map(values.map(([v], i) => [v, i]));
    }
    buildFacets(B);
    return B;
  }

  // The next page, after the ones already in (one at a time, in order).
  function loadPage(b) {
    const p = b.chain.then(async () => {
      if (b.loaded >= b.f.pages) return;
      const page = await get(`x/${b.platform}/browse/${b.loaded}.json`);
      const offset = b.rows.length;
      for (const r of page.games) b.rows.push(r);
      for (const [kind, found] of Object.entries(page.facets)) {
        for (const [number, gaps] of found) {
          let at = offset;
          const into = b.have[kind][number];
          gaps.forEach((gap, i) => { at = i ? at + gap : offset + gap; into.push(at); });
        }
      }
      b.loaded += 1;
    });
    b.chain = p.catch(() => {});
    return p;
  }

  function buildFacets(b) {
    facetBox.replaceChildren();
    for (const kind of FACETS) {
      const values = b.f.facets[kind];
      if (!values) continue;
      const options = [];
      const list = el("ul", { class: "options" });
      values.forEach(([value], i) => {
        const input = el("input", { type: "checkbox", "data-kind": kind, "data-i": String(i) });
        const n = el("small", { class: "n" });
        const name = labelOf(kind, value);
        const li = el("li", {}, el("label", {}, input, iconOf(kind, value), el("span", { class: "v", text: name }), n));
        options.push({ input, n, li, value, text: fold(`${name} ${value}`) });
        list.append(li);
      });
      // A long list shows its first values and a "See all"; the box to find one in it comes with it.
      const many = values.length > FEW + 2;
      const box = { many, expanded: false, options };
      const reflow = () => list.classList.toggle("all", !many || box.expanded || !!box.q);
      let find = null, see = null;
      if (many) {
        find = el("input", { type: "search", autocomplete: "off", spellcheck: "false", placeholder: t("x_find_value"), "aria-label": `${t(`x_${kind}`)}: ${t("x_find_value")}` });
        find.addEventListener("input", () => {
          const q = box.q = fold(find.value.trim());
          for (const o of options) o.li.hidden = !!q && !o.text.includes(q);
          reflow();
        });
        see = el("button", { type: "button", class: "see", "aria-expanded": "false", text: t("x_see_all", { n: num(values.length) }) });
        see.addEventListener("click", () => {
          box.expanded = !box.expanded;
          see.setAttribute("aria-expanded", String(box.expanded));
          see.textContent = box.expanded ? t("x_see_less") : t("x_see_all", { n: num(values.length) });
          reflow();
        });
      }
      reflow();
      const title = el("span", { text: t(`x_${kind}`) });
      const count = el("span", { class: "count", hidden: "" });
      const summary = el("summary", {}, icon(`i-k-${kind}`), title, count);
      const details = el("details", { class: "facet" }, summary, el("div", { class: "facet-body" }, find, list, see));
      details.open = kind === FACETS[0] && WIDE.matches;
      Object.assign(box, { title, count, details, list });
      b.boxes.set(kind, box);
      facetBox.append(details);
    }
  }

  // The filters in the address, as [kind, number] (and how many values the data does not know).
  function picked(b, query) {
    const found = new Set();
    let unknown = 0;
    for (const kind of FACETS) {
      for (const value of query.getAll(kind)) {
        const n = b.index[kind] && b.index[kind].get(value);
        if (n === undefined) unknown += 1; else found.add(`${kind}\t${n}`);
      }
    }
    return { found: [...found].map((k) => { const [kind, n] = k.split("\t"); return [kind, +n]; }), unknown };
  }

  function sorted(b, ids, how) {
    if (how === "popular") return ids;       // the rows come best known first
    const R = b.rows;
    if (how === "name") {
      const c = new Intl.Collator(LANG);
      return ids.slice().sort((x, y) => c.compare(R[x][1], R[y][1]) || x - y);
    }
    const col = { trending: 3, critics: 4, year: 5, atlas: 6 }[how];
    return ids.slice().sort((x, y) => (R[y][col] - R[x][col]) || x - y);
  }

  // The games (rows of what is loaded) with every value picked, in the order asked.
  function compute(b, query) {
    const { found, unknown } = picked(b, query);
    const how = SORTS.includes(query.get("sort")) ? query.get("sort") : "popular";
    const n = b.rows.length, mask = new Uint8Array(n), ids = [];
    if (!unknown) {
      if (!found.length) mask.fill(1);
      else {
        const hits = new Uint8Array(n);
        for (const [kind, number] of found) for (const i of b.have[kind][number]) hits[i] += 1;
        for (let i = 0; i < n; i++) if (hits[i] === found.length) mask[i] = 1;
      }
      for (let i = 0; i < n; i++) if (mask[i]) ids.push(i);
    }
    return { query, how, found, unknown, mask, ids: sorted(b, ids, how) };
  }

  const hashOf = (platform, params) => {
    const q = params.toString();
    return `#${platform}/browse${q ? `?${q}` : ""}`;
  };

  // The menus follow the address: boxes ticked, counts of what is left, values with no game left dimmed.
  function syncFacets(b, v) {
    const on = new Set(v.found.map(([kind, n]) => `${kind}\t${n}`));
    const partial = b.loaded < b.f.pages;
    sortBox.value = v.how;
    for (const [kind, box] of b.boxes) {
      let chosen = 0;
      box.options.forEach((o, i) => {
        const checked = on.has(`${kind}\t${i}`);
        o.input.checked = checked;
        chosen += checked ? 1 : 0;
        let count = b.f.facets[kind][i][1];
        if (v.found.length) {
          count = 0;
          for (const r of b.have[kind][i]) count += v.mask[r];
        }
        o.n.textContent = v.found.length && partial ? `≥ ${num(count)}` : num(count);
        o.li.classList.toggle("empty", !count && !checked && !partial);
        o.li.classList.toggle("extra", box.many && i >= FEW && !checked);
        o.input.disabled = !count && !checked && !partial;
      });
      box.count.textContent = chosen ? String(chosen) : "";
      box.count.hidden = !chosen;
      if (chosen && !box.details.open) box.details.open = true;
    }
    const picked = v.found.length ? `${t("x_filters")} · ${num(v.found.length)}` : t("x_filters");
    filtersTitle.textContent = picked;
    filtersBtn.lastElementChild.textContent = picked;
  }

  function draw(b) {
    const { ids, found, how } = V;
    results.replaceChildren(...ids.slice(0, limit).map((i) => {
      const [id, name, s, tr, critics, year, , pic] = b.rows[i];
      return row(b.platform, id, name, [score(s), trend(tr),
        crit(critics),
        year ? el("span", { class: "dim", text: String(year) }) : null], pic);
    }));
    bars(results);
    syncFacets(b, V);
    renderSaved();
    drawActive(b, V);
    if (V.unknown) {
      // A value the data does not know (an old link, a typo): nothing matches, and no page would change that.
      more.hidden = true;
      loadAll.hidden = true;
      apply.textContent = t("x_show_n", { n: "0" });
      setStatus("");
      nothing([action(t("x_clear"), hashOf(b.platform, new URLSearchParams()))]);
      return;
    }
    const partial = b.loaded < b.f.pages;
    const total = found.length ? (partial ? `≥ ${num(ids.length)}` : num(ids.length)) : num(b.f.games);
    apply.textContent = t("x_show_n", { n: total });
    // The count on top; what the counts cover, in small print under the list.
    const rest = [];
    if (partial && (found.length || how !== "popular")) rest.push(t("x_browse_partial", { loaded: num(b.rows.length), total: num(b.f.games) }));
    setStatus(ids.length ? t("x_count_of", { shown: num(Math.min(limit, ids.length)), n: total }) : "");
    foot.textContent = rest.join(" · ");
    if (!ids.length && !partial) {
      more.hidden = true;
      loadAll.hidden = true;
      nothing([action(t("x_clear"), hashOf(b.platform, new URLSearchParams())),
        search.value.trim() ? action(t("x_empty_all"), `#all/search/${encodeURIComponent(search.value.trim())}`) : null]);
      return;
    }
    more.hidden = !(ids.length > limit || partial);
    loadAll.hidden = !(partial && how !== "popular");
  }

  // Pages are fetched while the games kept are fewer than the list wants.
  async function fill(b, mine) {
    while (!V.unknown && V.ids.length < limit && b.loaded < b.f.pages) {
      setStatus(t("x_loading"));
      await loadPage(b);
      if (mine !== run) return false;
      V = compute(b, V.query);
    }
    return true;
  }

  async function browse(platform, query) {
    const mine = ++run;
    sheet.hidden = true;
    results.hidden = false;
    browseUi(true);
    pressed("x-views", "view", "browse");
    lastBrowse = location.hash;
    setStatus(t("x_loading"));
    const b = await browseState(platform);
    if (mine !== run) return;
    if (!b.f.pages) {
      results.replaceChildren();
      browseUi(false);
      more.hidden = true;
      setStatus(t("x_nothing"));
      return;
    }
    const key = query.toString();
    if (key !== last) { limit = STEP; last = key; }
    if (restore && restore.n > limit) limit = restore.n;
    if (!b.loaded) await loadPage(b);
    if (mine !== run) return;
    V = compute(b, query);
    if (!(await fill(b, mine))) return;
    draw(b);
  }

  // The filters ticked, as the address that shows them.
  function address() {
    const params = new URLSearchParams();
    for (const [kind, box] of B.boxes) for (const o of box.options) if (o.input.checked) params.append(kind, o.value);
    if (sortBox.value !== "popular") params.set("sort", sortBox.value);
    return hashOf(B.platform, params);
  }

  async function guarded(work) {
    try { await work(); } catch (e) { setStatus(t("x_error")); }
  }

  facetBox.addEventListener("change", (e) => { if (B && e.target.matches("input[type=checkbox]")) go(address()); });
  sortBox.addEventListener("change", () => { if (B) go(address()); });
  // Saved views: a name for a list's filters and sort, kept in this browser only (nothing leaves it).
  const VIEWS = "atlas-views";
  const savedViews = () => {
    try {
      const list = JSON.parse(localStorage.getItem(VIEWS) || "[]");
      return Array.isArray(list) ? list.filter((v) => v && typeof v.name === "string" && typeof v.p === "string" && typeof v.q === "string") : [];
    } catch (e) { return []; }
  };
  const keepViews = (list) => { try { localStorage.setItem(VIEWS, JSON.stringify(list.slice(-50))); } catch (e) { /* no storage: nothing kept */ } };
  function renderSaved() {
    const box = $("x-saved"), ul = box.querySelector("ul");
    const mine = savedViews().filter((v) => B && v.p === B.platform);
    ul.replaceChildren(...mine.map((v) => {
      const remove = el("button", { type: "button", class: "x", "aria-label": t("x_remove_view", { name: v.name }), text: "×" });
      remove.addEventListener("click", () => {
        keepViews(savedViews().filter((w) => !(w.p === v.p && w.q === v.q && w.name === v.name)));
        renderSaved();
      });
      return el("li", {}, el("a", { class: "chip", href: `#${v.p}/browse${v.q ? `?${v.q}` : ""}`, text: v.name }), remove);
    }));
    box.hidden = !mine.length;
  }
  $("x-save").addEventListener("click", () => {
    if (!B) return;
    const name = (window.prompt(t("x_view_name")) || "").trim().slice(0, 60);
    if (!name) return;
    const q = address().split("?")[1] || "";
    keepViews(savedViews().filter((v) => !(v.p === B.platform && v.name === name)).concat({ name, p: B.platform, q }));
    renderSaved();
  });
  $("x-random").addEventListener("click", () => {
    if (!(B && V && V.ids.length)) return;
    const pick = B.rows[V.ids[Math.floor(Math.random() * V.ids.length)]];
    const others = Array.from({ length: 13 }, () => B.rows[V.ids[Math.floor(Math.random() * V.ids.length)]][1]);
    const platform = B.platform;
    roulette(others, pick[1], () => go(`#${platform}/game/${encodeURIComponent(pick[0])}`));
  });
  more.addEventListener("click", () => guarded(async () => {
    const mine = ++run;
    limit += STEP;
    if (!(await fill(B, mine))) return;
    draw(B);
  }));
  loadAll.addEventListener("click", () => guarded(async () => {
    const mine = ++run;
    setStatus(t("x_loading"));
    while (B.loaded < B.f.pages) await loadPage(B);
    if (mine !== run) return;
    V = compute(B, V.query);
    draw(B);
  }));

  // From a list to a game's sheet, the picture pressed grows into the sheet's (View Transitions, for visitors who have
  // not asked for less motion); elsewhere the page changes as ever.
  let flying = null;
  async function show() {
    const { view } = route(), toSheet = view === "game" || view === "ugame";
    if (!flying || !toSheet || !document.startViewTransition || !MOTION.matches) { flying = null; return render(); }
    const pic = flying;
    flying = null;
    const move = document.startViewTransition(async () => {
      await render();
      pic.style.removeProperty("view-transition-name");
      const target = sheet.querySelector(".backdrop, .cover");
      if (target) target.style.setProperty("view-transition-name", "game-pic");
    });
    move.finished.finally(() => { const t2 = sheet.querySelector("[style*='game-pic']"); if (t2) t2.style.removeProperty("view-transition-name"); });
  }

  async function render() {
    const { platform, view, arg, query } = route();
    // On a sheet the page's own heading folds to a line: the sheet is what is read.
    document.body.classList.toggle("x-on-sheet", view === "game" || view === "ugame" || view === "compare");
    if (barOff && view !== "game" && view !== "ugame") barOff();
    const tr = trail();
    restore = tr && tr.hash === location.hash && !["game", "ugame", "compare", "favorites"].includes(view) ? tr : null;
    statsBox.hidden = view !== "stats";
    playBox.hidden = view !== "play";
    $("x-home").hidden = true;
    tipBox.hidden = true;
    pressed("x-platforms", "platform", platform);
    syncPlatform(platform);
    pickerOpen(false);
    $("x-search-all").setAttribute("aria-pressed", String(view === "searchall"));
    for (const a of document.querySelectorAll("#x-bottom [data-go]")) {
      if (a.tagName === "A") a.setAttribute("href", `#${platform}/${a.dataset.go}`);
      const on = a.dataset.go === view || (a.dataset.go === "search" && (view === "search" || view === "searchall"));
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    }
    rtools.hidden = !["browse", "popular", "trending", "upcoming", "search", "searchall"].includes(view);
    // The first three of a ranking carry a trophy (site.css): a list that says "best" (best known, trending, or Browse
    // sorted by a measure), not one sorted by name or date, nor a search.
    results.classList.toggle("podium", view === "popular" || view === "trending"
      || (view === "browse" && ["popular", "atlas", "trending", "critics"].includes(query.get("sort") || "popular")));
    try {
      if (view === "home") await homeView(platform);
      else if (view === "browse") await browse(platform, query);
      else if (view === "ugame") await unified(arg, query);
      else if (view === "game") await game(platform, arg, query);
      else if (view === "stats") await statsView(platform);
      else if (view === "play") await playView(platform);
      else if (view === "favorites") await favoritesView(query);
      else if (view === "compare") await compareView(query);
      else if (view === "searchall") { if (search.value !== arg) search.value = arg; await findAll(arg); }
      else if (view === "search") { if (search.value !== arg) search.value = arg; await find(platform, arg); }
      else await list(platform, view);
      // Back to a list a sheet was opened from: where it was scrolled.
      if (restore) { const y = restore.y; requestAnimationFrame(() => window.scrollTo(0, y)); }
    } catch (e) {
      setStatus(t("x_error"));
      // Shown to the visitor, and reported as well: in the console, and to the site check's browser, which fails on it.
      if (typeof reportError === "function") reportError(e);
    }
  }

  const layout = document.getElementById("x-layout");
  function syncLayout() {
    results.classList.toggle("cards", cards);
    layout.setAttribute("aria-pressed", String(cards));
    layout.querySelector("use").setAttribute("href", cards ? "#i-ui-list" : "#i-ui-layout-grid");
    const label = t(cards ? "x_as_list" : "x_as_cards");
    layout.title = label;
    layout.setAttribute("aria-label", label);
  }
  layout.addEventListener("click", () => {
    cards = !cards;
    try { localStorage.setItem("atlas-cards", cards ? "1" : "0"); } catch (e) { /* not kept */ }
    syncLayout();
    show();
  });
  syncLayout();

  document.getElementById("x-platforms").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-platform]");
    if (!b) return;
    const { view } = route();
    const keep = b.dataset.platform === "all" || view === "game" || view === "ugame" || view === "search" || view === "searchall" ? "home" : view;
    go(`#${b.dataset.platform}/${keep}`);
  });
  document.getElementById("x-views").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-view]");
    if (!b) return;
    search.value = "";
    go(`#${route().platform}/${b.dataset.view}`);
  });
  let timer = 0;
  search.addEventListener("input", () => {
    suggest();
    clearTimeout(timer);
    timer = setTimeout(() => {
      const q = search.value.trim(), r = route();
      go(q ? `#${r.view === "searchall" ? "all" : r.platform}/search/${encodeURIComponent(q)}` : `#${r.platform}/home`);
    }, 250);
  });
  // The scope of the search: this platform, or all of them (pressed); pressed again, back to this one.
  $("x-search-all").addEventListener("click", () => {
    clearTimeout(timer);       // the typing's own search, waiting its turn, would take the address back
    const q = search.value.trim(), r = route();
    if (r.view === "searchall") go(q ? `#${r.platform}/search/${encodeURIComponent(q)}` : `#${r.platform}/popular`);
    else if (q) go(`#all/search/${encodeURIComponent(q)}`);
    else search.focus();
  });

  // The platform picker: a button with the platform's name and colour, a panel of every platform by group.
  const pBtn = $("x-platform-btn"), pPanel = $("x-platform-panel"), pFind = $("x-platform-find"), pNone = $("x-platform-none");
  const tintOf = (p) => TINTS[p] || `hsl(${hueOf(p)} 60% 50%)`;
  function syncPlatform(platform) {
    $("x-platform-name").textContent = platform === "all" ? t("x_search_all") : (S._names && S._names[platform]) || platform;
    pBtn.style.setProperty("--tint", platform === "all" ? "#33bbff" : tintOf(platform));
  }
  function filterPlatforms(q) {
    const f = fold(q.trim());
    let any = false;
    for (const g of pPanel.querySelectorAll(".plat-group")) {
      let seen = 0;
      for (const b of g.querySelectorAll("button")) {
        b.hidden = !!f && !fold(b.firstElementChild.textContent).includes(f) && !b.dataset.platform.includes(f);
        if (!b.hidden) seen += 1;
      }
      g.hidden = !seen;
      any = any || !!seen;
    }
    pNone.hidden = any;
  }
  function pickerOpen(on) {
    if (pPanel.hidden === !on) return;
    pPanel.hidden = !on;
    pBtn.setAttribute("aria-expanded", String(on));
    if (on) { pFind.value = ""; filterPlatforms(""); pFind.focus(); }
  }
  pBtn.addEventListener("click", () => pickerOpen(pPanel.hidden));
  pFind.addEventListener("input", () => filterPlatforms(pFind.value));
  pFind.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const first = pPanel.querySelector(".plat-list button:not([hidden])");
    if (first) { e.preventDefault(); first.click(); }
  });
  document.addEventListener("click", (e) => {
    if (!pPanel.hidden && !e.target.closest(".picker")) pickerOpen(false);
    if (menu.open && !menu.contains(e.target)) menu.open = false;
  });

  // The filters as a panel rising from the bottom (under 900px); the "More" menu.
  function openFilters() {
    panel.classList.add("open");
    scrim.hidden = false;
    document.documentElement.classList.add("x-lock");
    filtersBtn.setAttribute("aria-expanded", "true");
    $("x-filters-close").focus();
  }
  function closeFilters(focus) {
    if (!panel.classList.contains("open")) return;
    panel.classList.remove("open");
    scrim.hidden = true;
    document.documentElement.classList.remove("x-lock");
    filtersBtn.setAttribute("aria-expanded", "false");
    if (focus !== false) filtersBtn.focus();
  }
  filtersBtn.setAttribute("aria-expanded", "false");
  filtersBtn.addEventListener("click", openFilters);
  for (const e of [$("x-filters-close"), apply, scrim]) e.addEventListener("click", () => closeFilters());
  WIDE.addEventListener("change", (e) => { if (e.matches) closeFilters(false); });
  menu.addEventListener("click", (e) => { if (e.target.closest(".menu-list button")) menu.open = false; });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!pPanel.hidden) { pickerOpen(false); pBtn.focus(); }
    else if (menu.open) { menu.open = false; menu.querySelector("summary").focus(); }
    else closeFilters();
  });
  // A card or a platform's tile leans toward the pointer and catches a glint of light (a fine pointer that hovers, and
  // only for visitors who have not asked for less motion): the custom properties are read by site.css.
  const FINE = window.matchMedia("(hover: hover) and (pointer: fine)");
  document.addEventListener("pointermove", (e) => {
    if (!MOTION.matches || !FINE.matches || !e.target.closest) return;
    const c = e.target.closest(".cardgrid a.card, .byplat li.plat");
    if (!c) return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    const k = c.matches(".plat") ? 3 : 7;
    c.style.setProperty("--ry", `${((x - 0.5) * 2 * k).toFixed(2)}deg`);
    c.style.setProperty("--rx", `${((0.5 - y) * 2 * k).toFixed(2)}deg`);
    c.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
    c.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
  });
  document.addEventListener("pointerout", (e) => {
    const c = e.target.closest && e.target.closest(".cardgrid a.card, .byplat li.plat");
    if (c && !c.contains(e.relatedTarget)) for (const v of ["--rx", "--ry", "--mx", "--my"]) c.style.removeProperty(v);
  });

  results.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("a[href^='#']");
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || !/^#(game|[\w-]+\/game)\//.test(a.getAttribute("href"))) return;
    const rows = [...results.querySelectorAll("a[href^='#']")].filter((x) => /^#(game|[\w-]+\/game)\//.test(x.getAttribute("href"))).slice(0, 400)
      .map((x) => [x.getAttribute("href"), ((x.querySelector(".name") || x).textContent || "").trim()]);
    const pic = a.querySelector("figure, img");
    if (pic && document.startViewTransition) { pic.style.setProperty("view-transition-name", "game-pic"); flying = pic; }
    try { sessionStorage.setItem(TRAIL, JSON.stringify({ hash: location.hash, y: Math.round(window.scrollY), n: results.children.length, rows })); } catch (err) { /* no storage: no trail */ }
  });
  // The arrows step through the list a sheet was opened from.
  document.addEventListener("keydown", (e) => {
    if (!pagerNow || sheet.hidden || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || !["ArrowLeft", "ArrowRight"].includes(e.key)
      || (e.target.closest && e.target.closest("input, select, textarea, [contenteditable], dialog"))) return;
    const to = e.key === "ArrowLeft" ? pagerNow.prev : pagerNow.next;
    if (to) { e.preventDefault(); go(to); }
  });
  // "/" goes to the search box, as on most sites with one; Escape in it empties it.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input, select, textarea, [contenteditable], dialog")) return;
    e.preventDefault();
    search.focus();
  });
  search.addEventListener("keydown", (e) => {
    if (!suggestBox.hidden && ["ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      suggestMove(e.key === "ArrowDown" ? 1 : -1);
      return;
    }
    if (e.key === "Enter" && suggestAt >= 0) {
      e.preventDefault();
      clearTimeout(timer);
      suggestBox.children[suggestAt].click();
      return;
    }
    if (e.key === "ArrowDown") {
      const first = results.querySelector(":scope > li > a");
      if (first) { e.preventDefault(); first.focus(); }
      return;
    }
    if (e.key === "Escape" && !suggestBox.hidden) { e.preventDefault(); suggestClose(); return; }
    if (e.key === "Escape" && search.value) { e.preventDefault(); search.value = ""; search.dispatchEvent(new Event("input")); }
  });
  // The names that begin like what is typed (then those that contain it): a few lines under the box, to pick one.
  const suggestBox = $("x-suggest");
  let suggestAt = -1;
  function suggestClose() {
    suggestBox.hidden = true;
    suggestBox.replaceChildren();
    suggestAt = -1;
    search.setAttribute("aria-expanded", "false");
    search.removeAttribute("aria-activedescendant");
  }
  function suggestMove(d) {
    const n = suggestBox.children.length;
    if (!n) return;
    suggestAt = (suggestAt + 1 + d + n + 1) % (n + 1) - 1;   // -1 is the box itself
    [...suggestBox.children].forEach((li, i) => li.setAttribute("aria-selected", String(i === suggestAt)));
    if (suggestAt >= 0) search.setAttribute("aria-activedescendant", suggestBox.children[suggestAt].id);
    else search.removeAttribute("aria-activedescendant");
  }
  async function suggest() {
    const word = search.value.trim(), q = fold(word), r = route();
    if (!q) {
      const last = recents().slice().reverse().slice(0, 6);
      if (!last.length || r.view === "searchall") return suggestClose();
      suggestAt = -1;
      search.removeAttribute("aria-activedescendant");
      suggestBox.dataset.title = t("x_recent");
      suggestBox.replaceChildren(...last.map((f, i) => {
        const li = el("li", { role: "option", id: `x-sug-${i}`, "aria-selected": "false", text: f.name || f.k });
        li.addEventListener("click", () => { suggestClose(); go(favHref(f.k)); });
        return li;
      }));
      suggestBox.hidden = false;
      search.setAttribute("aria-expanded", "true");
      return;
    }
    suggestBox.dataset.title = "";
    if (q.length < 2 || r.view === "searchall" || /^[0-9a-f]{16}$/i.test(q)) return suggestClose();
    let names;
    try { names = await get(`x/${r.platform}/names.json`); } catch (e) { return suggestClose(); }
    if (search.value.trim() !== word) return;                 // typed on meanwhile: that call will answer
    const starts = [], inside = [], once = new Set();
    for (const [id, name] of names) {
      if (once.has(id)) continue;
      const at = fold(name).indexOf(q);
      if (at < 0) continue;
      once.add(id);
      (at === 0 ? starts : inside).push([id, name]);
      if (starts.length >= 6) break;
    }
    const top = starts.concat(inside).slice(0, 6);
    suggestAt = -1;
    search.removeAttribute("aria-activedescendant");
    if (!top.length) return suggestClose();
    suggestBox.replaceChildren(...top.map(([id, name], i) => {
      const li = el("li", { role: "option", id: `x-sug-${i}`, "aria-selected": "false", text: name });
      li.addEventListener("click", () => { suggestClose(); go(`#${r.platform}/game/${encodeURIComponent(id)}`); });
      return li;
    }));
    suggestBox.hidden = false;
    search.setAttribute("aria-expanded", "true");
  }
  search.addEventListener("focus", () => { if (!search.value.trim()) suggest(); });
  suggestBox.addEventListener("pointerdown", (e) => e.preventDefault());       // the box keeps focus while a line is pressed
  search.addEventListener("blur", suggestClose);
  window.addEventListener("hashchange", () => { if (!/\/search\//.test(location.hash)) suggestClose(); });

  // In a list, the arrows move from one game to the next (up and down by line; in cards, left and right too).
  results.addEventListener("keydown", (e) => {
    const a = e.target.closest && e.target.closest("a");
    if (!a || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || !e.key.startsWith("Arrow")) return;
    const links = [...results.querySelectorAll(":scope > li > a")], i = links.indexOf(a);
    let to = null;
    if (e.key === "ArrowRight" && cards) to = links[i + 1];
    else if (e.key === "ArrowLeft" && cards) to = links[i - 1];
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const dir = e.key === "ArrowDown" ? 1 : -1;
      if (!cards) to = links[i + dir];
      else {
        const r = a.getBoundingClientRect();
        let best = Infinity;
        for (const l of links) {
          const q = l.getBoundingClientRect();
          if ((q.top - r.top) * dir <= 4) continue;
          const d = Math.abs(q.top - r.top) * 1000 + Math.abs(q.left - r.left);
          if (d < best) { best = d; to = l; }
        }
      }
      if (!to && dir < 0) to = search;
    }
    if (!to) return;
    e.preventDefault();
    to.focus({ preventScroll: true });
    to.scrollIntoView({ block: "nearest", behavior: "auto" });
  });

  // On a phone, once the controls are scrolled away, a thin bar keeps the three that matter at hand: the platform, the
  // search, the filters (the page goes back to the top for the first two).
  const mini = $("x-mini"), miniFilters = $("x-mini-filters");
  let controlsAway = false;
  function syncMini() {
    const on = controlsAway && !WIDE.matches && !results.hidden && !document.body.classList.contains("x-on-sheet");
    mini.hidden = !on;
    if (!on) return;
    mini.style.setProperty("--tint", route().platform === "all" ? "#33bbff" : tintOf(from || PLATFORMS[0]));
    mini.querySelector("#x-mini-plat span").textContent = $("x-platform-name").textContent;
    miniFilters.hidden = filtersBtn.hidden;
    miniFilters.lastElementChild.textContent = filtersBtn.lastElementChild.textContent;
  }
  const toTop = (then) => {
    window.scrollTo({ top: 0, behavior: MOTION.matches ? "smooth" : "auto" });
    setTimeout(then, MOTION.matches ? 350 : 0);
  };
  $("x-mini-plat").addEventListener("click", () => toTop(() => pickerOpen(true)));
  $("x-mini-search").addEventListener("click", () => toTop(() => search.focus()));
  miniFilters.addEventListener("click", openFilters);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([en]) => { controlsAway = !en.isIntersecting && en.boundingClientRect.top < 0; syncMini(); })
      .observe(document.querySelector(".xc-top"));
  }
  WIDE.addEventListener("change", syncMini);
  window.addEventListener("hashchange", () => requestAnimationFrame(syncMini));
  new MutationObserver(syncMini).observe(filtersBtn, { attributes: true, childList: true, subtree: true, attributeFilter: ["hidden"] });

  // "?" lists the keys.
  let help = null;
  document.addEventListener("keydown", (e) => {
    if (e.key !== "?" || e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input, select, textarea, [contenteditable], dialog") || typeof HTMLDialogElement === "undefined") return;
    e.preventDefault();
    if (!help) {
      const rows = [["/", "x_help_search"], ["Ctrl K", "x_help_palette"], ["↑ ↓", "x_help_list"], ["← →", "x_help_sheet"], ["Esc", "x_help_esc"], ["?", "x_help_title"]];
      const close = el("button", { type: "button", class: "viewer-btn close", "aria-label": t("x_close"), text: "✕" });
      help = el("dialog", { class: "help", "aria-label": t("x_help_title") }, el("h3", { text: t("x_help_title") }),
        el("dl", {}, ...rows.map(([key, text]) => el("div", {}, el("dt", {}, el("kbd", { text: key })), el("dd", { text: t(text) })))), close);
      close.addEventListener("click", () => help.close());
      help.addEventListener("click", (ev) => { if (ev.target === help) help.close(); });
      document.body.append(help);
    }
    help.showModal();
  });

  // Ctrl+K (or Cmd+K): one box to jump to a game of the platform, another platform or a view.
  let palette = null;
  async function openPalette() {
    if (typeof HTMLDialogElement === "undefined") return;
    if (!palette) {
      const input = el("input", { type: "search", class: "palette-input", placeholder: t("x_palette"), "aria-label": t("x_palette"), autocomplete: "off", spellcheck: "false",
        role: "combobox", "aria-expanded": "true", "aria-controls": "x-palette-list" });
      const list = el("ul", { class: "palette-list", id: "x-palette-list", role: "listbox" });
      const dlg = el("dialog", { class: "palette", "aria-label": t("x_palette") }, input, list);
      let items = [], at = 0, run = 0;
      const mark = () => items.forEach((li, i) => { li.setAttribute("aria-selected", String(i === at)); if (i === at) li.scrollIntoView({ block: "nearest" }); });
      const choose = (i) => { const f = items[i] && items[i]._do; if (f) { dlg.close(); f(); } };
      const fill = async () => {
        const mineRun = ++run, q = fold(input.value.trim()), here = route().platform || from || PLATFORMS[0];
        const rows = [];
        const views = [...document.querySelectorAll("#x-views [data-view]")].filter((b) => b.dataset.view);
        for (const b of views) rows.push([b.textContent.trim(), () => go(`#${here}/${b.dataset.view}`)]);
        for (const pl of PLATFORMS) rows.push([S._names[pl] || pl, () => go(`#${pl}`)]);
        let shown = rows.filter(([label]) => !q || fold(label).includes(q)).slice(0, q ? 6 : 8);
        if (q.length >= 2) {
          const names = await get(`x/${here}/names.json`).catch(() => []);
          if (mineRun !== run) return;
          const games = [], once = new Set();
          for (const [id, name] of names) {
            if (fold(name).includes(q) && !once.has(id)) { once.add(id); games.push([name, () => go(`#${here}/game/${encodeURIComponent(id)}`)]); }
            if (games.length >= 6) break;
          }
          shown = shown.concat(games);
        }
        list.replaceChildren(...shown.map(([label, run1], i) => {
          const li = el("li", { role: "option", "aria-selected": "false", text: label });
          li._do = run1;
          li.addEventListener("click", () => choose(i));
          return li;
        }));
        items = [...list.children];
        at = 0;
        mark();
      };
      input.addEventListener("input", fill);
      input.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown") { e.preventDefault(); at = (at + 1) % Math.max(items.length, 1); mark(); }
        else if (e.key === "ArrowUp") { e.preventDefault(); at = (at - 1 + items.length) % Math.max(items.length, 1); mark(); }
        else if (e.key === "Enter") { e.preventDefault(); choose(at); }
      });
      dlg.addEventListener("click", (ev) => { if (ev.target === dlg) dlg.close(); });
      dlg._fill = fill;
      document.body.append(dlg);
      palette = dlg;
    }
    palette.querySelector("input").value = "";
    palette.showModal();
    palette._fill();
  }
  document.addEventListener("keydown", (e) => {
    if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey) && !e.altKey) { e.preventDefault(); openPalette(); }
  });

  // The tests (tests/js) read the pure helpers through this, when they ask for it before the script runs.
  if (window.__ATLAS_TEST__) window.__ATLAS_TEST__.api = { favs, listNames, sorted, encodeShare, decodeShare, within, near, fold, shard, realDay };
  window.addEventListener("hashchange", show);
  countFavs();
  show();
  // Offline: the worker keeps what has been seen (sw.js at the site's root) so it opens again without a network.
  if ("serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register(new URL(`${ROOT}sw.js`, location.href)).catch(() => {});
  }
})();
