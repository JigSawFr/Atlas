#!/usr/bin/env python3
"""The data files' JSON Schemas (draft 2020-12), published under schemas/
on the data branch, a schema a file at the same path
(schemas/platforms/switch/popular.schema.json for
platforms/switch/popular.json), and every file checked against its own
before it is published.

The check is this module's, plain Python, for the part of JSON Schema the
schemas use: type, const, enum, required, properties, additionalProperties,
propertyNames, items, prefixItems, minItems, maxItems, minimum, maximum,
pattern, anyOf and $ref to $defs.

Usage:
  tools/schemas.py check <data-dir>     every file checked, the wrong ones said (exit 1); a file of
                                        an older schema than its kind's left out
  tools/schemas.py publish <data-dir>   the same; a wrong file put back as it was on the
                                        branch (or removed when new), said in the run's
                                        alerts; then schemas/ written again
"""
import json
import os
import re
import shutil
import subprocess
import sys

import common
import index

DATE = {"type": "string", "pattern": r"^\d{4}-\d{2}-\d{2}$"}
DAY = {"type": "integer", "minimum": 0, "maximum": 99991231}
HEAD = {"schema": {"const": common.SCHEMA}, "generated": DATE, "source": {"type": "string"}, "platform": {"type": "string"},
        "license": {"type": "string"}, "part": {"type": "integer"}, "parts": {"type": "integer"}}
TRAIT = {"type": "array", "prefixItems": [{"type": "string"}, {"type": "string"}], "minItems": 2, "maxItems": 2}
TRAITS = {"type": "array", "items": {"anyOf": [TRAIT, {"type": "integer"}]}}


def file_schema(title, games, required=("schema", "generated", "games"), extra=None, key="games"):
    return {"$schema": "https://json-schema.org/draft/2020-12/schema", "title": title, "type": "object",
            "required": list(required), "properties": {**HEAD, **(extra or {}), key: {"type": "object",
                                                                                     "additionalProperties": games}}}


