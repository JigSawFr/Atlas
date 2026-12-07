"""What every platform's build shares: asking a service for JSON (fetch) and
Wikidata's query service (sparql), a score's log scale, and publishing a
data file (publish) with its guard: a file that has lost too many games
against the last run's (a source down, not the world changed) is not
published, the last run's is kept and said.
"""
import json
import math
import os
import random
import shutil
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

AGENT = "Atlas/1.0 (https://github.com/boreale-labs/Atlas)"
SPARQL = "https://query.wikidata.org/sparql"
MAX_WAIT = 1800        # seconds a rate-limited service is waited for, at most, in one go
WAIT_BUDGET = 2700     # seconds all a run's waits for one host come to, at most: past it the host's refusals are raised at once
GUARD_KEEP = 0.7       # a file with fewer games than this share of the last run's is not published
GUARD_FLOOR = 50       # games the last run's file had at least, for that to count
# The data files' schema (README): a new field keeps it, a field changing
# meaning moves it up. A file of another schema is read as no file at all.
SCHEMA = 1
# report.json's own (tools/report.py): 2 since 2026-10-30, when `priced` and
# `countries` went (a required field gone moves it up). Its one reader is
# the website's status page (tools/build_site.py), which reads no other.
REPORT_SCHEMA = 2
# The sources' files' schema: a new field keeps it, a field changing
# meaning moves it up; one of another schema is read as no file.
SOURCE_SCHEMA = 1
SOURCES = "sources"    # each source's answers, as collected (tools/collect.py)
SHARD_BYTES = 15_000_000   # a source file larger than this is cut in parts (jsDelivr serves 20 MB at most)


# What a request may not be answered for: refused (HTTPError, a URLError),
# the network (URLError, a timeout, a connection reset: OSError), an answer
# that is not JSON (ValueError).
NOT_READ = (urllib.error.URLError, OSError, ValueError)


def why(error):
    return f"refused ({error.code})" if isinstance(error, urllib.error.HTTPError) else f"not reached ({error})"


class Pacer:
    """Keeps a host's requests apart: at least `interval` seconds from the start of one to the start
    of the next (threads queue), and, for a service that counts the time its answers take (Wikidata's
    query service allows about as much compute as clock), at least `share` times the last answer's
    duration besides. `clock` and `sleep` are for the tests."""

    def __init__(self, interval, share=0.0, clock=time.monotonic, sleep=time.sleep):
        self.interval, self.share, self.clock, self.sleep = interval, share, clock, sleep
        self.lock = threading.Lock()
        self.ready = 0.0       # when the next request may start
        self.waited = 0.0      # seconds spent waiting for it

    def wait(self):
        with self.lock:
            delay = self.ready - self.clock()
            if delay > 0:
                self.sleep(delay)
                self.waited += delay
            self.ready = self.clock() + self.interval

    def done(self, started):
        with self.lock:
            took = self.clock() - started
            self.ready = max(self.ready, self.clock() + took * self.share)


# The services' manners, by host (a suffix): seconds between two requests, and the share of an answer's
# own time to wait besides. What each says: Wikidata's query service, a minute of compute for each minute
# (one query at a time, spaced by what it cost); QLever, the same courtesy; Steam's store API refuses
# a burst, SteamSpy answers a request a second; the others publish no limit, so a few a second.
PACING = {"query.wikidata.org": (5.0, 1.0), "qlever.dev": (5.0, 1.0), "api.steampowered.com": (0.4, 0.0),
          "steamspy.com": (1.05, 0.0), "catalog.gog.com": (0.25, 0.0), "displaycatalog.mp.microsoft.com": (0.2, 0.0),
          "catalog.gamepass.com": (0.2, 0.0), "api.nlib.cc": (0.25, 0.0), "wikimedia.org": (0.1, 0.0),
          "wikipedia.org": (0.1, 0.0)}
PACERS = {}
WAITED = {}            # host -> seconds waited for a refusal (429, 503…) so far in this run


def host_of(url):
    return urllib.parse.urlsplit(url).hostname or ""


