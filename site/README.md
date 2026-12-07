# Atlas's website

`https://atlas.boreale.dev/` (until its domain is set: `https://jigsawfr.github.io/Atlas/`; every link inside it is relative, so it works at both) hosts the project page and the explorer, in the fifteen languages of Boréale's sites.

## Build and checks

```sh
git submodule update --init               # library/boreale-site, what Boréale's sites share
git clone --depth 1 -b data https://github.com/boreale-labs/Atlas data   # the data branch
python3 tools/build_site.py build data    # the pages, data/ and x/ (some 80 MB)
python3 tools/check_site.py build         # links, catalogs, CSP, the explorer's shards, its size (Pages: 1 GB)
python3 -m http.server -d build           # then http://localhost:8000/
SITE_AXE=axe.min.js python3 library/boreale-site/tools/site_layout.py build --skip data --skip x   # phones to desktop, with axe (Playwright; site.yml's adds the explorer's views)
```

- `.github/workflows/site.yml` builds the site and publishes it to GitHub Pages after each successful `build` or `daily` run, at each push to main touching it, and on demand.

## Files

- `template.html` is every page's frame.
- `hero.html` is the top of the project page: its title beside a drawing of what the files hold (one made-up game tied across four stores by `links.json`, and this week's trending games, in HTML and inline SVG with the catalog's labels).
- `home.html` is the rest of the project page.
- `explore.html` is the explorer (`assets/explore.js`).
- `status.html` is the data's status (`status_body()` in `build_site.py`, from the data branch's `report.json` and `index.json`): each source's and platform's last day, marked late past its rhythm (2 days or 9) against the report's day, and by `assets/site.js` against today. A note appears when there is no report.
- Each `{{key}}` is a text of `i18n/<language>.json`. The explorer's texts are the catalog's `x_` keys, put in the page as JSON data.
- `build_site.py` publishes the data branch as it is under `data/`.
- `site_data.py` cuts the data for the explorer under `x/<platform>/`:
  - `lists.json`: the best known, the trending, the coming soon.
  - `names.json`: for the search.
  - `facets.json`: each facet (genre, mode, series, developer, publisher, theme, perspective, tag and year), with its values and their game counts. It feeds the filters' menus and weighs some 26 kB.
  - `browse/<page>.json`: every named game, best known first, 5 000 a page of some 380 kB, with the rows of the page that have each facet value. The explorer fetches the next page only when it needs more.
  - `u/<shard>.json` with `u/meta.json`: one sheet for each game on several of the platforms the data has, by its Wikidata item. It holds the platforms' figures side by side, the traits' union, the games alike and the other stores. A platform's own sheet says `unified`, and the explorer goes to it.
  - `g/<shard>.json`: each game's sheet, what every file says of it, its ids on the other stores.
- A sheet costs one small file. The explorer reads nothing else from anywhere.

## The explorer

### Views and addresses

`assets/explore.js` decides what is shown from the address:

- The lists: `#<platform>/popular`, `trending`, `upcoming`.
- The search.
- A game's sheet: `#<platform>/game/<id>`, or `#game/<Wikidata item>` for a game on several platforms.
- **Browse**: `#<platform>/browse?genres=…&tags=…&sort=critics`.

Browse works like this:

- The facet sections come from `facets.json`, the games from `browse/<page>.json`, a page at a time (the first one, then the next when the list wants more, 50 games at a time).
- Every value picked narrows the list: a game must have all of them.
- The counts follow the loaded pages, shown as `≥ n` while some are not in yet.
- The sorts other than the best known cover what is loaded, until "Load every game".
- The facets' values are Wikidata's and the stores' words, not translated.

### First page

- An address without a view (`#steam`, or none) opens rows of cards that scroll sideways: seen recently, trending, coming soon, the best known. Each row has "See all n" toward its list. `#platform/popular` and the others are as before.
- Coming soon is grouped by month, each game with how far away it is (`Intl.RelativeTimeFormat`).
- **More rows and close names** (`explore.js` `homeView()`, `near()`, `favoritesView()`; `tools/site_data.py` `by_release()`):
  - "Just out": `lists.json` `recent`, the games out in the last 60 days, the page showing the last 14.
  - "Your favorites, coming soon": the favorites found in the coming-soon list.
  - "On this day", asked after the page is up: `x/<platform>/days.json`, the 4 best known games released that day of the year before this year (Steam 69 kB, 28 kB gzipped).
  - A search with no match offers the names a slip away: every word within 1 or 2 letters of a word of the name (`x_near`).
- **Seen recently, help, export** (`explore.js` `noteRecent()`, `suggest()`, the `?` dialog, `favoritesView()`):
  - The last 12 sheets opened are kept in this browser (`atlas-recent`) and offered under the search box when it is focused and empty (`x_recent`).
  - `?` opens a dialog of the keys (`x_help_*`).
  - The favorites can be exported as a JSON file (`x_fav_export`; it carries `schema: 1`).
  - The screenshots' places shimmer until the pictures come.
  - From a list to a sheet, the picture pressed flies into the sheet's (View Transitions, `view-transition-name: game-pic`, only where the browser has them and motion is not reduced).
