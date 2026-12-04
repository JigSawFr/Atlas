<img src=".github/readme/banner.png" alt="Atlas" width="100%">

# Atlas

Open data about video games on every platform it can read without an
account, rebuilt every week, with trends every day: which games are well
known, which are read about more lately, what critics and players gave them,
which come out soon, what each game is (its series, developers, publishers,
genres) and which games are most like it. No prices nor sales: Atlas left
them on 2026-10-30, they are not what it is about.
Each platform has a folder: the Nintendo Switch (`platforms/switch/`, by title id),
Steam (`platforms/steam/`), GOG (`platforms/gog/`) and the Xbox and Microsoft Store (`platforms/xbox/`);
`links.json` ties a game's ids on every platform together. With IGDB's keys
(see "Keys"), the Switch's files also take IGDB's themes, keywords,
perspectives, popularity and hype, and every console's (the 3DS, the PS4
and PS5, the Microsoft Store's, the old machines) the traits Wikidata
lacks and the players' rating.
[PlayShelf](https://github.com/JigSawFr/PlayShelf) reads the Switch's for its
Home tab; anything else may too.

Atlas was called PlayInsights until 2026-10-30; the data's formats and paths
didn't change with the name.

## The files

They live on the [`data`](../../tree/data) branch, made again every Monday by
[`build.yml`](.github/workflows/build.yml) (and on demand), and are served by
jsDelivr: read them at `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data/<file>`
rather than from GitHub (a CDN, cached, with no limit on the requests of one
address). jsDelivr serves no branch over 50 MB (over it, it answers 403 for
any file not in its cache yet), so the branch holds the platforms' files, the
registry, the index and the schemas, and nothing else. The heaviest files are
on branches beside it ([`tools/branches.conf`](tools/branches.conf)): the PC
stores' (`platforms/steam/`, `platforms/gog/`) and `links.json` on
[`data-stores`](../../tree/data-stores), read at
`https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data-stores/<file>` since
2026-11-13 (their addresses on `@data` stopped then), and what the sources
answered on a branch of its own (see [The sources](#the-sources)). `index.json`
lists every file, whatever its branch. Each platform has a folder of its own in `platforms/`, by its id
(`platforms.json` lists them); the Switch's is `platforms/switch/`:

| File | Address |
|---|---|
| `platforms/switch/popular.json` | `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data/platforms/switch/popular.json` |
| `platforms/switch/upcoming.json` | `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data/platforms/switch/upcoming.json` |
| `platforms/switch/games.json` | `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data/platforms/switch/games.json` |
| `platforms/switch/similar.json` | `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data/platforms/switch/similar.json` |
| `platforms/switch/names.json` | `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data/platforms/switch/names.json` |
| `platforms/switch/editions.json` | `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data/platforms/switch/editions.json` |
| `platforms/switch/reach.json` (and `platforms/steam/reach.json`, on `@data-stores`) | `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data/platforms/switch/reach.json` |
| `platforms/switch/also.json` | `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data/platforms/switch/also.json` |
| `platforms/steam/popular.json` | `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data-stores/platforms/steam/popular.json` |
| `platforms/steam/games.json` | `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data-stores/platforms/steam/games.json` |
| `platforms/steam/upcoming.json` | `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data-stores/platforms/steam/upcoming.json` |
| `platforms/steam/similar.json` | `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data-stores/platforms/steam/similar.json` |
| `platforms/gog/popular.json`, `platforms/gog/games.json`, `platforms/gog/upcoming.json`, `platforms/gog/similar.json` | `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data-stores/platforms/gog/popular.json`… |
| `platforms/xbox/popular.json`, `platforms/xbox/games.json`, `platforms/xbox/gamepass.json`, `platforms/xbox/upcoming.json`, `platforms/xbox/similar.json` | `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data/platforms/xbox/popular.json`… |
| `platforms/3ds/games.json`, `popular.json`, `similar.json` | `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data/platforms/3ds/games.json`… |
| `platforms/ps4/games.json`, `popular.json`, `similar.json`, `upcoming.json` (and `platforms/ps5/`) | `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data/platforms/ps4/games.json`… |
| `platforms/<machine>/popular.json`, `games.json`, `similar.json` (the old machines: `nes`, `snes`, `gba`, `ps2`…) | `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data/platforms/nes/popular.json`… |
| `platforms.json` | `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data/platforms.json` |
| `links.json` | `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data-stores/links.json` |
| `index.json` | `https://cdn.jsdelivr.net/gh/JigSawFr/Atlas@data/index.json` |

The files have moved twice: until 2026-10-30 the Switch's were at the
branch's root (`popular.json`, `upcoming.json`…), then each platform's
folder was (`switch/`, `steam/`, `gog/`, `xbox/`, and `retro/` for every old
machine together). The first run after each move put them in their new
place, keeping them as the last run's for the guard
and the trends; `retro/` made way for a folder a machine.

`platforms.json` is the platforms' registry, `{"platforms": {id: {name,
qid, igdb, aurore, kind}}}`: its Wikidata item, its IGDB platform (slug),
[Aurore](https://github.com/JigSawFr/Aurore)'s id when Aurore runs there
(`switch`, `3ds`, `psv`, `ps4`…: the same ids), and its kind: `store`, `console`
(a folder of its own but no store's data: the 3DS, whose eShop closed; the
PS4 and the PS5, whose store Atlas does not read)
or `retro` (Wikidata alone). It has a
`schema` like every file: a reader skips an entry's fields, and a kind, it
does not know.

`index.json` lists every file with the day it was made, its size and a hash of its content: a reader can ask for it every day and fetch only the files whose hash changed.
Each entry also says the file's `source`, its `license` (the terms of the
sources it was made from: CC0-1.0 for Wikidata's and Wikimedia's, the
store's own terms for a store's) and its `attribution` (whom to credit).

`schemas/` has a [JSON Schema](https://json-schema.org/) (2020-12) for every
file, at the same path (`schemas/platforms/switch/popular.schema.json` for
`platforms/switch/popular.json`). Every file is checked against its own
before it is published: one that does not match is not published (the last
run's stays) and the run says so; the tests also check the data branch's
files against this branch's schemas.

`report.json` says how the data is: for each source its files, records,
size and the last day it answered; for each platform its games, how many
have a name, a score, a link to another platform (`linked`) and reviews or
a rating (`reviewed`), as shares of 1; and how long each step of the run took. A file of another schema
counts as none there. Its own `schema` is 2 since 2026-10-30, when its
`priced` and `countries` went (no schema 1 kept: its one reader is the
website's status page, which reads 2 and takes any other as no report).

The `data` branch is one commit with no history, replaced at each run (`tools/publish.sh`), and so are the branches beside it (`data-stores`, `sources`): each run only needs the last files, and keeping every day's files would grow the repository by hundreds of MB a year.

Each has a `schema` (1 for now: a new field may come, an old one keeps its
meaning), the day it was `generated` and its `source`; a platform's files
also have their `platform` (its id in `platforms.json`: `switch`, `steam`, `gog`, `xbox`, `nes`…). In `platforms/switch/`, a game is a base game's
title id (16 hex digits, upper case, ending in `000`).

The schema moves up only when a field changes meaning (its unit, its type,
or it goes). A reader skips the fields it does not know, and takes a file
of another schema as no file. Schema 2 of a file will be published at a
path of its own, `platforms/switch/v2/popular.json` next to
`platforms/switch/popular.json`,
both made at each run until the readers of schema 1 (PlayShelf's
installed versions) are gone; only then does the old path stop. The tools
read the last run's files back the same way: one of another schema counts
as none (the guard lets the new file through, the daily trends wait for
the weekly build).

`links.json`, made every Monday:

```json
{"schema": 1, "generated": "2026-11-02", "source": "Wikidata (P11072, P1733, …)",
 "games": {"Q900001": {"switch": ["0100A1B2C3D4E000"], "steam": ["900010"], "ps": ["10900001"],
                       "ps_product": ["EP0001-PPSA00001_00-AMBERLANTERN0000"], "xbox": ["9ZZZZZZZZZZ1"],
                       "gog": ["amber_lantern"], "epic": ["amber-lantern"]}}}