KINDS = {
    "popular": file_schema("A platform's games' renown: [score 0..100, trend -100..999, critics 0..100]", {
        "type": "array", "minItems": 3, "maxItems": 3, "prefixItems": [
            {"type": "integer", "minimum": 0, "maximum": 100}, {"type": "integer", "minimum": -100, "maximum": 999},
            {"type": "integer", "minimum": 0, "maximum": 100}]},
        extra={"month": {"type": "string"}, "views": {"type": "boolean"}, "trends": DATE}),
    "games": file_schema("A platform's games: name, Wikidata item, release, reviews, traits", {
        "type": "object", "properties": {
            "name": {"type": "string"}, "qid": {"type": "string", "pattern": r"^Q\d+$"}, "release": DAY,
            "slug": {"type": "string"}, "pack": {"type": "boolean"}, "coming_soon": {"type": "boolean"},
            "reviews": {"type": "array", "items": {"type": "integer"}, "minItems": 2, "maxItems": 2},
            "rating": {"type": "array", "items": {"type": "integer"}, "minItems": 2, "maxItems": 2},
            "igdb_rating": {"type": "array", "items": {"type": "number"}, "minItems": 2, "maxItems": 2},
            "igdb_cover": {"type": "string", "pattern": r"^[a-z0-9]{6,40}$"},
            "igdb_art": {"type": "string", "pattern": r"^[a-z0-9]{6,40}$"},
            "achievements": {"type": "array", "items": {"type": "number", "minimum": 0}, "minItems": 3, "maxItems": 3},
            "gamepass": {"type": "array", "items": {"enum": ["console", "pc"]}},
            "ps": {"type": "array", "items": {"type": "string", "pattern": r"^[0-9]+$"}},
            "ps_product": {"type": "array", "items": {"type": "string"}},
            "platforms": {"type": "array", "items": TRAIT},
            "series": TRAITS, "developers": TRAITS, "publishers": TRAITS, "genres": TRAITS, "modes": TRAITS,
            "tags": TRAITS, "themes": TRAITS, "keywords": TRAITS, "perspectives": TRAITS,
            "steam": {"type": "object", "required": ["app"], "properties": {
                "app": {"type": "integer"}, "positive": {"type": "integer", "minimum": 0},
                "negative": {"type": "integer", "minimum": 0}, "owners": {"type": "integer", "minimum": 0},
                "ccu": {"type": "integer", "minimum": 0}}}}},
        extra={"tags": {"type": "object", "additionalProperties": {"type": "string"}}}),
    "similar": file_schema("Each game's most alike: [[id, 1..100]]", {
        "type": "array", "items": {"type": "array", "minItems": 2, "maxItems": 2, "prefixItems": [
            {"type": "string"}, {"type": "integer", "minimum": 1, "maximum": 100}]}}),
    "upcoming": file_schema("The games still to come: [YYYYMMDD, name] (or with IGDB's hypes)", {
        "type": "array", "minItems": 2, "maxItems": 3, "prefixItems": [DAY, {"type": "string"}, {"type": "integer"}]}),
    "reach": file_schema("Where a game is read on Wikipedia: its share of views (percent) in each of `languages`, and its rank in each among the file's games", {
        "type": "array", "minItems": 1, "items": {"type": "integer", "minimum": 0, "maximum": 100}},
        extra={"languages": {"type": "array", "items": {"type": "string"}, "minItems": 1},
               "base": {"type": "array", "items": {"type": "number", "minimum": 0, "maximum": 100}},
               "counts": {"type": "array", "items": {"type": "integer", "minimum": 0}},
               "ranks": {"type": "object", "additionalProperties": {"type": "array", "items": {"type": "integer", "minimum": 0}}}}),
    "editions": file_schema("An edition's game: {edition id: game id}", {"type": "string"}),
    "names": file_schema("Every game's name: {id: name}", {"type": "string"}),
    "gamepass": file_schema("The Game Pass's games: {id: [console, pc]}", {
        "type": "array", "items": {"enum": ["console", "pc"]}}),
    "links": file_schema("Each game's ids on every platform, by Wikidata item (or \"igdb:<id>\" for a game only IGDB knows)", {
        "type": "object", "additionalProperties": {"type": "array", "items": {"type": "string"}}}),
    "also": file_schema("A Switch game's other stores: {title id: {platform: [ids]}}", {
        "type": "object", "additionalProperties": False, "minProperties": 1, "properties": {
            "steam": {"type": "array", "items": {"type": "string", "pattern": r"^[0-9]+$"}},
            "ps": {"type": "array", "items": {"type": "string", "pattern": r"^[0-9]+$"}},
            "xbox": {"type": "array", "items": {"type": "string"}},
            "gog": {"type": "array", "items": {"type": "string"}},
            "epic": {"type": "array", "items": {"type": "string"}}}}),
    "platforms": file_schema("The platforms' registry", {
        "type": "object", "required": ["name", "kind"], "properties": {
            "name": {"type": "string"}, "qid": {"type": "string", "pattern": r"^Q\d+$"}, "igdb": {"type": "string"},
            "aurore": {"type": "string"}, "kind": {"enum": ["store", "console", "retro"]}}}, key="platforms",
        required=("schema", "generated", "platforms")),
    "index": {"$schema": "https://json-schema.org/draft/2020-12/schema", "title": "Every file", "type": "object",
              "required": ["schema", "files"], "properties": {"schema": {"const": common.SCHEMA}, "files": {
                  "type": "object", "additionalProperties": {"type": "object", "required": ["bytes", "sha256"],
                                                             "properties": {"generated": {"type": "string"},
                                                                            "bytes": {"type": "integer"},
                                                                            "source": {"type": "string"},
                                                                            "license": {"type": "string"},
                                                                            "attribution": {"type": "string"},
                                                                            "sha256": {"type": "string",
                                                                                       "pattern": "^[0-9a-f]{16}$"}}}}}},
    "changes": {"$schema": "https://json-schema.org/draft/2020-12/schema", "title": "What the run changed",
                "type": "object", "required": ["schema", "generated", "platforms"],
                "properties": {"schema": {"const": common.SCHEMA}, "generated": DATE, "source": {"type": "string"},
                               "platforms": {"type": "object", "additionalProperties": {
                                   "type": "object", "properties": {
                                       "new": {"type": "array", "items": {"type": "string"}},
                                       "out_today": {"type": "array", "items": {"type": "string"}},
                                       "trends": {"type": "array", "items": {
                                           "type": "array", "prefixItems": [{"type": "string"}, {"type": "integer"},
                                                                            {"type": "integer"}]}}}}}}},
    "report": {"$schema": "https://json-schema.org/draft/2020-12/schema", "title": "How the data is", "type": "object",
               "required": ["schema", "generated", "sources", "platforms"],
               "properties": {"schema": {"const": common.REPORT_SCHEMA}, "generated": DATE,
                              "run": {"enum": ["build", "daily"]},
                              "source": {"type": "string"},
                              "sources": {"type": "object", "additionalProperties": {
                                  "type": "object", "required": ["files", "records", "generated"]}},
                              "platforms": {"type": "object", "additionalProperties": {
                                  "type": "object", "required": ["games", "linked", "reviewed"],
                                  "properties": {"linked": {"type": "number", "minimum": 0, "maximum": 1},
                                                 "reviewed": {"type": "number", "minimum": 0, "maximum": 1}}}},
                              "steps": {"type": "object", "additionalProperties": {"type": "number"}}}},
    "source": {"$schema": "https://json-schema.org/draft/2020-12/schema", "title": "A source's answers, as collected",
               "type": "object", "required": ["schema", "generated", "source", "license"],
               "properties": {**HEAD, "schema": {"const": common.SOURCE_SCHEMA}, "source_id": {"type": "string"},
                              "rows": {"type": "array", "items": {"type": "object",
                                                                  "additionalProperties": {"type": "string"}}},
                              "games": {"type": "object"}, "items": {}, "pages": {"type": "object"}}},
}