def pacer_for(url):
    """The Pacer of the url's host (one for each, shared by the threads), None for a host with no manners listed."""
    host = host_of(url)
    for suffix, (interval, share) in PACING.items():
        if host == suffix or host.endswith("." + suffix):
            return PACERS.setdefault(suffix, Pacer(interval, share))
    return None


def retry_after(error, default):
    """Seconds a refusal says to wait (Retry-After as a number of seconds), else `default`."""
    try:
        return max(0, int(float(error.headers.get("Retry-After", ""))))
    except (TypeError, ValueError, AttributeError):
        return default


def fetch(url, tries=4, patient=True, timeout=120, data=None, headers=None):
    """`url`'s JSON answer; None for a 404. Requests to a host are spaced (PACING). A 429 waits as long as the
    service says, a minute at least (`patient`), or is raised at once; a 502, 503 or 504 waits what it says or
    a growing while with some jitter; all a run's waits for a host stop at WAIT_BUDGET, then its refusals are
    raised, so a service that will not answer cannot hold the run (the callers keep the last run's file).
    `data` (bytes) makes it a POST."""
    pacer = pacer_for(url)
    host = host_of(url)
    for attempt in range(tries):
        started = time.monotonic()
        if pacer:
            pacer.wait()
            started = time.monotonic()
        try:
            request = urllib.request.Request(url, data=data, headers={
                "User-Agent": AGENT, "Accept": "application/json", **(headers or {})})
            with urllib.request.urlopen(request, timeout=timeout) as r:
                body = r.read()
            if pacer:
                pacer.done(started)
            # Wikidata's labels may hold control characters, which strict JSON refuses.
            return json.loads(body, strict=False)
        except urllib.error.HTTPError as e:
            if pacer:
                pacer.done(started)
            if e.code == 404:
                return None
            if attempt == tries - 1 or (e.code == 429 and not patient):
                raise
            if e.code == 429:
                wait = max(retry_after(e, 60), 60) + 5
            elif e.code in (502, 503, 504):
                wait = min(retry_after(e, 2 ** attempt * 5), MAX_WAIT) + random.uniform(0, 1)
            else:
                time.sleep(2 ** attempt)
                continue
            if wait > MAX_WAIT or WAITED.get(host, 0) + wait > WAIT_BUDGET:
                raise
            WAITED[host] = WAITED.get(host, 0) + wait
            print(f"{url.split('?')[0]}: refused ({e.code}), again in {wait:.0f} s", file=sys.stderr)
            time.sleep(wait)
            continue
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            if pacer:
                pacer.done(started)
            if attempt == tries - 1:
                raise
        time.sleep(2 ** attempt)
    return None


def sparql(query):
    body = fetch(SPARQL + "?" + urllib.parse.urlencode({"query": query, "format": "json"}))
    return body["results"]["bindings"]


def scale(value, most):
    return math.log1p(value) / math.log1p(most) if most > 0 else 0.0


def write(path, payload):
    """`payload` as `path`, all or nothing: written beside it, then moved over
    it, so a run cut short (a killed job, a full disk) never leaves a half
    file where the last run's good one was."""
    tmp = f"{path}.tmp"
    try:
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
            f.write("\n")
        os.replace(tmp, path)
    except BaseException:
        try:
            os.remove(tmp)
        except OSError:
            pass
        raise
    print(f"{path}: {len(payload['games'])} games", file=sys.stderr)


def count_in(path):
    """How many games a data file has, None when there is no such file (or
    not one of ours, or of another schema)."""
    try:
        with open(path, encoding="utf-8") as f:
            body = json.load(f)
        if body.get("schema") != SCHEMA:
            return None
        games_of = body.get("games")
        return len(games_of) if isinstance(games_of, dict) else None
    except (OSError, ValueError, AttributeError):
        return None