```

Every Wikidata item with an id on one of the stores, by its Wikidata id (some
131,000; a few are software rather than games), with its ids on each: a
Switch base game's title id (`switch`), a Steam app id (`steam`), a
PlayStation Store concept (`ps`) and its products in North America, Europe
and Japan (`ps_product`), a Microsoft Store product id, Xbox and PC (`xbox`),
a GOG page's slug (`gog`), an Epic Games Store page's slug (`epic`). A
platform the game has no id on is left out; a game may have several of one
(editions, regions). It takes one Wikidata query; when Wikidata's service
turns the run away, [QLever](https://qlever.dev)'s copy of Wikidata is asked.
With IGDB's keys, its pages of a game on Steam, GOG, Epic and the Microsoft Store
(`sources/igdb/external.json`) add the ids Wikidata lacks, and a game only IGDB
knows is listed under `igdb:<IGDB id>` instead of a Wikidata item. An id two
games claim, or a group that would join two Wikidata items, is left out.

`platforms/switch/popular.json`:

```json
{"schema": 1, "generated": "2026-10-28", "month": "2026-09", "views": true, "source": "...",
 "games": {"0100B0C013912000": [93, 12, 89], "010025400AECE000": [80, 0, 0]}}
```

Each game is `[score, trend, critics]`:

- **score**, 1 to 100: how well known it is. It weighs how many Wikipedias have a page on the game (Wikidata's sitelinks), how many critics reviewed it (Wikidata's review scores and their number of reviews, OpenCritic's mostly) and, when `views` is true, how often its English Wikipedia page was read last month. Each is on a log scale against the most of all. A game also sold on Steam can be lifted by its Steam reviews (a quarter of the score at most), never lowered; with IGDB, a game can be lifted the same way by its popularity there (its rank among the games for its visits on IGDB and the players who want to play it, play it or have played it).
- **trend**, -100 to 999: how much more (or less) the game was read on Wikipedia in the last seven days than in a week of the four before, in percent, its pages in English, French, German, Spanish, Italian, Japanese, Dutch and Portuguese added up. It is measured every day for the 400 best known games ([`daily.yml`](.github/workflows/daily.yml), `tools/trends.py`; a page Wikimedia turns away for too many requests is asked again after the time it says, up to 10 minutes of waiting a day), and `trends` gives the day; it is 0 when the game was read fewer than 300 times in the week. The same collection keeps 91 days (13 weeks) of views, `sources/wikipedia/daily.json`, from which the site draws each of those games' weekly curve. Between two measures, and for the others, the trend is the weekly build's: last month's English views against the two months before.
- **critics**, 0 to 100: the critics' score that counts the most reviews (0 when none is known).

Wikimedia's pageviews are asked for the 400 best known games, one at a time (a page turned away for too many requests asked again once, after the time Wikimedia says, 30 s to 2 minutes). When too many are turned away (fewer than half read), `views` is false: every game is scored by its sitelinks and reviews alone, and none has a trend.

`platforms/switch/upcoming.json`:

```json
{"schema": 1, "generated": "2026-10-28", "source": "blawar/titledb (US.en.json)",
 "games": {"0100000000010000": [20261204, "A game"]}}