def kind_of(path):
    """The kind of a data file, by its path on the branch (None: not a data file)."""
    if path.startswith("sources/"):
        return "source"
    if path in ("links.json", "platforms.json", "index.json", "report.json", "changes.json"):
        return path[:-5]
    m = re.match(r"^platforms/[a-z0-9-]+/(popular|games|games\.lite|similar|upcoming|editions|names|"
                 r"gamepass|reach|also)\.json$", path)
    if m:
        return m.group(1).replace(".lite", "")
    return None


def schema_path(path):
    """schemas/<path without .json>.schema.json, or for a source cut in parts its whole file's."""
    path = re.sub(r"/\d+\.json$", ".json", path) if path.startswith("sources/") else path
    return "schemas/" + path[:-len(".json")] + ".schema.json"


def errors(value, schema, root=None, where="$"):
    """What is wrong with `value` against `schema`, as messages (none: right)."""
    root = root or schema
    if "$ref" in schema:
        name = schema["$ref"].rsplit("/", 1)[-1]
        return errors(value, root["$defs"][name], root, where)
    out = []
    kind = schema.get("type")
    if kind:
        kinds = kind if isinstance(kind, list) else [kind]
        ok = any(_is(value, k) for k in kinds)
        if not ok:
            return [f"{where}: not {'/'.join(kinds)}"]
    if "const" in schema and value != schema["const"]:
        out.append(f"{where}: not {schema['const']!r}")
    if "enum" in schema and value not in schema["enum"]:
        out.append(f"{where}: {value!r} not one of {schema['enum']}")
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        if "minimum" in schema and value < schema["minimum"]:
            out.append(f"{where}: {value} below {schema['minimum']}")
        if "maximum" in schema and value > schema["maximum"]:
            out.append(f"{where}: {value} above {schema['maximum']}")
    if isinstance(value, str) and "pattern" in schema and not re.search(schema["pattern"], value):
        out.append(f"{where}: {value[:40]!r} not {schema['pattern']}")
    if isinstance(value, list):
        if len(value) < schema.get("minItems", 0):
            out.append(f"{where}: fewer than {schema['minItems']} items")
        if "maxItems" in schema and len(value) > schema["maxItems"]:
            out.append(f"{where}: more than {schema['maxItems']} items")
        first = schema.get("prefixItems") or []
        for i, item in enumerate(value):
            sub = first[i] if i < len(first) else schema.get("items")
            if sub is not None:
                out += errors(item, sub, root, f"{where}[{i}]")
                if len(out) > 20:
                    return out
    if isinstance(value, dict):
        for name in schema.get("required", []):
            if name not in value:
                out.append(f"{where}: no {name}")
        props = schema.get("properties", {})
        extra = schema.get("additionalProperties", True)
        names = schema.get("propertyNames")
        for name, item in value.items():
            if names is not None:
                out += errors(name, names, root, f"{where}.<{name}>")
            if name in props:
                out += errors(item, props[name], root, f"{where}.{name}")
            elif extra is False:
                out.append(f"{where}: {name} not expected")
            elif isinstance(extra, dict):
                out += errors(item, extra, root, f"{where}.{name}")
            if len(out) > 20:
                return out
    if "anyOf" in schema and not any(not errors(value, s, root, where) for s in schema["anyOf"]):
        out.append(f"{where}: none of anyOf")
    return out


def _is(value, kind):
    return {"object": lambda v: isinstance(v, dict), "array": lambda v: isinstance(v, list),
            "string": lambda v: isinstance(v, str), "boolean": lambda v: isinstance(v, bool),
            "null": lambda v: v is None,
            "integer": lambda v: isinstance(v, int) and not isinstance(v, bool),
            "number": lambda v: isinstance(v, (int, float)) and not isinstance(v, bool)}[kind](value)