def publish(out_dir, name, payload, previous_dir, report):
    """`payload` written as out_dir/name (name may be in a folder:
    steam/popular.json), unless it has lost too many games against the last
    run's (a source down, not the world changed): then the last run's file
    is kept, and said. Each file's line goes in `report`."""
    path = os.path.join(out_dir, name)
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    now = len(payload["games"])
    before = count_in(os.path.join(previous_dir, name)) if previous_dir else None
    kept = before is not None and before >= GUARD_FLOOR and now < before * GUARD_KEEP
    if kept:
        shutil.copyfile(os.path.join(previous_dir, name), path)
        print(f"::warning::{name}: {now} games against {before} last time, last run's file kept", file=sys.stderr)
        # For the run's alert (tools/alert.sh), when the workflow asks for one.
        if os.environ.get("ALERTS"):
            with open(os.environ["ALERTS"], "a", encoding="utf-8") as f:
                f.write(f"`{name}` came out with {now} games against {before} last time: the last run's file was kept.\n")
    else:
        write(path, payload)
    report.append((name, before, now, kept))
    return not kept


def summary(report, path=None):
    """The run's files against the last run's, as a Markdown table (for the workflow's summary)."""
    lines = ["| File | Last run | This run | Published |", "|---|---:|---:|---|"]
    for name, before, now, kept in report:
        change = "" if not before else f" ({(now - before) * 100 / before:+.0f} %)"
        lines.append(f"| `{name}` | {before if before is not None else '–'} | {now}{change} | "
                     f"{'no: last run kept' if kept else 'yes'} |")
    text = "\n".join(lines) + "\n"
    path = path or os.environ.get("GITHUB_STEP_SUMMARY")
    if path:
        with open(path, "a", encoding="utf-8") as f:
            f.write("### The data files\n\n" + text)
    return text


def previous_file(previous_dir, name):
    """The last run's file `name` (in previous_dir), {} when there is none
    (or it is of another schema)."""
    try:
        with open(os.path.join(previous_dir, name), encoding="utf-8") as f:
            body = json.load(f)
        return body if body.get("schema") == SCHEMA else {}
    except (OSError, ValueError, AttributeError, TypeError):
        return {}


def records_key(payload):
    """The key of a data file's records: "games" for a platform's, else a source's own."""
    for key in ("games", "rows", "pages", "items"):
        if key in payload:
            return key
    return None