- **Since your last visit** (`atlas-visit`): per platform, the trending and just-out ids of the last day seen. The row holds those that are new since, so it is empty on a first visit.
- **A first page that stands out** (`explore.js` `hero()`, `confetti()`, `roulette()`; `site.css`, "The big picture of the first page"):
  - The first page opens on a large picture of the five trending games (the best known where fewer than three trend), one at a time. Each has its name, figures and a button to its sheet (`.stage`). The picture is Steam's wide library art, else the store header or cover. It is asked at the stage's width and never enlarged: a picture that comes back narrower than 70 % of that is shown at its own size over a blurred copy of itself (`.small`). It turns every 6.5 s unless the pointer or keyboard is on it, never with reduced motion.
  - The page behind it takes a blurred tint of that picture (`--amb`).
  - In a ranking in cards, the first card is drawn large and the first three ask a sharper picture (`data-o` on the tile's image keeps its origin).
  - Cards zoom their picture on hover. Cards and rows come in as they scroll (CSS scroll-driven animation, where the browser has it).
  - A favorite out today gets a line above the rows and a burst of paper, once a day (`atlas-confetti`).
  - "A random game" draws like a wheel: names go by, slower and slower, then the sheet opens (straight there with reduced motion).
- **Where the explorer opens** (`explore.js` `FIRST_VISIT`, `homeView()`; `site.css` `.platiles`; `site_data.py` `all_lists()`):
  - An empty address opens the first page of **all the platforms** (`#all/home`), always, whatever was visited before. `x/all/lists.json` is written by the build when there are two platforms or more, and flagged `_all` in the page. It holds the popular, trending, coming-soon and just-out lists of every platform in one. A game on several platforms appears once, on the better ranked platform's row, today's big platforms winning a tie. A row has its platform in front, and `explore.js` puts it on the row as `row.p`.
  - No platform is kept in the browser any more: `atlas-platform` was, and is removed on the first visit after this change. That line of `explore.js` goes after 2026-12-31.
  - The picker's first choice is "All platforms".
  - The other views (Browse, Stats, Play, Favorites…) need a platform. From `#all/…` they show the one last looked at (`lastReal`, else the first of `FIRST_VISIT` the data has: Steam, Switch, PS5, Xbox, GOG). A search from there covers all the platforms.
  - `check_site.py` checks that every row of `x/all/lists.json` has a platform with a folder and is there once.
  - A platform's first page has a row of tiles of the other platforms under its picture (today's big ones first, then by size, from `x/stats.json`; `x_home_platforms`), each to its own first page.

### Lists and rows

- **Rows, filters, keys** (`explore.js` `row()`, `drawActive()`; `site.css`):
  - A list's row has a small picture (`tile(…, thumb)`: Steam's header, else the drawn cover), its name and its figures side by side from 760px.
  - The values picked in Browse are chips above the list. Each is a link to the view without it (text `x_remove_filter`).
  - A value the data does not know says "No game found" rather than waiting for pages.
  - `/` goes to the search box and Escape empties it.
  - On a phone (under 700px), the platforms and the lists are one row each, scrolled sideways, the pressed one brought into view.
- **Cards** (`explore.js` `tile()`, `card()`; `site.css`):
  - A sheet's alike games and editions are cards with a picture.
  - A button at the end of the views (`#x-layout`, kept in the browser under `atlas-cards`) turns the lists, the browse view and the search into cards too.
  - A tile's picture is Steam's `header.jpg` by the app id (through `wsrv.nl`) for Steam games. The other platforms' rows end with the name of one (`site_data.py` `picture()`): `s<app>` Steam's header of the same game, by `links.json` or the game's own Steam app; `i<id>` IGDB's cover, its top kept; and in the three lists only `g<name>` GOG's own cover, whose names would make a page of the browse index half again as heavy. The sheets' alike games carry the short ones too. Else a cover drawn by the page.
  - **No sheet is fetched for a tile.** A shard of sheets is some 160 kB and a page of 50 games would touch dozens.
  - Measured on the 2026-11-07 data: the browse pages 12 % heavier for the Switch, Xbox and PlayStation 4, GOG's `lists.json` 16 to 41 kB. 161 of the Switch's 200 best known games have a picture, 175 of Xbox's, all of GOG's.
  - Texts `x_as_cards`, `x_as_list`: machine-translated, not proofread.
- **The "By platform" tiles, 2026-11-10** (`explore.js` `platformTiles()`, `dayOn()`, `joinedPlay()`, `LAUNCH`; `site.css`):
  - The tiles are oldest release first. The platform's name is the title, its date a line under it.
  - Wikidata gives one first date for every machine when it names none, so a date **before the platform's launch** is the game's. It is left off the tile, the order, the "First" chip and the dates line (`LAUNCH`).
  - "First" appears only when one platform alone has the earliest date. A tie says nothing. The other dates say "N after <first platform>".
  - The best known platform says "★ Best known". The store's link says "Store ↗"; the arrow at the foot is the whole tile's link.
  - A tile without reviews shows the players' rating (IGDB, 20 ratings or more).
  - The legend "Renown / 100" is under the title.
  - PlayStation 4 and 5 with the same date and score are one tile ("PlayStation 4 · 5").
  - The Xbox store's name is in the page's language (`x_xbox_store`, in `_names`).
  - The sheet's bar of sections scrolls its current tab by the nav's own offset. `offsetLeft` is the bar's, which is fixed, and it hid the first tab behind the title.
- **Tiles in detail** (`explore.js` `platformTiles()`, `card()`, `sharedLine()`; `tools/site_data.py` `shared_traits()`; `site.css`):
  - A platform's tile has a small ring for its renown (`miniRing()`), its release with how long after the first it came ("+10 months", `gap()`, in the visitor's language by `Intl.NumberFormat` units; "First" on the earliest when the dates differ).
  - A star marks the one the game is best known on.
  - Game Pass and Steam Deck (verified or playable) chips.
  - A link to its store (`↗`). Steam and Xbox: their ids are the stores'. GOG's are numbers and PlayStation's Wikidata items, with no page to name.
  - A card of an alike game says **how alike** (`x_alike_pct`: the figure was always the similarity, not the renown the tooltip said).
  - It shows up to three notions the two games have in common, the rarest first. The build adds them to each alike row as `"<letter>:<key>"`, in `[id, name, similarity, picture, shared]`, the empty tail left out. Sheets are 8 to 13 % heavier: Switch 7.0 to 7.6 MB, Steam 69 to 77 MB, `u/` 23 to 26 MB.
  - On a sheet of several platforms, the card shows the platform of a game that is on one only.
  - On a phone, the long rows of cards (alike games, best rated, gems) scroll sideways.
  - On a fine pointer that hovers, a card and a tile lean toward the pointer and catch a glint (custom properties `--rx --ry --mx --my` set by script, none with reduced motion).
  - New texts: `x_best_platform`, `x_later`, `x_first`, `x_alike_pct`, `x_open_store`, `x_in_common`. Machine-translated, not proofread.