```

The games whose release date, as the US eShop gives it, is in the next year: `[YYYYMMDD, name]`, or `[YYYYMMDD, name, hypes]` when IGDB says how many people follow the game.

`platforms/switch/games.json`:

```json
{"schema": 1, "generated": "2026-10-29", "source": "...",
 "games": {"0100000000010000": {"name": "Lantern Tale", "release": 20231114, "series": [["Q123", "A series"]], "developers": [["Q456", "A studio"]],
   "publishers": [...], "genres": [...], "modes": [...],
   "steam": {"app": 504230, "positive": 117545, "negative": 3057, "owners": 2000000, "ccu": 1174}}}}
```

A game has its `name` (titledb's US list's, else the British or the Japanese one's) and its `release` (YYYYMMDD: the eShop's date, the same lists in the same order); `platforms/switch/names.json` gives every base game titledb knows its name, `{title id: name}`. Each trait is `[Wikidata id, English label]` (the label is empty when Wikidata has none), 12 at most of a kind. With IGDB, a game may also have `themes`, `keywords` and `perspectives`, each trait `[IGDB id, name]`, and `igdb_rating`: `[players' rating 0..100, how many rated]` (IGDB's users, not the critics), and `igdb_cover` and `igdb_art`: the names of its cover and of its first artwork (a wide picture) on IGDB's image service (names only; no picture is copied). `steam` is there for a game also sold on Steam: its reviews (`positive`, `negative`), from Steam's store at every run (its count and share of positive reviews), and the lower bound of its `owners` and its players at once (`ccu`) when SteamSpy last saw it (0 when it never did). SteamSpy allows a request a second, so each run asks it for as many games as 10 minutes allow, the ones not known yet first, and keeps the last run's figures for the others.