def data_files(directory):
    """The branch's data files, as paths relative to it, schemas/ left out."""
    out = []
    for root, dirs, files in os.walk(directory):
        dirs[:] = sorted(d for d in dirs if not d.startswith(".") and not (root == directory and d == "schemas"))
        for f in sorted(files):
            if f.endswith(".json"):
                out.append(os.path.relpath(os.path.join(root, f), directory).replace(os.sep, "/"))
    return out


def check(directory, strict=True):
    """{path: [messages]} of the wrong files. Not strict (`check`, the tests'
    look at the data branch as it is): a file of an older schema than its
    kind's, which the next run makes again in the new one, is left out."""
    wrong = {}
    for path in data_files(directory):
        kind = kind_of(path)
        if not kind:
            continue
        try:
            with open(os.path.join(directory, path), encoding="utf-8") as f:
                body = json.load(f)
        except (OSError, ValueError) as e:
            wrong[path] = [f"not JSON: {e}"]
            continue
        known = KINDS[kind].get("properties", {}).get("schema", {}).get("const")
        if not strict and isinstance(body, dict) and isinstance(body.get("schema"), int) \
                and isinstance(known, int) and body["schema"] < known:
            continue
        found = errors(body, KINDS[kind])
        if found:
            wrong[path] = found
    return wrong


def published(directory):
    """{branch: [messages]} of a publication left half done. index.json (the
    last branch pushed, `data`) says each file's `generated` and hash as they
    were when the run published; a file, on `data`, `sources` or `data-stores`,
    that is missing or says otherwise is from another run than the index's:
    one branch was pushed and not the others. No index.json: nothing to say."""
    try:
        with open(os.path.join(directory, "index.json"), encoding="utf-8") as f:
            body = json.load(f)
    except (OSError, ValueError):
        return {}
    files = body.get("files") if isinstance(body, dict) and body.get("schema") == common.SCHEMA else None
    if not isinstance(files, dict):
        return {}
    wrong = {}
    for path, said in sorted(files.items()):
        if not isinstance(said, dict):
            continue
        try:
            now = index.entry(os.path.join(directory, path))
        except OSError:
            found = "missing"
        else:
            found = None
            if now["generated"] != said.get("generated"):
                found = f"generated {now['generated'] or '-'}, the index says {said.get('generated') or '-'}"
            elif now["sha256"] != said.get("sha256"):
                found = "content is not the index's"
        if found:
            wrong.setdefault(common.side_branch(path) or "data", []).append(f"{path}: {found}")
    return wrong


def write(directory):
    """schemas/ written again: a schema at each data file's path, and only
    there (a file gone takes its schema with it)."""
    shutil.rmtree(os.path.join(directory, "schemas"), ignore_errors=True)
    for path in data_files(directory):
        kind = kind_of(path)
        if not kind:
            continue
        target = os.path.join(directory, schema_path(path))
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with open(target, "w", encoding="utf-8") as f:
            json.dump({**KINDS[kind], "$id": f"https://cdn.jsdelivr.net/gh/boreale-labs/Atlas@data/{schema_path(path)}"},
                      f, ensure_ascii=False, indent=1)
            f.write("\n")


def put_back(directory, path):
    """A wrong file as its branch had it (git: `data`, or the branch beside it that holds the path), or removed when it is new."""
    branch = common.side_branch(path)
    if branch:
        last = subprocess.run(["git", "-C", directory, "show", f"refs/remotes/origin/{branch}:{path}"], capture_output=True)
        if not last.returncode:
            with open(os.path.join(directory, path), "wb") as f:
                f.write(last.stdout)
            return
    if subprocess.run(["git", "-C", directory, "checkout", "HEAD", "--", path], capture_output=True).returncode:
        os.remove(os.path.join(directory, path))


def main():
    what, directory = sys.argv[1], sys.argv[2]
    wrong = check(directory, strict=what != "check")
    for path, found in wrong.items():
        print(f"::error::{path}: " + "; ".join(found[:5]), file=sys.stderr)
    if what == "check":
        half = published(directory)
        for branch, found in half.items():
            print(f"::error::{branch}: {len(found)} files of another run than index.json's, a publication half done "
                  f"({'; '.join(found[:3])})", file=sys.stderr)
        sys.exit(1 if wrong or half else 0)
    for path in wrong:
        put_back(directory, path)
        if os.environ.get("ALERTS"):
            with open(os.environ["ALERTS"], "a", encoding="utf-8") as f:
                f.write(f"`{path}` did not match its schema ({wrong[path][0]}): the last run's was kept.\n")
    write(directory)
    print(f"schemas: {len(wrong)} wrong files put back" if wrong else "schemas: every file right", file=sys.stderr)


if __name__ == "__main__":
    main()