- **Interest** (`views` on a platform's sheet, from `tools/trends.py`'s `curves()`):
  - For the 400 best known Switch and Steam games, a curve of the Wikipedia views a week over the last 13 weeks (the pages of all 8 languages added up, from `sources/wikipedia/daily.json`).
  - It is drawn as an SVG with a text for screen readers.
  - A game read fewer than 100 times in all, or with less than 4 weeks of views, has none.

### Search

- **Comfort** (`explore.js` `placeholders()`, `suggest()`):
  - The search shows up to six **suggestions** under the box: names beginning like the text, then names containing it. Arrows and Enter pick; Escape closes (`role="combobox"`).
  - In a list, the arrows move from one game to the next (up and down by line, left and right too in cards). Up from the first goes back to the search.
  - A list being read shows grey **placeholders** after 150 ms.
  - A search or a Browse that finds nothing shows a box with the next step: clear filters, search every platform, browse with filters.
- **Search over every platform** (`explore.js`): the "All platforms" button next to the search box (`#all/search/<words>`) asks every platform's names list (`x/<platform>/names.json`, about 5 MB for the 45, only when asked). It lists the best known matches first, 200 at most, each with its platform. A game on several platforms appears once for each.
- The search finds an edition by its name and opens its game (`names.json` rows point at the game).
- **Ctrl+K** (`explore.js` `openPalette()`): opens a box to jump to a view, a platform or a game of the platform being looked at (names.json, 6 at most). Arrows and Enter; Escape closes.

### Controls and lists

- **The controls** (`site/explore.html`, `explore.js` `buildFacets()`, `browseUi()`, the picker's and the filters' panel code; `site.css`, "The explorer's controls"; `build_site.py` `platform_picker()`):
  - One line holds the **platform picker**: a button with the platform's name and colour. Its panel groups the stores and consoles, then the old machines by maker (`MAKERS`), each with its game count and a box to find one. So there is no list of machines apart.
  - The same line holds the **search**. `/` focuses it. "All platforms" is the scope, pressed while the search covers every platform, pressed again to go back.
  - The lists are **tabs** under them (Favorites with its count).
  - In Browse, the **filters stand in a column** beside the games, sticky from 900px. A facet is a folded section (the first, Genres, is open) with the count of what is picked, its first 6 values, and a "See all n" with a box to find one when it has more than 8.
  - Under 900px the column is a panel rising from the bottom, opened by a "Filters · n" button and closed by its X, the scrim, Escape or "Show n games".
  - Above the games: the count, the values picked as chips (with "Clear filters"), the sort, the cards or rows toggle, and a menu (random game, save this view, load every game).
  - What the counts cover is small print under the list. How much was read is no longer shown.
  - The filters' counts already follow the other filters ticked, and values that would give nothing are greyed.
  - Under 900px, once the controls are scrolled away, a thin bar (`#x-mini`) keeps the platform, the search and the filters at hand. The first two take the page back to the top.
  - The platform last visited is kept in this browser (`atlas-platform`) and opens an empty address. (See "Where the explorer opens": this is removed.)
  - Texts `x_suggestions`, `x_empty_*`, `x_plat_*`, `x_show_n`, `x_more_options`, `x_see_all`, `x_see_less`: machine-translated, not proofread. `x_machine` and `x_machine_pick` are gone with the select they labelled.
  - The class names carry no clash with the sheet's: `.topline`, `.side`, `.note` are the sheet's, the controls' are `xc-*`.
- **Saved views** (`explore.js`): "Save this view" names the browse view's filters and sort and keeps them in this browser (`localStorage` key `atlas-views`, 50 at most, a link each with a remove button). Nothing is sent anywhere, and without storage the button keeps nothing.
- **The podium**: in a list that ranks (best known, trending, Browse sorted by renown, Atlas score, trend or critics; not by name or year, nor Coming soon, nor a search), `explore.js` `show()` puts `.podium` on the list. `site.css` gives the first three a trophy in gold, silver and bronze (in the rank's place on a row, on the picture's corner on a card) and a tinted outline. No icon is added to the page: the trophy is a mask in the stylesheet. The podium comes in with a short rise, not when motion is reduced.
- **A phone's list**: a row's picture is its backdrop, blurred under a shade that darkens toward the rank and the name, and the figures fit on one line (under 700px). The picture's column goes to the text.
- **The cards of a list** are all one size (`.results.cards`): one picture ratio, the name on two lines whose room is kept, the figures on two rows pinned to the bottom (renown and trend, then critics and year), each in its own place whatever the game lacks.
- **A row's figures** say what they are: the renown bar, the trend as an arrow, the critics' average as a badge coloured by its value.

### Sheets

#### The head

- **The head of a sheet** (`explore.js` `backdrop()`, `ring()`; `site.css`):
  - A wide picture fades into the page behind it. It is Steam's `library_hero.jpg` by its fixed name, else the landscape cover, else the vertical cover blurred. The first that loads wins; an `error` goes to the next; none leaves the drawn cover.
  - The vertical cover overlaps it.
  - Steam's `logo.png` replaces the visible title when it loads. The `h2` stays for screen readers.
  - The scores are rings. A sheet's rings say what each measures in their tooltip (`title`: `x_score_help`, `x_critics_help`…). Nothing opens on a press.
  - No new request host: all through `wsrv.nl`, no new text.
  - **Not tried against the real stores**: the fixed names are Steam's convention for games that have them. See "Not tried yet".
