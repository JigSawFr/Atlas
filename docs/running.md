# Running it

The commands, in order, and the checks to run before a pull request. Back to the [README](../README.md).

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

