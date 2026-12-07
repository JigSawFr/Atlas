<div align="center">

<img src=".github/readme/banner.png" alt="Atlas" width="100%">

### Atlas — A map of every game, on every platform

**games&nbsp;·&nbsp;open&nbsp;data&nbsp;·&nbsp;platforms**

[![test](https://github.com/boreale-labs/Atlas/actions/workflows/test.yml/badge.svg)](https://github.com/boreale-labs/Atlas/actions/workflows/test.yml)
[![status: early preview](https://img.shields.io/badge/status-early%20preview-orange.svg)](https://atlas.boreale.dev/status/?utm_source=github&utm_medium=readme)
[![license: AGPLv3](https://img.shields.io/badge/license-AGPLv3-blue.svg)](LICENSE)

[**Explorer**](https://atlas.boreale.dev/?utm_source=github&utm_medium=readme) ·
[**Documentation**](docs/data-files.md) ·
[**Data status**](https://atlas.boreale.dev/status/?utm_source=github&utm_medium=readme)

</div>

---

Atlas charts video games from store to store: which are well known, which are read about more lately, what critics and players gave them, which come out soon, what each game is (its series, developers, publishers, genres) and which games are most like it. Plain JSON files, free to use, rebuilt every week with trends every day, from sources that need no account. No prices nor sales: they are not what Atlas is about.

> [!WARNING]
> **Early preview.** The files and the explorer are live and fed every day, but their coverage grows and a field can still be added; a field that changes meaning bumps its `schema`. [PlayShelf](https://github.com/boreale-labs/PlayShelf) reads the Switch's files for its Home tab; anything else may too.

## ✨ Features

- 🗺️ **Every platform** — the Nintendo Switch, Steam, GOG, the Xbox and Microsoft Store, the 3DS, the PS4 and PS5, and the old machines, one folder each, with `links.json` tying a game's ids together.
- 📈 **Trends every day** — the best known games, the ones read about more lately, the ones coming soon.
- 🧬 **What a game is** — series, developers, publishers, genres, themes, ratings, and the games most like it.
- 🔎 **An explorer** — each game's sheet, favourites and a shared list, in fifteen languages. [Explorer](https://atlas.boreale.dev/?utm_source=github&utm_medium=readme).
- 📦 **Plain files** — JSON with a `schema` and a JSON Schema each, served by jsDelivr, and a release every Monday (files, zip, attestations).
- 🛡️ **A guard** — a file under 70 % of the last run's games is not published.
- 🔑 **No account** — IGDB's and Steam's keys are optional and only add detail.

## 🎮 Try it first

The [explorer](https://atlas.boreale.dev/?utm_source=github&utm_medium=readme) reads the same files you would: the best known games, the trends, the games coming soon, each game's sheet. Or read one yourself:

```sh
curl https://cdn.jsdelivr.net/gh/boreale-labs/Atlas@data/platforms/switch/popular.json
```

## 📖 Documentation

**[atlas.boreale.dev](https://atlas.boreale.dev/?utm_source=github&utm_medium=readme)**, in fifteen languages. The Markdown sources live in [`docs/`](docs/):

- 🗂️ [The data files](docs/data-files.md) — where each file is, its fields, the archives and what changed.
- 🌐 [The sources](docs/sources.md) — where the data comes from, manners with the services, when a source fails, the optional keys.
- ▶️ [Running it](docs/running.md) — the commands, in order, and the checks.
- 🖥️ [The website](site/README.md) — how `atlas.boreale.dev` is built.

## 🤝 Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md)

Atlas was called PlayInsights until 2026-10-30; the data's formats and paths didn't change with the name.

## 🧭 How it's made

[![Human-led, AI-assisted](https://raw.githubusercontent.com/boreale-labs/boreale/main/branding/badge-ai.svg)](https://boreale.dev/how/?utm_source=github&utm_medium=readme)

Atlas is built by [JigSawFr](https://github.com/JigSawFr), a full-stack engineer who has shipped production software for years, with AI coding assistants as part of the toolbox.

- **I decide**: architecture, scope, what ships and what doesn't.
- **AI helps write**: first drafts of code and tests, docs, and the translations.
- **I review everything**: every change is read, tested and signed before it reaches `main`.

Nothing in Atlas calls an AI service. More on [boreale.dev](https://boreale.dev/how/?utm_source=github&utm_medium=readme).

## 📜 License and credits

**AGPL-3.0-only**, see [`LICENSE`](LICENSE), © 2026 JigSawFr, for Atlas's code (`tools/`, `site/`, `tests/`, the workflows). It covers the code, not the data: the files Atlas collects and publishes come from Steam, IGDB, SteamSpy, Wikidata and the other [sources](docs/sources.md) and stay under each source's own terms, which `index.json` and each file's `license` and `attribution` say. Maintained by [JigSawFr](https://github.com/JigSawFr), part of [Boréale](https://boreale.dev/?utm_source=github&utm_medium=readme).

<details>
<summary>Credits</summary>
<br>

- The site's shared pages (`library/boreale-site`) are a separate project with its own licence.
- The explorer's icons are [Lucide](https://lucide.dev)'s (ISC, `site/icons/LICENSE`).
- Data from [Wikidata](https://www.wikidata.org), Wikipedia, Steam, GOG, IGDB and the other [sources](docs/sources.md), under their own terms.

</details>

<sub>Atlas is not affiliated with or endorsed by any platform it lists. Nintendo Switch is a trademark of Nintendo.</sub>