- The head has a line under the title (genres, studio, year: `.tagline`), the figures in an even row, and the Atlas score's recipe as a quiet link that opens its table.
- The head's rings are the renown, the critics, the players' rating (IGDB, from 20 ratings), and each store's share of good reviews. Their counts stay in the figures under them. Help texts `x_players_help`, `x_store_help`.
- Under the title, a sheet of several platforms has no platform badges (the tiles are those) and no line at all. One platform keeps its badge and id.
- The Wikidata item is among the links ("Wikidata · Q…"), not in the head.
- A sheet of several platforms takes a soft colour of its own from the game's id (`.sheet.tinted`).
- A sheet takes a glow from its picture (`.moody`, `--mood`). The picture is asked at 32 x 18 through wsrv.nl with its CORS header, its pixels averaged with the vivid ones counting most. A grey or unreadable picture changes nothing.
- The picture behind the head slides and fades as the page scrolls (`--par`, set by a passive scroll handler). The rings' figures climb to their value and the interest curve draws itself (not with reduced motion).

#### The body

- **The sheet's body** (`explore.js` `renderSheet()`; `site.css`):
  - From 1000px, two columns: the story on the left (screenshots, traits, Wikipedia text, views curve, alike games, editions), and, sticky, the facts on the right (technical details, platforms, team, links, other stores).
  - Below 1000px, one column in the same order.
  - On a wide screen, the screenshots are the first large and up to four beside it. The last says how many more there are (`data-more`). On a phone, a strip.
  - The facts' column stays in view only when it fits the window (`fitSide()`); else it scrolls with the page.
  - A store's reviews show their share of good ones large, in the rings' colours, and how many there are under it (`x_review_count`, not proofread in the 13 languages other than English and French).
  - The platforms' badges and the "By platform" rows open each platform's own sheet. The alike games leave out the game itself.
  - A screenshot opens in a `<dialog>`: its place among them ("3 / 6"), and the next one fetched ahead (`openViewer()`). Arrows, Escape, swipe; the large picture is fetched only then. A middle or Ctrl click still opens it in a tab.
  - Texts `x_close`, `x_prev`, `x_next`: **machine-translated, not proofread**.
- **The content of a sheet**:
  - The traits fall in two groups: what the game is, then series and studios, with a rule between.
  - The awards wear a trophy and fold after four behind "See all n".
  - The interest curve marks its peak and its latest week, and reads the week under the pointer (`x_views_peak`, `x_views_ago`).
  - The links are named for what they are ("Wikidata", "Trailer" `x_trailer`).
  - The release timeline appears only when the dates are more than 14 days apart (the tiles already say "+1 day").
- **Editions** (`tools/editions.py` `by_name()`, `tools/site_data.py` `edition_map()`, `alike()`):
  - A game's other editions ("X - Gold Edition", "X Deluxe", a season pass) are one game with it.
  - Titledb's mapping (the Switch) and, on every platform, a name that is another's plus edition words from a company they share (a developer or a publisher), give `edition -> game`.
  - The game is the one with no edition word in its name. A plain name is never an edition (two "Resident Evil 4" are two games). An edition with no such game stays apart.
  - Editions are out of the lists, the browse view, the figures, the alike lists (an edition becomes its game, the game itself and its own editions are dropped, once each) and the series strip.
  - The game's sheet lists them (`editions`). An edition's sheet says it is one (`edition_of`) and is not part of the sheet of all platforms.
  - Steam is the least covered: 25 here, since its editions often come from another publisher. Real DLC is not in the data.
- **Entry points** (`explore.js`): each genre, theme, mode, perspective, style, mood, gameplay, content, access, series, developer and publisher chip on a sheet links to the sheet's platform browse view, filtered by it (`#<platform>/browse?developers=<value>`). That is a studio's, a series' or a genre's page. A value too rare for the platform's facets (`FACET_MIN`) shows no game there. A search across all platforms at once is not done: each platform has its own list of names.
- **Moving about a sheet** (`explore.js` `sectionBar()`, `distribution()`; `site.css`):
  - Once the head has left the window, a bar slides in with the game, its score, and one button per section. The one in view is marked (`aria-current`). The buttons are not links: the address belongs to the router. The bar is inert while hidden, and has no animation with reduced motion.
  - Each notion's chip says how many games of the platform have it (`x/<platform>/facets.json`, the browse view's own, asked after the sheet is drawn; `x_trait_count` as its tooltip).
  - Under the rank chips, a small histogram puts the score among the platform's: the 101 cut points of `stats.json`'s `renown.q`, in bands of 5, one line for the game. It is linear, because the skew (most games are little known) is the point. The sentence under it is its text.
  - New texts: `x_sections`, `x_trait_count`, `x_dist_title`, `x_dist_help`. Machine-translated, not proofread.
- **Where it is read** (`tools/site_data.py` `reach_of()`, from `platforms/<platform>/reach.json`; `explore.js`):
  - A sheet's `reach` is `[[language, percent], …]`: its six first languages by share of its Wikipedia pages' views. It is drawn as bars, with the visitor's own language marked.
  - The shares say where a game is read, not a rank among a language's games (the data has none).
  - Each language also has its **rank** among the platform's best known games read in it ("No. 3 of 310": `reach.json`'s `ranks` and `counts`).
  - When it differs much, a **ratio**: ▲ ×1.6 is its share of the game's views against the language's share of all of them (`base`); ▼ ×0.7 is below. The game is read more or less there than games are. That is how "more popular in French than in English" shows.
- **What Wikidata says** (`tools/wdfacts.py`, from `sources/wikidata/facts-*.json`):
  - Background: where and when it is set (P840 and P2408); the work it is based on (P144); the copies sold (P2664), the most any source says and only when believable. It appears in a "Background" section.
  - A game's official site; age ratings (the stores' first, Wikidata's for the systems they do not give).
  - Director, composer and screenwriter (three at most each); engine; PCGamingWiki page; trailers on YouTube (three at most).
  - The sheet draws them as *Credits*, *Engine* and *Links*. The links are outgoing (`noreferrer`).
  - No player is embedded, so the visitor does not contact YouTube until they click. The trailer is covered under "Privacy and the trailer".
  - One query for each property or group, so a failed one costs only its own file. The facts are the game's, the same on each platform (`wd`, once on a sheet of all its platforms).