`platforms/switch/similar.json`:

```json
{"schema": 1, "generated": "2026-10-29", "source": "games.json's traits",
 "games": {"0100000000010000": [["0100000000020000", 86], ["0100000000030000", 41]]}}
```

Each game's 12 most similar, `[title id, 1..100]`, the most first. Two games are alike by the traits they share, each weighed by its kind (a series 4, a developer 2, a genre, an IGDB theme or keyword 1, a publisher, a mode or a perspective 0.5) and by how rare it is: a cosine over weighted sets. Two games sharing only a publisher, a mode or a perspective are not alike.

Wikidata describes a few thousand Switch games; the eShop has many more. For
those, games are also found alike by what the eShop says of them (titledb's
names, intros, descriptions, categories and publishers): each game's
weightiest words by tf-idf, compared as a cosine (`tools/text.py`). A
likeness by words counts four fifths of one by traits, 10 at most a game and
25 at least; a game's list keeps the best 12 of both. That brings
`similar.json` from some 2,400 games to some 14,000.

`platforms/switch/editions.json`:

```json
{"schema": 1, "generated": "2026-10-30", "source": "blawar/titledb (US.en.json)",
 "games": {"0100000000020000": "0100000000010000"}}
```

A game's other editions (a Deluxe, a Complete Edition, a Game of the Year, the game with a DLC pack), each with the game it is one of: the edition out first, under the same publisher and a name that differs only by its edition words (`tools/editions.py`). Words that make another game (Remastered, Special, Enhanced, a second title after "+") keep the games apart. `similar.json` leaves a game's own editions out of its list.

`platforms/switch/reach.json` (and Steam's), made every day with the trends:

```json
{"schema": 1, "generated": "2026-11-10", "source": "Wikimedia pageviews, Wikidata (the games' pages)",
 "languages": ["en", "fr", "de", "es", "it", "ja", "nl", "pt", "ko", "ru", "zh"],
 "games": {"0100000000010000": [25, 5, 0, 0, 0, 65, 0, 0, 0, 0, 5]}}
```

Where a game is read: for each game among the best known (the ones the trends measure) read 300 times or more in the days collected, its share of the views of its Wikipedia pages in each of `languages`, in percent and in that order (a game much read in Japanese, one much read in French). `languages` are the 11 languages of the site's 15 locales (PlayShelf's too): a locale's language is the part of its tag before the dash (`pt-BR` is `pt`, `zh-Hant` is `zh`). Read `languages`, not a fixed list: the first 8 keep their place, but more may come. The shares are rounded, so they may not add up to exactly 100. A game read less has none.

`platforms/switch/also.json`, made every Monday with `links.json`, which it is cut from:

```json
{"schema": 1, "platform": "switch", "generated": "2026-11-09", "source": "links.json (Wikidata: P1733, P12332, P5885, P2725, P6278)",
 "games": {"0100A1B2C3D4E000": {"steam": ["900010"], "xbox": ["9ZZZZZZZZZZ1"]}}}
```

Each Switch game sold on another store, by its base game's title id, with its ids there: `steam` (app ids), `ps` (PlayStation Store concepts), `xbox` (Microsoft Store products), `gog` (page slugs), `epic` (page slugs); a store the game is not on is left out, and a game on none has no entry. It is `links.json` seen from the Switch (some kilobytes where that file is megabytes), for a reader that knows a game by its title id and wants to say "also on Steam".

`reach.json` also gives, for each language of `languages` and among the games of the file (those read 300 times or more in the days collected): `ranks`, `{game id: [rank in each language, 1 the most read, 0 when nobody read it there]}`; `counts`, how many games have a rank in each language; and `base`, each language's share of all the views, in percent: a game whose share is twice `base` is read there twice as much as games are ("more popular in French than in English" is the rank and the ratio of the French and English columns). The ranks are among the platform's best known games (400 at most), not among every game read in the language.

### Steam

`platforms/steam/` has the Switch's files' formats, by Steam app id (`"620"`), made every
Monday by `tools/steam.py` in a job of its own:

- `platforms/steam/popular.json`: `[score, trend, critics]` as `platforms/switch/popular.json`; its 400 best known games' trend is measured every day as the Switch's (their pages found by their Steam app id, P1733).
  The score weighs half the game's renown on Wikipedia (as the Switch's:
  sitelinks, critics, the English page's views for the 400 best known) and
  half its Steam reviews, on a log scale against the most; Steam's 100 most
  played of last week are lifted by their rank.
- `platforms/steam/games.json`: the 40,000 best known games and the upcoming ones
  (all 120,000 would make some 50 MB): each one's `name`, `release`
  (YYYYMMDD), `reviews` (`[count, percent positive]`), `qid` (its Wikidata
  item), and its traits: `series` (its franchise), `developers` and
  `publishers` as `[id, name]`, and `tags`, its players' first 10 tags, by
  Steam's tag id, whose names are in the file's `tags`.
  The 400 best known games also have `achievements`, `[how many, the mean percent of the players who have one, how many are rare (under 5 %)]`, from Steam's global achievement rates (`sources/steam-achievements/`): a low mean and many rare ones, a hard game.

  ```json
  {"schema": 1, "platform": "steam", "generated": "2026-11-02", "source": "...",
   "tags": {"19": "Action", "492": "Indie"},
   "games": {"900010": {"name": "Amber Lantern", "qid": "Q900001", "release": 20231114, "reviews": [1200, 91],
                        "series": [["franchise:lantern", "Lantern"]], "developers": [["clan:77", "Lantern Works"]],
                        "publishers": [["name:tiny owl", "Tiny Owl"]], "tags": [19, 492]}}}
  ```
- `platforms/steam/upcoming.json`: `[YYYYMMDD, name]` of the games out in the next year.
- `platforms/steam/similar.json`: the 12 most similar, `[app id, 1..100]`, of the 30,000
  best known games, by their traits as the Switch's (a tag weighs as a genre).

The games are those Wikidata gives a Steam app id (some 128,000 items) and
Steam's most played; Steam's store says which are games (not a DLC, a tool or
a soundtrack) and gives the rest, 200 apps a request.

### GOG

`platforms/gog/` has the same formats, by GOG product id (`"1207658924"`), from GOG's
catalog (`tools/gog.py`), every game and pack it sells (some 8,400):

