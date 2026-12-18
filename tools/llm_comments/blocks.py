"""Comment blocks in the chart JSON and their facts fingerprint.

A comment block is any object in a chart file with `facts` ({values, facts, required}) and
`comment` (the template text), as written by `pathogensportal-db/scripts/facts.py`. The block is
identified by `facts.sha`: the first 16 hex characters of SHA-256 over the canonical JSON of
values, facts and required. The same function runs in pathogensportal-db; when an older data
file has no `sha`, it is computed here the same way (the page shows a model text only once the
data carry the `sha` itself).

Content addressing is what makes "generate only where the data changed" work: a block whose
fingerprint already has a text in the store is skipped, whatever file or branch it came from.
"""
import hashlib
import json
import pathlib

from .rules import RULES


def facts_sha(facts: dict) -> str:
    canon = {k: facts[k] for k in ("values", "facts", "required")}
    raw = json.dumps(canon, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]


def _is_block(node) -> bool:
    f = node.get("facts") if isinstance(node, dict) else None
    return isinstance(f, dict) and all(k in f for k in ("values", "facts", "required")) \
        and isinstance(node.get("comment"), dict)


def _walk(node, path):
    if _is_block(node):
        yield path, node
    if isinstance(node, dict):
        for k, v in node.items():
            if k in ("facts", "comment"):
                continue
            yield from _walk(v, path + [k])
    elif isinstance(node, list):
        for i, v in enumerate(node):
            # list items are named by their stable `code` (isin_weekly diseases), not by position
            name = v.get("code") if isinstance(v, dict) and isinstance(v.get("code"), str) else str(i)
            yield from _walk(v, path + [name])


def find(charts_dir: pathlib.Path, origin: str) -> list:
    """All comment blocks in a charts directory: [{"sha", "file", "path", "rules", "node", "origin", ...}]."""
    out = []
    for p in sorted(pathlib.Path(charts_dir).glob("*.json")):
        try:
            doc = json.loads(p.read_text(encoding="utf-8"))
        except Exception:
            continue
        for path, node in _walk(doc, []):
            f = node["facts"]
            computed = facts_sha(f)
            out.append({"sha": f.get("sha") or computed, "sha_in_data": bool(f.get("sha")),
                        "sha_matches": f.get("sha") in (None, computed),
                        "file": p.name, "path": "/".join(path), "rules": RULES["soubory"].get(p.stem),
                        "generated_at": doc.get("generated_at"), "origin": origin, "node": node})
    return out


def unique(blocks: list) -> list:
    """One entry per fingerprint (the same facts on dev and main are generated once)."""
    seen, out = set(), []
    for b in blocks:
        if b["sha"] not in seen:
            seen.add(b["sha"])
            out.append(b)
    return out