- **About** (`wd.about`, from `tools/extracts.py`): the first few hundred characters of the game's Wikipedia page (Wikipedia's summary service), in the visitor's language when it is English or French, else English. It is Wikipedia's text, CC BY-SA 4.0: the sheet says so and links the page. It is the only description on a sheet: the stores' are not kept.
- **Awards** (`wd.awards`, from Wikidata's P166 through `tools/wdfacts.py`'s `awards_query()`): the awards a game won whose name says game of the year or best game, the newest first, 6 at most, with their year when Wikidata gives it. The query chooses the awards by name before joining anything, which is what makes it light enough (the earlier try over every award was too heavy). It was written without access to the service: see "Not tried yet".
- **Technical details** (`tools/tech.py`, from the stores' own sources in `sources/`, which `site_data.py` reads: `steam-store/apps`, `gog/catalog`, `msstore/products`):
  - Where a game runs; the Steam Deck's verdict; the most players (Microsoft).
  - What it offers: achievements, cloud saves, controller support, cross-play, Play Anywhere, 4K, HDR, 60 fps…
  - Its accessibility options: Steam's categories 13 and 64 to 79 (`STEAM_ACCESS`). The page's words are Steam's own, in its 14 languages, written once into the catalogs (`x_access_*`). Categories 80 to 82 have no words in Steam's list yet.
  - Its languages and voices: Steam's language numbers as BCP 47 codes, the Switch's two `zh` as `zh-Hans` and `zh-Hant`. The page writes their names with `Intl.DisplayNames`, puts the visitor's own language first and marks it (`ownLanguage()`, the same rule as `tech.matches()`).
  - Its age ratings (PEGI, ESRB, USK, CERO).
  - The *names* of its pictures (`img`: `h` horizontal, `v` vertical, `t` thumbnail, `s` screenshots), which the page does not draw yet.
  - Each store's words become one set (Steam's category numbers, GOG's slugs, Microsoft's capability names). A key is left out when the store says nothing. The sheet of a game on several platforms keeps each one's.
  - On a sheet of all its platforms, the first row is "On PC", with the PC's systems only. "Runs on Windows" read as if the consoles were out.