- `platforms/gog/popular.json` (half the game's renown on Wikipedia, by
  the Wikidata item that gives its GOG page, P2725; half its GOG reviews;
  GOG's 100 first in its "trending" order lifted by their rank),
  `platforms/gog/games.json` (each game's `name`, `slug`, `release`, `reviews` as
  `[count, percent]`, its rating out of 5 doubled into a percent, `qid`,
  `pack` for a bundle, and its traits as `[id, name]`: `developers`,
  `publishers`, `genres`, `tags`), `platforms/gog/upcoming.json` and
  `platforms/gog/similar.json`, every Monday.

### Xbox and the Microsoft Store

`platforms/xbox/` has the same formats, by Microsoft Store product id (`"9N7TB1SB2M0K"`,
Xbox and PC alike), for the games Wikidata gives a Microsoft Store id (P5885)
and the Game Pass's (some 6,700), from the store's catalog
(`displaycatalog.mp.microsoft.com`, no key, `tools/xbox.py`):

- `platforms/xbox/popular.json` (half the game's renown on Wikipedia,
  half its players' ratings on the store; a game in the Game Pass lifted),
  `platforms/xbox/games.json` (each game's `name`, `release`, `rating` as `[count,
  percent]`, its stars out of 5 into a percent, `gamepass`, `qid`, and its
  traits as `[id, name]`: `developers`, `publishers`, `genres`),
  `platforms/xbox/gamepass.json` (the games in the Game Pass: `["console", "pc"]`, from
  its public lists), `platforms/xbox/upcoming.json`, `platforms/xbox/similar.json`,
  every Monday.

### Nintendo 3DS

`platforms/3ds/`, every Monday (`tools/n3ds.py`), a game a family: one game
across its regions, by its product code's serial (`"CTR-AKD"` for the
`CTR-N-AKDJ`, `CTR-N-AKDE`… of its cards and downloads; `KTR-` for the New
3DS's own).

- `games.json`: each family's `name` (its American or European one first),
  `regions`, `tids` (its base games' title ids by region), its `updates`',
  `dlc`'s and `demos`' title ids, `publisher`, `release` (its first day on
  the eShop), and for the ones Wikidata knows, `qid` and traits
  (`series`, `developers`, `publishers`, `genres`).
- `popular.json`: `[score, trend, critics]` as `platforms/switch/popular.json`,
  from Wikidata and Wikipedia for the games Wikidata knows; `critics` is 0.
- `similar.json`: the 12 most alike, by their traits.

No pictures nor texts. The titles come from [Nlib API](https://api.nlib.cc/ctr/)'s 3DS (its lists
of title ids by category, then each base game's name, region, publisher,
product code and first day, asked once and kept in
`sources/nlib-ctr/titles.json`: a run asks only the titles it does not know
yet, two at a time, and the first some 4,400, about 25 minutes). Wikidata
has no 3DS title id; one of its 3DS games (P400 = Q203597) is matched to
its families (`tools/n3ds.py`'s `matches`), each family to one game:

1. by its GameTDB code (P8087, `3DS/AMKE`), whose serial is the family's;
2. by its name (its English, "mul" and Japanese labels and English
   aliases, against every region's names), compared without marks
   (™, ®, accents), case, punctuation, a leading "the", a trailing "for
   Nintendo 3DS", Roman numerals from II written as figures: when one game
   has the name, every family with it (one game is often a serial a region:
   `CTR-AMK` in America, another in Japan), unless two of them share a
   region; when several games have it, the one whose year (P577, within a
   year of the family's first day) and publisher agree, if it alone does;
3. by the family's title before its subtitle (`Lantern Tale: Moon Tide`
   for Wikidata's `Lantern Tale`), when no other game nor family has that
   title and year or publisher agrees.

`links.json` gives the families as `3ds`. Measured live on 2026-10-30: 4,364
base titles in 2,198 families; of Wikidata's 814 3DS games, 647 matched
(79 %; 660 families, 30 %; by English name alone, 478 and 22 %), the others
left without `qid` rather than matched wrong. Wikidata knows fewer 3DS games
than there are families: most of the others are download-only titles it has
no item for.

### PlayStation 4 and PlayStation 5

`platforms/ps4/` and `platforms/ps5/`, every Monday (`tools/playstation.py`),
their games by Wikidata item (`"Q900001"`), from Wikidata and Wikipedia
alone: Wikidata's games of the machine (P400 = Q5014725, the PS4;
Q63184502, the PS5). A game on both is in both folders, and `links.json`
ties them (`ps4`, `ps5`: its item) to each other and to its other
platforms (Steam, Switch…).

- `games.json`: each game's `name`, its first day on the machine
  (`release`, YYYYMMDD: its publication date,
  [P577](https://www.wikidata.org/wiki/Property:P577), said to the day: the
  earliest one Wikidata names for this machine, else the earliest it gives for
  every machine that is not from before the machine came out; a game with
  neither has none: the game's first date, from a phone or a computer, is not
  the console's), its PlayStation Store ids as Wikidata
  has them, plain identifiers (`ps`: concept ids,
  [P12332](https://www.wikidata.org/wiki/Property:P12332); `ps_product`:
  the machine's products, P5944, P5971, P5999: `CUSA…` for the PS4,
  `PPSA…` for the PS5), and its traits as `[QID, name]`: `series`,
  `developers`, `publishers`, `genres`, `modes`.
- `popular.json`: `[score, trend, critics]` as `platforms/switch/popular.json`,
  from the game's renown on Wikipedia alone (its sitelinks, and its English
  page's views for the 400 best known of both machines), weighed among the
  machine's games; `critics` is 0.
- `similar.json`: the 12 most alike among the machine's games, by their traits.
- `upcoming.json`: the games whose first day is still to come, within a
  year, `[YYYYMMDD, name]` (a day Wikidata says only to the month or the
  year is left out).

No players' ratings nor sales ranks: nothing is asked of
the PlayStation Store nor of any `playstation.com` address, whose terms of
use forbid collecting their data and building a database of it. The PS3,
PSP and Vita stay with the old machines below (Wikidata alone too, and their
stores sell nothing new).

### Retro

The consoles, handhelds and computers no store Atlas reads sells any more
have a folder each, `platforms/<machine>/` (`nes`, `snes`, `n64`, `gba`,
`ps2`, `psv`, `xbox360`, `genesis`, `arcade`, `c64`, `dos`…: 39, see
`platforms.json`; the 3DS has its own, above), their games by Wikidata item (`"Q900001"`), every Monday,
from Wikidata alone (`tools/retro.py`): some 25,000 games. A game on
several machines is in each one's folder; a game also sold today (on Steam,
say) is here too, by its Wikidata item: `links.json` gives its store ids.

- `popular.json`: `[score, trend, critics]` as `platforms/switch/popular.json`,
  from the game's renown on Wikipedia alone (its sitelinks, and its English
  page's views for the 400 best known of all), weighed among the machine's
  games; `critics` is 0.
- `games.json`: each game's `name`, `platforms` (`[[QID, name]]`) and
  traits as `[QID, name]`: `series`, `developers`, `publishers`, `genres`.
- `similar.json`: the 12 most alike among the machine's games, by their traits.

## What changed

Every run, once its files are made (`tools/changes.py`):

- `changes.json`: by platform, the games new since the last run (`new`),
  the ones out today (`out_today`), the trends that moved by 100 points or
  more (`trends`: `[id, before, now]`), 200 of each at most:

  ```json
  {"schema": 1, "generated": "2026-11-02", "source": "Atlas (the run's files against the last run's)",
   "platforms": {"switch": {"new": ["0100000000030000"], "trends": [["0100000000010000", 10, 210]]}}}
  ```

- `platforms/<id>/games.lite.json`, beside a `games.json` over 1 MB: each
  game's `name`, `qid`, `release` and `reviews` or `rating` alone, for a
  reader that needs no more.

The last run's files of another schema count as none (nothing is said new
against them).

Until 2026-10-30, `changes.json` also had by country the sales that started
and ended and the new lowest prices (`sales`), and `history/<platform>/` each
game's prices: Atlas no longer reads prices, and both went with the
`prices/` folders (the schema stays 1: no field left changed its meaning,
and `sales` was already absent on a day without one).

## The archives

The `data` branch keeps only the last files. Every Monday's build also keeps
them as a [release](../../releases), `data-YYYY-MM-DD` (`data-YYYY-MM-DD-2` if a
release still holds the day's tag), tagged on the commit
that made them: each file the branch had that day, attached on its own
(`platforms/switch/popular.json` as `platforms-switch-popular.json`, a release's files having
no folders),
all of them in one zip with their folders (`atlas-data-YYYY-MM-DD.zip`,
about 17 MB), and their `SHA256SUMS.txt`. Not all of `sources/` goes in: its
catalogs (Steam's apps, titledb, the stores', Wikidata's...) are collected
again every week and weigh the most (309 MB of the 435 MB the first release
came to). Only the day's signals, which cannot be collected again, are kept:
`sources/igdb/games.json`, `sources/igdb/popularity.json`,
`sources/msstore/gamepass.json`, `sources/steam-store/most-played.json`,
`sources/steamspy/apps.json` and `sources/wikipedia/daily.json` and
`monthly.json` (the list is in `tools/archive.sh`). Some 90 MB a week, kept for
good, as the data's history: the renown and the trends of a week.

The last week's files have addresses of their own, which follow each new
release:

```
https://github.com/JigSawFr/Atlas/releases/latest/download/switch-popular.json
https://github.com/JigSawFr/Atlas/releases/download/data-2026-11-02/platforms-switch-games.json
https://github.com/JigSawFr/Atlas/releases/download/data-2026-11-02/atlas-data-2026-11-02.zip
```

Each file, and the zip, is attested:

```sh
gh attestation verify switch-popular.json -R JigSawFr/Atlas
```

## Website

Atlas's website, [atlas.boreale.dev](https://atlas.boreale.dev/?utm_source=github&utm_medium=readme), shows the project and an explorer of the data (the best known games, the trends, the games coming soon, each game's sheet), in fifteen languages. It is built from `site/` with a copy of the `data` branch, served with it under `data/` (`.github/workflows/site.yml`, after each run); see [`site/README.md`](site/README.md). The explorer's icons are [Lucide](https://lucide.dev)'s (ISC licence, `site/icons/LICENSE`).

## The sources

Each source is asked once a run, and what it answered is published as it
came, only the fields Atlas uses, under `sources/<source>/` on the
[`sources`](../../tree/sources) branch: the platforms' files are then made
from these, asking nothing more (`tools/collect.py`). They were on the `data`
branch until 2026-11-10 and left it because they weigh several hundred MB,
which kept jsDelivr from serving that branch: read them from GitHub, at
`https://raw.githubusercontent.com/JigSawFr/Atlas/sources/sources/<source>/<file>`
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
answer cannot hold the run. The requests say who asks (`Atlas/1.0 (https://github.com/JigSawFr/Atlas)`).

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

## Running it

```sh
# Each source, asked once: writes out/sources/<source>/ (fresh/: this run's sources one needs)
python3 tools/collect.py wikidata weekly out/ last/
python3 tools/collect.py titledb weekly out/ last/          # about 90 MB a region, some 10 s
python3 tools/collect.py steam-store weekly out/ last/ out/ # some 650 requests (some 8 minutes)
python3 tools/collect.py steamspy weekly out/ last/ out/    # some 250 requests (4 to 10 minutes)
python3 tools/collect.py steam-achievements weekly out/ last/ out/   # 400 requests the first time, some 100 a week after (a minute)
python3 tools/collect.py gog weekly out/ last/
python3 tools/collect.py msstore weekly out/ last/ out/
python3 tools/collect.py igdb weekly out/ last/ out/        # with IGDB_CLIENT_ID and IGDB_CLIENT_SECRET only
python3 tools/collect.py nlib-ctr weekly out/ last/         # the 3DS's titles not known yet (the first time some 25 minutes)
python3 tools/collect.py wikipedia weekly out/ last/ out/   # after the stores: their best known games' pages
python3 tools/collect.py wikidata daily out/ last/          # the pages of last/platforms/{switch,steam}/popular.json's best known
python3 tools/collect.py wikipedia daily out/ last/ out/
# Each platform's files from the sources (out/ this run's, else last/'s), asking nothing:
python3 tools/links.py out/ last/ out/          # out/links.json, out/platforms.json
python3 tools/build.py out/ last/ out/          # out/platforms/switch/*.json
python3 tools/steam.py out/ last/ out/          # out/platforms/steam/*.json
python3 tools/gog.py catalog out/ last/ out/    # out/platforms/gog/*.json
python3 tools/xbox.py catalog out/ last/ out/   # out/platforms/xbox/*.json
python3 tools/retro.py out/ last/ out/          # out/platforms/<machine>/*.json
python3 tools/n3ds.py out/ last/ out/           # out/platforms/3ds/*.json
python3 tools/playstation.py out/ last/ out/    # out/platforms/ps4/*.json, out/platforms/ps5/*.json
python3 tools/trends.py out/ last/ out/         # last/platforms/{switch,steam}/popular.json with today's trends
python3 -m unittest discover -s tests
```

`tools/common.py` holds what every tool shares: the requests, Wikidata's query
service, the guard and publishing a file (a platform's or a source's, cut in
parts when too large), reading the sources.

Python 3.12 or later, no package to install.

The explorer's script (`site/assets/`) has its own checks, which are the only
thing that installs packages (`package.json`; the site itself has no build
step): `npm ci`, then `npm run check` (syntax), `npm run lint` (ESLint),
`npm test` (Node tests in jsdom of the favourites, the shared list in the
address, the sort and the search: `tests/js/`) and, with the site built and
served (`python3 tools/build_site.py build <data>`, `python3 -m http.server -d
build 8000`), `SITE=http://localhost:8000 npm run smoke` (a browser, after
`npx playwright install chromium`).

## Licence

Atlas's code (`tools/`, `site/`, `tests/`, the workflows) is under the
[GNU Affero General Public License v3.0](LICENSE) (`AGPL-3.0-only`),
© 2026 JigSawFr. The licence covers the code, not the data: the files Atlas
collects and publishes come from Steam, IGDB, SteamSpy, Wikidata and the other
[sources](#the-sources) above and stay under each source's own terms, which
`index.json` and each file's `license` and `attribution` say. The site's
shared pages (`library/boreale-site`) are a separate project with its own
licence, and the explorer's icons are [Lucide](https://lucide.dev)'s (ISC,
`site/icons/LICENSE`).
