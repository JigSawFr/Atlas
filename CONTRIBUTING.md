# Contributing to Atlas

Thanks for helping! For what Atlas publishes, see the [README](README.md); for what each page of the guide covers, [`docs/`](docs/). Everyone taking part follows the [code of conduct](CODE_OF_CONDUCT.md); a vulnerability goes through the [security policy](SECURITY.md), not an issue.

## No code needed

- **A wrong or missing game**: open an issue with the platform, the game's id and what the explorer shows against what the store says.
- **A translation fix** for the website, from a native speaker: the fifteen catalogs are in [`site/i18n/`](site/i18n/).
- **A source that fails** or a platform to add: say which, with an address that shows the data.

## In short

```sh
git clone --recursive https://github.com/boreale-labs/Atlas && cd Atlas
python3 -m unittest discover -s tests   # Python 3.12 or later, no package to install
ruff check .                            # the F and E9 rules of ruff.toml
npm ci && npm run check && npm run lint && npm test   # the explorer's script only
```

Then a pull request with a conventional title and a scope (`feat(platforms): …`, `fix(links): …`), squash-merged; the [template](.github/pull_request_template.md) has the checklist. Every command and the order to run a chain by hand are in [Running it](docs/running.md).

## Good to know

- **Formats** — every data file carries an integer `schema`. A new field keeps it; a field that changes meaning bumps it, and the reader skips what it does not know. A new field is also in `tools/schemas.py` and in [the data files](docs/data-files.md).
- **The `data`, `data-stores` and `sources` branches** are written by the workflows only: never commit to them by hand.
- **Keys** (IGDB, Steam) live in the repository's secrets, never in a file; none is required to run or test.
- **Tests** — `tools/<name>.py` has its `tests/test_<name>.py`. A change to the site also runs `tools/check_site.py` (see [`site/README.md`](site/README.md)).
- **Examples and tests** use games and names that are made up.
