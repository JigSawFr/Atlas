# Security policy

## Reporting a vulnerability

Report privately through GitHub, from the repository's **Security** tab:
[Report a vulnerability](https://github.com/boreale-labs/Atlas/security/advisories/new).
That opens a private advisory visible only to you and the maintainer. Please do not open a
public issue.

Expect an acknowledgement within a few days. A confirmed report is fixed on `main`, and the
advisory is published once the fix is out.

Include, if you can: what a person gains, the file, workflow or page concerned, and the
smallest sequence of steps that shows it.

## Supported versions

Atlas is in early preview: the latest `main`, and the data it publishes on the `data`
branches. Fixes are not backported.

## What is in scope

- **The workflows** — a pull request, a branch or an issue running code with the repository's
  secrets or write access, or writing to the `data`, `data-stores` or `sources` branches
  (only the workflows write there).
- **The keys** — IGDB's or Steam's key reaching a log, a published file, a source answer or
  the site.
- **The published files** — a file of the `data` branches or of a release that does not come
  from this repository's workflows (the release files and the zip are attested:
  `gh attestation verify`).
- **The website and explorer** — script injection through a game's name or text, a shared
  list in the address, or the favourites kept in the browser.
- **The tools** — a source's answer making a tool read or write outside its folders.

## What is not

- **The sources' own data.** A wrong or missing field that Steam, IGDB, Wikidata or another
  source answered stays under that source's terms: open an issue to have Atlas filter it.
- **Heavy use of the CDN.** jsDelivr serves the files; its limits are its own.
