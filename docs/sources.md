# The sources

Where the data comes from, how Atlas asks for it, what happens when a source fails, and the keys that are optional. Back to the [README](../README.md); the files built from it are in [data-files.md](data-files.md).

## What each source gives

Each source is asked once a run, and what it answered is published as it
came, only the fields Atlas uses, under `sources/<source>/` on the
[`sources`](https://github.com/boreale-labs/Atlas/tree/sources) branch: the platforms' files are then made
from these, asking nothing more (`tools/collect.py`). They were on the `data`
branch until 2026-11-10 and left it because they weigh several hundred MB,
which kept jsDelivr from serving that branch: read them from GitHub, at
`https://raw.githubusercontent.com/boreale-labs/Atlas/sources/sources/<source>/<file>`
(the tools get both branches in one folder: `tools/data-branch.sh`). `index.json`,
on `data`, still lists them with the others, and their schemas are with the
others' in `schemas/`. A file larger than 15 MB is cut in parts
(`sources/titledb/US/1.json`…), each with the same fields, its `part` and
`parts`; read together they are the one file.

| Folder | What it keeps | When |
|---|---|---|
| `sources/wikidata/` | Each query's rows, `{variable: value}`: `switch`, `switch-<series, developers, publishers, genres, modes>`, `switch-steam`, `switch-igdb`, `others-igdb` (every console's games' IGDB slugs), `steam`, `gog`, `xbox`, `links`, `retro`, `retro-<kind>`, `playstation`, `playstation-<kind>`, `playstation-dates`, `3ds` (the 3DS games' Japanese labels, English aliases, dates, GameTDB codes); `facts-age`, `facts-people`, `facts-engine`, `facts-setting` (where and when a game is set), `facts-origin` (the work it is based on), `facts-sales` (copies sold), `facts-website`, `facts-pcgw`, `facts-youtube`, `facts-awards` (the awards for the game of the year or the best game, with their year), `facts-wiki` (for the games with a platform: age ratings, director, composer and screenwriter, engine, official site, PCGamingWiki page, trailers and Wikipedia pages in the site's 11 wikis, `{qid, p, label}` or `{qid, p, v}`); `switch-pages`, `steam-pages` (daily) | Monday, every day |
| `sources/titledb/` | `US.json`, `GB.json`, `JP.json`: titledb's lists by its key (the US one with names, descriptions, categories, publishers, languages, number of players and age rating; the others with ids and names) | Monday |
| `sources/steam-store/` | `apps.json` (GetItems by app id: its names, reviews, release, franchise, developers, publishers, tags, and for the sheets the platforms it runs on, the Steam Deck's verdict, the player and feature categories, the names of its header, small capsule and first 6 screenshots, and its languages with the voiced ones), `tags.json`, `most-played.json` | Monday |
| `sources/steamspy/` | `apps.json`: owners and players by app id; the games not known first, then 250 of the known ones a week, a different slice each week (all in about two months), the others keeping the last run's figures in `games.json` | Monday |
| `sources/steam-achievements/` | `apps.json`: for the 400 best known Steam games, `[achievements, mean percent of the players who have one, rare ones (under 5 %)]` by app id; one request a game the first time, then a quarter of them each week (a game's rates move slowly), none for a game without achievements | Monday |
| `sources/gog/catalog/` | `US.json`: the catalog's products by product id, in its trending order, with their systems, features, age ratings and the names of their cover, poster and first 6 screenshots | Monday |
| `sources/msstore/` | `products.json` (with each product's age ratings, capabilities, platforms and the names of its box art, poster, hero art and first 6 screenshots), `gamepass.json` | Monday |
| `sources/nlib-ctr/` | `categories.json` (the 3DS's title ids by category), `titles.json` (each base game's name, region, publisher, product code, first day; kept from run to run) | Monday |
| `sources/igdb/` | `games.json`, `popularity.json`: IGDB's records of the Switch's games; `others.json`, of every console's (with its keys only) | Monday |
| `sources/wikipedia/` | `monthly.json` (the best known games' English pages' views a month: the last three whole months, so the pages are asked once a month, and the weeks between keep the last run's), `daily.json` (the Switch's and Steam's best known games' pages' views a day, in the site's 11 languages; a page read little is asked once in 3 or 7 days, each on a day of its own, and the last run's series moved forward between two readings: about 45 % of the requests of asking every page every day, for under 1.1 % of the views moved), `extracts.json` (the first lines of the best known games' English and French pages, `{qid: {lang: text}}`, CC BY-SA 4.0: 2,500 games a Monday, most-translated first, the known ones kept; the sheet credits Wikipedia and links the page) | Monday, every day |

Each file says its source, its licence or terms, the day it was
collected (`generated`) and its `schema` (1), which moves up like a
platform file's: a new field keeps it, a field changing meaning moves it.
A tool reads a source file of another schema as no file (the guard lets
the new one through, the platform's file is made from the last run's or
left as it was), and skips the fields it does not know.

| Source | What it gives | Licence |
|---|---|---|
| [Wikidata](https://www.wikidata.org/) | The stores' ids for `links.json` ([P1733](https://www.wikidata.org/wiki/Property:P1733) Steam, [P12332](https://www.wikidata.org/wiki/Property:P12332), [P5944](https://www.wikidata.org/wiki/Property:P5944), [P5971](https://www.wikidata.org/wiki/Property:P5971), [P5999](https://www.wikidata.org/wiki/Property:P5999) PlayStation, [P5885](https://www.wikidata.org/wiki/Property:P5885) Microsoft, [P2725](https://www.wikidata.org/wiki/Property:P2725) GOG, [P6278](https://www.wikidata.org/wiki/Property:P6278) Epic); Switch title ids ([P11072](https://www.wikidata.org/wiki/Property:P11072)), sitelinks, English pages, review scores ([P444](https://www.wikidata.org/wiki/Property:P444)) and their number of reviews ([P7887](https://www.wikidata.org/wiki/Property:P7887)); the games of each machine ([P400](https://www.wikidata.org/wiki/Property:P400)), their traits and, for the PS4 and PS5, their publication dates ([P577](https://www.wikidata.org/wiki/Property:P577)) | CC0 |
| [Wikimedia pageviews](https://wikitech.wikimedia.org/wiki/Analytics/AQS/Pageviews) | Monthly views of each English Wikipedia page | CC0 |
| [blawar/titledb](https://github.com/blawar/titledb) | The US eShop's release dates and names, and each game's description, categories and publisher (for `similar.json`) | as published there |
| [SteamSpy](https://steamspy.com/api.php) | Steam owners and players, for the games also on Steam (Wikidata's Steam id, [P1733](https://www.wikidata.org/wiki/Property:P1733)) | as published there |
| [Steam's store](https://store.steampowered.com/) (`IStoreBrowseService/GetItems`, `IStoreService/GetTagList`, `ISteamChartsService/GetMostPlayedGames`, no key) | Steam's games: names, reviews, releases, franchises, developers, publishers, tags, most played | [Steam Web API terms](https://steamcommunity.com/dev/apiterms); data from Valve, not endorsed by it |
| [GOG's catalog](https://www.gog.com/) (`catalog.gog.com`, no key) | GOG's games: names, releases, reviews, developers, publishers, genres, tags, trending order | as published there; data from GOG |
| [Microsoft Store's catalog](https://www.xbox.com/) (`displaycatalog.mp.microsoft.com`, `catalog.gamepass.com`, no key) | The Xbox and PC games: names, releases, players' ratings, developers, publishers, genres, the Game Pass | as published there; data from Microsoft |
| [Nlib API](https://api.nlib.cc/ctr/) (3DS, no key; asked as `Atlas/1.0 (+https://atlas.boreale.dev)`, two requests at a time) | The 3DS's titles: names, regions, publishers, product codes, first days on the eShop; their updates', add-ons' and demos' title ids | as published there (no terms stated) |
| [IGDB](https://www.igdb.com/) (only with its keys) | Themes, keywords, player perspectives, popularity and hype of the Switch's games, the consoles' missing traits and every game's players' rating, for the games Wikidata links to it ([P5794](https://www.wikidata.org/wiki/Property:P5794)) | [IGDB's API terms](https://api-docs.igdb.com/#about); data from IGDB.com |

## Manners with the services

Every request goes through `common.fetch`, which keeps a service's requests apart and does what the service
asks when it refuses (`PACING` in `tools/common.py`; the workflows share one concurrency group, so a build and
a daily run never ask at the same time):

| Host | Between two requests | Why |
|---|---|---|
| `query.wikidata.org`, `qlever.dev` | 5 s, and as long as the last answer took | Wikidata's query service allows about a minute of compute for each minute, one query at a time: a 20-second query is followed by 20 seconds of quiet |
| `api.steampowered.com` | 0.4 s | the store API refuses a burst; the terms allow 100 000 calls a day, a run asks some 200 |
| `steamspy.com` | 1.05 s | a request a second |
| `catalog.gog.com`, `displaycatalog.mp.microsoft.com`, `catalog.gamepass.com`, `api.nlib.cc` | 0.2 to 0.25 s | no limit published: a few a second, a few at a time |
| `wikimedia.org` (pageviews) | 0.1 s | far below its limit |

IGDB keeps its own pace (4 requests a second, its limit). A **429** waits what `Retry-After` says, a minute
at least, and is raised at once when it would be longer than half an hour; a **502, 503 or 504** waits what it
says, or 5, 10, 20 seconds with some jitter. All the waits for one host in a run stop at 45 minutes: past
that its refusals are raised, and the caller keeps the last run's file (see below), so a service that will not
answer cannot hold the run. The requests say who asks (`Atlas/1.0 (https://github.com/boreale-labs/Atlas)`).

## When a source fails

A file that comes out with fewer than 70 % of the games (or, for a source's
file, of the records) the last run's had (a source down or answering half,
rather than the world changing) is not published: the last run's file stays on the `data` branch, the run says so
with a warning, and the workflow's summary lists each file's games against
the last run's.

A source that fails leaves its last run's file, and the platforms' files are
made from that; a daily file (the trends) is made only from what was
collected that day, else left as it was.

Whatever goes wrong in a run — the job failing, one of the daily steps
failing on its own, a source's job failing or running out of time (it says
which), a file kept by the guard, a published file that more than doubled
or fell under half its size against the last run's (`tools/index.py`:
still published, but worth a look; files under 50 kB, `changes.json` and
`report.json` not weighed) — opens an issue labelled
`data-alert` (`tools/alert.sh`), or adds a comment to the one still open,
so it does not go unseen.

GitHub turns off a public repository's schedules after 60 days without activity: the daily run enables both workflows again each day, which starts those 60 days over.

## Keys

Every source works without a key, but IGDB, which needs one:

| Platform | Source | Key | Where | Secret |
|---|---|---|---|---|
| Switch, 3DS, PS4, PS5, Xbox, retro | IGDB | optional (more traits, popularity and hype on the Switch, players' rating) | [Twitch's developer console](https://dev.twitch.tv/console/apps) | `IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET` |
| GOG | GOG's catalog | none | — | — |
| Xbox / Microsoft Store | the store's catalog, the Game Pass's lists | none | — | — |
| Retro | Wikidata | none | — | — |
| Steam | Steam's store | none (a key, `STEAM_API_KEY`, would only add Steam's full list of apps; not read yet) | [steamcommunity.com/dev/apikey](https://steamcommunity.com/dev/apikey) | `STEAM_API_KEY` |

Each key is read only when its secret is set; without it, the files are made
from the other sources.

### IGDB

IGDB is asked only when `IGDB_CLIENT_ID` and `IGDB_CLIENT_SECRET` are set: a
[Twitch application](https://dev.twitch.tv/console/apps)'s client id and
secret, kept in the repository's Actions secrets (the workflow passes them to
the build). Without them, or when IGDB fails, the files are made from the
other sources alone. IGDB answers 4 requests a second, which the build keeps
to.

Beyond the Switch, every console's games Wikidata links to IGDB (P5794 of
the games of the 3DS, the PS4, the PS5, the old machines, P400, and of the
Microsoft Store's, P5885; some 29,000 on 2026-10-30) are asked by their slug,
500 a request (some 60 requests the first week, a quarter of that after:
each game is asked again every four weeks, the others kept from the last
run), and take in their `games.json` what Wikidata does not give them:
`series` (IGDB's collections and franchises), `developers`, `publishers`,
`genres`, `modes`, each trait `["igdb:<kind>:<id>", name]` (`igdb:genre:12`,
`igdb:company:300`…) where Wikidata's is `[QID, label]`, and `igdb_rating`.
Steam's and GOG's games keep their stores' traits.