- **Figures** (`#<platform>/stats`; `site_data.py` `stats()`, `explore.js` `statsView()`; `site.css`):
  - Condensed at the build into `x/<platform>/stats.json` (some 3 kB) and `x/stats.json` (every platform's headline figures, 1.5 kB). The page reads two small files.
  - Content: the named games; the critics' average and median and their spread in tens; the share with a critics' score; the renown's average and its 101 quantiles; the releases of the last 30 years with their critics' average; the 12 most common genres; studios and publishers (3 rated games at least) with theirs; the modes; the best rated (the best known quarter's, by renown: a score from a handful of critics is noise among the unknown); the hidden gems (85 or more, renown between its first quartile and its median).
  - Drawn in one hue, Boréale's ice, one measure a chart: headline numbers that count up, columns with a tooltip and a table under them (`<details>`), horizontal bars that link to the browse view filtered, cards.
  - A sheet says where its game stands on its best known platform (`x_rank`, from the quantiles; `x_vs_above`/`x_vs_below`, against the critics' average), asked after the sheet is drawn.
  - 22 texts (`x_stats`, `x_st_*`, `x_rank`, `x_vs_*`): machine-translated, not proofread.
- **Timeline and map on the stats page** (`explore.js` `statsView()`; `tools/site_data.py` `stats()`; `site.css`, "The stats page: a timeline"):
  - `x/<platform>/stats.json` gains `by_year`: for each of the latest 30 years, its 3 best known games, `[id, name, renown, picture]`. About 3 kB.
  - It is drawn as a track to scroll sideways, a column a year, newest first (`x_st_timeline`).
  - The most common genres are also drawn as a map of bubbles, whose area follows their number of games. Each opens the genre in Browse (`x_st_map`).
  - New texts: machine-translated, not proofread.
- **A sheet on a phone** (`site.css` under 600px; `explore.js` `scrollFades()`, `sectionBar()`):
  - The rings stand in one card of equal columns, each ring above its short label.
  - The traits put the label above its row. The chips sit on one line that scrolls sideways, with a fade (`.fade-l`, `.fade-r`, set by `scrollFades()`) on the edge that has more.
  - The sheet's sections stand as a row of pills under the head from the start (`.jump`, the same buttons as the bar that comes in once the head is gone).
  - The reviews of all the stores: the share of good ones large, the count beside the word, and a thin bar (`x_pooled_label`, `x_pooled_value`, which no longer carries the share).
- **The dock** (`explore.js`; `site.css`): on a sheet, the way back to the list (`.back.fab`, bottom left), the steps through it (`.pager.fab`, a pill at the bottom, centred) and the heart (`.fav.fab`, bottom right) float over the sheet, outside the head (its entrance animation would be their frame), in one `.dock`.
  - Under 700px the dock is a bar at the foot of the window (above the home indicator), with a search too (`.find`). The page's title and the search box fold away on a sheet until that search brings the box back (`x-sheet-find` on the body).
  - Under 600px the sheet spans the window (no frame). Its figures are lines (a label, its value), each trait keeps its label beside its chips, and the links are two a row. A sheet's page leaves less room above it and before the footer (`--footer-gap`).
  - The bar of sections' tabs are 44 px high on a phone; the chips 32 px with a touch screen.
  - The head's line keeps only the chip back to the overall sheet and the store button. It is not there when neither exists.
- **A sheet of several platforms stands among all of them, 2026-11-11** (`explore.js` `renderSheet()`, `distribution()`; `tools/site_data.py` `overall()`, `x/all/stats.json`):
  - "Better known than N % of all games", the critics' gap and the chart compare with **every game of every platform, each once**. A game's renown is the best of its platforms, its critics' score their mean, not the platform where it is best known.
  - A game on one platform stands among its platform's (`x/<platform>/stats.json`).
  - Its renown line is the best of its platforms. The mean of them was pulled down by a platform where it is little known.
  - "Release" and the year under the title skip a date from before the platform existed.
- **One sheet a game, 2026-11-11** (`explore.js` `game()`, `renderSheet()`, `platformTiles()`):
  - A game on several platforms has one sheet, `#game/<Wikidata item>`. The address of one of its platforms' (`#switch/game/<id>`, a list's row, a share page) goes to it (replaced).
  - No page of a platform alone is reachable: `?alone` is gone, and the tiles are cards, not links.
  - What was only on those pages is on the sheet: the technical sheet (where it runs, Steam Deck, players, features, accessibility, ages, languages and voices of all the platforms together), the Steam figures, where the game stands among its best platform's games, and the traits' counts.
  - What stays a platform's own is on its tile: reviews, release and its gap, Game Pass, Steam Deck, store.
  - A game with no link to another platform has the sheet of its platform, as before (`m.unified` empty).
  - The browse lists stay a platform's: a row opens the game's sheet.
- **A sheet's views, 2026-11-11** (`explore.js` `unified()`, `renderSheet()` `views`; `site.css` `.viewswitch`): on a game of several platforms, a row of buttons under the head, "All · Steam · Switch…", passes from the game as a whole to what one platform says of it (`#game/<item>?p=<platform>`): its own reviews as rings, its trend, its release, its languages and options, its standing among its platform's games. It is the same sheet drawn with that platform's entry alone: no other page. A button replaces the address (the way back leaves the sheet in one step) and keeps the scroll. It is a link all the same (new tab, sharing).
- **The game's sheet and a platform's** (`explore.js` `renderSheet()` `multi`, `atlasScore()`, `recipe()`):
  - A game on several platforms has a sheet of the whole (`#game/<Wikidata item>`). It holds what they share (pictures, traits, text, team, links, the tiles and the release axis) and what is worked out across them: an **Atlas score**, the stores' reviews pooled, how many platforms, the renown on average.
  - What belongs to one platform lives on that platform's own sheet (`#<platform>/game/<id>?alone`, reached from its tile, with a chip back to the whole): its store's reviews and figures, its rank among its games and where the score falls, the counts on notions, the technical details, Game Pass and Steam Deck, a link to its store. The sheet takes the platform's colour and a watermark, as its tile does.
  - **Atlas score** = the mean of four signals, each 0 to 100, weighted then renormalised over those that exist (at least one of the first three is needed):
    - critics, 35 % (mean of the platforms' scores);
    - store reviews, 30 % × n / (n + 100) (positive shares pooled by review count, pulled toward 70 as if 40 reviews at 70 had been added);
    - players, 15 % × n / (n + 30) (IGDB's rating from 20 ratings, 30 at 70 added);
    - reach, 20 % (square root of the best renown, back on 100).
  - The sheet shows the table. It is worked out in the browser from the sheet's own figures, so a list cannot sort on it yet.
  - New texts: `x_atlas_score`, `x_atlas_help`, `x_atlas_how`, `x_atlas_note`, `x_sig_store`, `x_sig_reach`, `x_signal`, `x_value`, `x_weight`, `x_pooled_label`, `x_pooled_value`, `x_score_avg`, `x_global_sheet`. Machine-translated, not proofread.
- **Share and cards**: a round button beside the heart (`share()`, `x_share`, `x_link_copied`, the Lucide `share-2` icon) opens the system's sheet where there is one, and else copies the address. A row of cards that scrolls sideways fades at its edge on a phone.
- **Sheet compare and favorites** (see "Favorites, compare and shared lists" below): a heart on a sheet keeps the game in favorites; a compare button sits among the round ones.
- **More on a sheet** (`explore.js` `timeline()`, `pager()`, `heart()`, `favoritesView()`, `compareView()`; `tools/site_data.py` `families()`):
  - A game on several platforms with different release dates gets one axis: a row a platform, a dot where its date falls, the date as text.
  - The build adds `family` to the sheet of a game whose first series has other named games (`[series, [[id, name, release, picture], …]]`, 12 at most, the game itself kept). None for a "series" of more than 30 games: on Steam those are publishers' and stores' labels. It weighs about 7 MB over the site (253 to 260 MB).
  - The sections' entrance is the class `unveil`. `reveal` is the shared base's, which hides every `.card` under it until its own script adds `in`.
  - Texts `x_timeline`, `x_prev`, `x_next`: machine-translated, not proofread.
- **Pager** (`explore.js` `pager()`): a row clicked in a list remembers the list in `sessionStorage` (`atlas-trail`: its address, scroll, how many rows, its games in order, 400 at most). The sheet shows `‹ n / N ›`, and the left and right arrows step through it. The back link brings the list back scrolled and as long as it was.
- **Pictures on the sheet**: see "Pictures" below.

#### The sheet's chrome on a phone and at the top

- **A phone's chrome** (`site.css`, "The explorer on a phone"; `explore.js` `toTopBtn`): under 700px the page header is one slim row on the explorer's pages. The lede under the title goes, and the page's nav goes while a sheet is read: the round arrow goes back. Under 600px a sheet's head has less room above the cover, and its rings set the figure beside its label.
- A round arrow (`.totop`, text `x_to_top`, machine-translated, not proofread, in the 15 languages) appears above the bottom bar once a screen has been scrolled, and goes back to the top (not animated with reduced motion). It is hidden from 700px.
- **On a sheet, the page's heading folds** to its eyebrow and a short title (`x-on-sheet` on `body`). The tabs are hidden (the round arrow goes back). Under 900px the picker and the search scope go too, leaving the search.
- **Help and folds**: Browse's facet menus fold under one "Filters" summary that counts the values picked. They are open on a wide screen and folded on a phone at first.

### Favorites, compare and shared lists

- **Favorites** (`localStorage`, `atlas-favs`, 60 at most, `<platform>/<id>` or `u/<Wikidata item>` and a name; this browser only, nothing sent): a heart on a sheet adds or removes the game. `#<platform>/favorites` lists them.
- **Lists and the comparison** (`explore.js` `favoritesView()`, `compareView()`):
  - The favorites page has tabs: the first list, and up to 12 of the visitor's own (`atlas-lists`: names of 24 letters at most, this browser only).
  - A favorite carries the name of its list (`l`, none for the first). A menu on each row moves it. Deleting a list sends its games back to the first.
  - Export writes `list` on each game (same `schema: 1`, a field added). Import reads it and makes the lists it names.
  - Two or three games ticked open `#<platform>/compare?g=…`: a table, a game a column, the highest of each figure starred. In the comparison the cell with the highest figure, and the latest release, is tinted as well as starred (`td.win`).
  - New texts: `x_list_new`, `x_list_name`, `x_list_move`, `x_list_delete`. Machine-translated, not proofread.
- **Compare** (`localStorage`, `atlas-compare`, three at most, `<platform>/<id>` or `u/<Wikidata item>` and a name; this browser only): a compare button on a sheet (`comparer()`, `.cmp.fab`, the Lucide `git-compare-arrows` icon) adds or takes off the game, and shows how many are picked. From two, its message opens `#<platform>/compare?g=…`. The favorites page ticks the same games, and its boxes change that list. Texts `x_cmp_add`, `x_cmp_remove`, `x_cmp_added`, `x_cmp_removed`, `x_cmp_full`: machine-translated, not proofread.
- **Favorites: import, export, share as image**:
  - The favorites can be exported as a JSON file (`x_fav_export`; it carries `schema: 1`).
  - The favorites page imports a file saved by Export (`x_fav_import`). A `schema` higher than 1, or no `schema`, is refused. Keys and platforms it does not know are skipped.
  - "Share as image": a canvas of 1080 x 1350 with the five latest favorites. Covers are read through wsrv.nl's CORS header where the store has one, else a colour from the name. It is handed to the system's share sheet where it takes files, else downloaded as a PNG. Nothing leaves the page.
  - Texts `x_fav_import`, `x_fav_imported`, `x_fav_import_bad`, `x_fav_image*`: machine-translated, not proofread.
- **Shared lists** (`explore.js` `favoritesView()`, `homeView()`): "Share the list" puts the current list in the address (`#<platform>/favorites?share=<base64url of [[key, name], …]>`, 60 games at most; nothing is sent anywhere). Whoever opens it sees the games and can add them to their own favorites. A code that is not a list shows nothing. Texts `x_since`, `x_fav_share`, `x_fav_shared`, `x_fav_shared_add`: machine-translated, not proofread.
- **Favorite out today** (`atlas-confetti`): see "A first page that stands out".
- **Interface feedback** (`explore.js` `toast()`, `placeholders()`, the `.skip` link; `site.css`, "Interface"):
  - Adding or removing a favorite (the heart, or × on the favorites page) says so in a line at the foot of the window, with "Undo" (5 s; `x_fav_added`, `x_fav_removed`, `x_undo`). The heart pulses (not with reduced motion).
  - The stats and play pages hold their place with shimmering blocks while they load.
  - Focus is drawn in two tones (a white outline and a blue halo) so it reads on any picture.
  - "Skip to results" (`x_skip`) is the first stop of the explorer. It moves the focus to the status line, and does not touch the address, which is the router's.
  - New texts: machine-translated, not proofread.

### Play

**Play** (`explore.js` `playView()`, `duelBox()`, `quizBox()`, `favImage()`; `#<platform>/play`, `#x-play`):

- The *Duel* shows two of a platform's 200 best known games and keeps the choice (`atlas-duel`: per game its name, wins and duels, 200 games at most, this browser only). It builds a ranking of the ten best by win rate.
- The *Daily quiz* draws one game a day from the date and the platform, the same for everyone, no server. It shows a clue (genres, year, studio, publisher, first letter), and another after each wrong answer (5 at most; the 200 names are offered by a `datalist`). It keeps the result and the streak in `atlas-quiz`, and opens the sheet of the answer.
- New texts `x_play`, `x_duel*`, `x_quiz*`, `x_clue_*`: machine-translated, not proofread.

## Pictures

The names come from `tech.py`'s `img`. The explorer (`explore.js`) draws:

- **A cover**: the first store that has a landscape picture (Steam's header, GOG's cover, the Microsoft Store's hero art); else a vertical one (GOG's or Microsoft's poster, else IGDB's cover, which the consoles' games have too).
  - `igdb_cover`: the name of the picture on IGDB's image service, asked with the other IGDB fields and only the name kept.
  - `igdb_art`: IGDB's first artwork, asked with it and drawn at `t_1080p`. It is a last backdrop for the head of a sheet whose games no store has a wide picture for.
- **Screenshots**: a strip of up to 6 (the first store that has some), each linking to a larger one in a new tab (`noreferrer`).
- **The visitor's browser asks only `wsrv.nl`**: an open source image cache and resize service in the European Union, which asks the store, sends WebP of 8 to 20 kB back, and sends nothing about the visitor on.
  - The Content-Security-Policy's `img-src` is `'self' data: https://wsrv.nl`.
  - The images carry `referrerpolicy="no-referrer"`; the screenshots `loading="lazy"`.
  - wsrv.nl sees the visitor's address and the picture's. boreale.dev's privacy notice (`privacy_atlas`) says so, and has to be live before this is. See "Not tried yet".
  - If wsrv.nl goes, the pictures are drawn covers again, and `weserv/images` (BSD) can be hosted.
- **No picture is copied** into this repository, the `data` branch or the site: the stores' terms do not say we may, and the stores' own servers serve them.
- Where a game has none, or one does not load, the page draws a cover itself (a colour from its name, its first genre's icon). Nothing is asked.
- A store whose pictures are not on the list in `STORE_PICTURES`, and the games neither the stores' sources nor IGDB cover, have the drawn cover.
- Texts and the cover logic for cards: see "Cards" above.

## The taxonomy and the names

- **One name for one thing** (`tools/taxonomy.py`): each source has its own words for a game's kind (Wikidata's "role-playing video game", the Microsoft Store's "Role-playing (RPG)", Steam's tag "RPG").
  - `site_data.py` ties them to one *notion* (114 of them, with the words the sources use for each; 564 words), whatever kind the source filed the game under. For example, Steam's tag "Singleplayer" is a mode, IGDB's theme "Action" a genre, and Steam's tag "Pixel Graphics" a visual style.
  - The notion kinds: *genres* (with their parents: a platformer is also an action game in the filters, though not on the sheet), *themes*, *modes*, *perspectives*, and what the players' tags say, in *styles* (visual), *moods*, *gameplay*, *content* and *access* (indie, free to play, early access).
  - A word followed by "video game" or "game" is the word without it.
  - Each notion has its name in every language (`x_<letter>_<key>`: g genres, t themes, m modes, p perspectives, y styles, o moods, h gameplay, c content, a access) and its icon (Lucide's, `site/icons/`, drawn from a sprite the explorer's page holds: `i-<letter>-<key>`, and `i-k-<kind>` for the kinds of facets).
  - What no notion names stays as the sources wrote it, tidied (a capital, no "video game").
  - Studios and publishers are one by their name without its legal words ("Nintendo Co., Ltd.", "NINTENDO" and "Nintendo"). Series and tags that differ only by case or signs are one, all in the spelling most games use.
  - Names lose the trademark signs and the stray spaces.
  - **To add a notion**: a line in `CONCEPTS` with its icon (copy it from Lucide into `site/icons/`) and its 15 names in the catalogs. `tests/test_taxonomy.py` checks all three.

## The header, the branding and the footer

- **The header**, as PlayGuard's: the home page's sections and the status as plain links, **Explore** lit by the aurora to the explorer, GitHub, then the languages. On a phone the links sit on a second row to scroll, Explore first.
- The header, the footer and the sky come from boreale-site (`Site.header()`, `Site.footer()`, `Site.sky()`, written by `build_site.py`). The home page has the aurora drawn by `chrome.js` behind its header and hero; the other pages a quieter sky.
- The name opens the menu of Boréale's sites (boreale-site's `Site.switcher()` and `sites.json`), a popover placed by its `boreale.js`.
- A link to another of them keeps the origin and carries `utm_source=atlas&utm_medium=nav` (`Site.links_out()`, over every page).
- Unlike Lantern's, it shows no versions: the build reads nothing from boreale.dev.
- **Branding**: the look is Boréale's (`branding/README.md` in boreale-labs/boreale), and so are the icons, the favicons and the preview image in `assets/`. They come from `branding/atlas/`, copied by its `tools/sync_branding.py`: change them there. The night, the aurora once at the top, Sora, Figtree and JetBrains Mono are served with the site.
- What Boréale's sites share is [boreale-site](https://github.com/boreale-labs/boreale-site), the submodule `library/boreale-site`: the fonts; the marks (`marks/atlas.svg` is Atlas's: the frame in the aurora's colours, a folded map and the pole star in snow); `boreale.css` and `boreale.js` (the colours, the language menu and the menu of Boréale's sites); `chrome.css` and `chrome.js` (the page chrome: sky and aurora, header, sections, buttons, cards, band, footer); `lang.js`; `umami.js`; and the texts of the two menus. They are copied into `assets/` at the build (`boreale.copy_assets()`).
- `social-preview.html` is the source of `assets/social-preview.png`, taken with Chromium at 1280 × 640.

## Privacy, security and the audience

- **Content-Security-Policy**: it allows nothing but the site itself.
  - No inline script (the explorer's texts are `application/json` data), no style attribute, no font or script from elsewhere.
  - The one address a page may send to is Umami's (`connect-src`).
  - The one frame it allows is YouTube's privacy-enhanced player (`frame-src https://www.youtube-nocookie.com`).
- **Privacy and the trailer** (`trailerPlayer()`, `.trailer`, texts `x_trailer_play`, `x_trailer_note`):
  - A sheet with a trailer (`wd.yt`) draws a button. Nothing is asked of YouTube until it is pressed.
  - Then a sandboxed frame plays the first trailer, in the main column right after the screenshots. The others stay links under Links.
  - The frame has `referrerpolicy="strict-origin"`: YouTube's player refuses to start without a referrer ("error 153"), so it is told the site's address, never the page's.
  - YouTube sees the visitor's address, and that the video plays from atlas.boreale.dev, at that moment. The note under the button says so, and boreale.dev's privacy notice (`privacy_atlas`) has to say it before this is live (maintainer's decision of 2026-11-13). See "Not tried yet".
- **The audience**, counted by Umami Cloud (<https://cloud.umami.is>):
  - `assets/umami.js` (boreale-site's copy) is its tracker, served with the site. It sends each page seen to `gateway.umami.is`, without cookie, and only from the site's own address (`SITE_URL`'s, not a local copy).
  - Its site in Umami (boreale-site's `UMAMI_WEBSITE`) is Boréale's, shared with the other projects' sites. Umami's *Hostname* filter tells them apart.
  - The footer links to boreale.dev's privacy and legal notice, which says what it counts.

## Translations

- The page's texts are in fifteen languages (`i18n/`). The explorer's new texts are machine-translated and not proofread, in the 13 languages other than English and French, unless a line says otherwise.
- Every text marked "machine-translated, not proofread" above waits for a native reading before it is called done.

## Not tried yet

Things the build and the stores have not confirmed yet:

- **The head's fixed picture names** (`library_hero.jpg`, `logo.png`, Steam's convention for games that have them): not tried against the real stores.
- **IGDB's artwork field** (`igdb_art`, `artworks.image_id`): not tried against the real service until Monday's `build` (2026-12-07). If IGDB refuses the field, the batch fails, and the `igdb:` lines of the journal say so.
- **The awards query** (`awards_query()`): written without access to the service. The first `build` shows whether it answers.
- **The privacy notice** (`privacy_atlas`, boreale.dev): has to say that pictures come through wsrv.nl, and that the trailer plays from YouTube's player, before either is live.
- **The `atlas-platform` cleanup line** in `explore.js`: goes after 2026-12-31.