def _parts(payload, key):
    """`payload` cut in parts of about SHARD_BYTES, each with every other field."""
    records = payload[key]
    items = list(records.items()) if isinstance(records, dict) else list(records)
    size = len(json.dumps(records, ensure_ascii=False, separators=(",", ":")).encode())
    count = max(1, -(-size // SHARD_BYTES))
    if count == 1:
        return [payload]
    step = -(-len(items) // count)
    chunks = [items[i:i + step] for i in range(0, len(items), step)]
    out = []
    for n, chunk in enumerate(chunks, 1):
        part = {k: v for k, v in payload.items() if k != key}
        part.update({"part": n, "parts": len(chunks), key: dict(chunk) if isinstance(records, dict) else chunk})
        out.append(part)
    return out


def read_records(directory, name):
    """The source file `name` (sources/<source>/<file>.json) in `directory`,
    its parts put together when it was cut (sources/<source>/<file>/1.json…);
    None when there is none, or it is of another schema (README)."""
    whole = _read_records(directory, name)
    return whole if isinstance(whole, dict) and whole.get("schema") == SOURCE_SCHEMA else None


def _read_records(directory, name):
    path = os.path.join(directory, name)
    try:
        with open(path, encoding="utf-8") as f:
            whole = json.load(f)
    except (OSError, ValueError):
        return _read_parts(path)
    # Both forms (a file that grew past the cut kept its old whole file on a branch): the newer one's.
    parts = _read_parts(path)
    if isinstance(whole, dict) and isinstance(parts, dict) and str(parts.get("generated")) > str(whole.get("generated")):
        return parts
    return whole


def _read_parts(path):
    folder = path[:-len(".json")]
    try:
        names = sorted((n for n in os.listdir(folder) if n.endswith(".json") and n[:-5].isdigit()),
                       key=lambda n: int(n[:-5]))
    except OSError:
        return None
    whole = None
    for n in names:
        try:
            with open(os.path.join(folder, n), encoding="utf-8") as f:
                part = json.load(f)
        except (OSError, ValueError):
            return None
        try:
            key = records_key(part)
            if whole is None:
                whole = {k: v for k, v in part.items() if k not in ("part", "parts")}
            elif isinstance(part[key], dict):
                whole[key].update(part[key])
            else:
                whole[key].extend(part[key])
        except (AttributeError, KeyError, TypeError):
            return None   # not one of ours
    return whole


def source(name, *directories):
    """A source file from the first of `directories` that has it (this run's
    collected files, then the last run's), {} when none does."""
    for directory in directories:
        if directory:
            found = read_records(directory, name)
            if found is not None:
                return found
    return {}


def publish_source(out_dir, name, payload, previous_dir, report):
    """A source's file written as out_dir/name, cut in parts when too large
    (read_records puts them together), unless it has lost too many records
    against the last run's: then the last run's is kept, and said."""
    key = records_key(payload)
    now = len(payload[key])
    last = read_records(previous_dir, name) if previous_dir else None
    before = len(last[records_key(last)]) if last and records_key(last) else None
    kept = before is not None and before >= GUARD_FLOOR and now < before * GUARD_KEEP
    if kept:
        payload = last
        print(f"::warning::{name}: {now} records against {before} last time, last run's kept", file=sys.stderr)
        if os.environ.get("ALERTS"):
            with open(os.environ["ALERTS"], "a", encoding="utf-8") as f:
                f.write(f"`{name}` came out with {now} records against {before} last time: the last run's was kept.\n")
    parts = _parts(payload, key)
    path = os.path.join(out_dir, name)
    folder = path[:-len(".json")]
    if len(parts) == 1:
        os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
        _dump(path, parts[0])
        shutil.rmtree(folder, ignore_errors=True)     # the parts of an earlier run, when the file was larger
    else:
        os.makedirs(folder, exist_ok=True)
        for part in parts:
            _dump(os.path.join(folder, f"{part['part']}.json"), part)
        for n in os.listdir(folder):                  # parts a smaller file no longer has
            if n.endswith(".json") and n[:-5].isdigit() and int(n[:-5]) > len(parts):
                os.remove(os.path.join(folder, n))
        if os.path.isfile(path):                      # the whole file of an earlier run: read_records takes it first
            os.remove(path)
    print(f"{name}: {now} records" + (f", {len(parts)} parts" if len(parts) > 1 else ""), file=sys.stderr)
    report.append((name, before, now, kept))
    return not kept


def _dump(path, payload):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")


def rows_of(bindings):
    """A query's rows as a source keeps them: {variable: value}."""
    return [{k: v["value"] for k, v in b.items() if isinstance(v, dict) and "value" in v} for b in bindings]


def bindings(rows):
    """A source's rows back as the query's answer gave them (rows_of's reverse)."""
    return [{k: {"value": v} for k, v in r.items()} for r in rows]


def reader(*directories):
    """src(name): sources/<name> from the first of `directories` that has it."""
    return lambda name: source(f"{SOURCES}/{name}", *directories)


def collected_today(src, name, today):
    """A source file collected today, {} when it is an older run's (a
    collection that failed today: nothing made from the last run's)."""
    found = src(name)
    day = today if isinstance(today, str) else today.isoformat()
    return found if found.get("generated") == day else {}


def timed(out_dir, name, run):
    """run() timed: its seconds kept in out_dir/.runtimes/<name>.json, for report.json."""
    import time as clock
    start = clock.monotonic()
    try:
        return run()
    finally:
        os.makedirs(os.path.join(out_dir, ".runtimes"), exist_ok=True)
        with open(os.path.join(out_dir, ".runtimes", f"{name}.json"), "w", encoding="utf-8") as f:
            json.dump({"seconds": round(clock.monotonic() - start, 1)}, f)


def side_branch(path):
    """The branch beside `data` a path is published on (tools/branches.conf), None when it is `data`'s own."""
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "branches.conf"), encoding="utf-8") as f:
        for line in f:
            words = line.split()
            if words and not words[0].startswith("#") and any(path == p or path.startswith(p + "/") for p in words[1:]):
                return words[0]
    return None
