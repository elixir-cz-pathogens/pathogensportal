"""The store of model-written comments: frontend/static/data/llm/comments.json.

It is kept apart from the chart JSON on purpose. Chart files belong to the data pipeline, which
rewrites them on every run; a model text written into them would be lost or conflict. Here a text
is keyed by the facts fingerprint (`facts.sha`), so it is shown only while the chart file still
has exactly the facts it was written from (frontend/static/js/pp-llm.js does the matching).

    {"schema": 1,
     "comments": {"<sha>": {"file", "path", "rules", "data_generated_at", "written_at", "models",
                            "cs": {"status": "model", "text", "sentences": [{"text", "facts"}], ...},
                            "en": {"status": "template", "reason": "…"}}}}

"template" is stored too: the loop decided against the model's text for these facts, and asking
again would cost the same and very likely end the same. A failed call ("error") is not stored, so
the next run tries again.
"""
import json
import pathlib

SCHEMA = 1


def load(path: pathlib.Path) -> dict:
    p = pathlib.Path(path)
    if not p.exists():
        return {"schema": SCHEMA, "comments": {}}
    doc = json.loads(p.read_text(encoding="utf-8"))
    if doc.get("schema") != SCHEMA:
        raise SystemExit(f"{p}: unknown schema {doc.get('schema')}")
    doc.setdefault("comments", {})
    return doc


def save(path: pathlib.Path, doc: dict) -> None:
    p = pathlib.Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    doc = {"schema": SCHEMA, "comments": dict(sorted(doc["comments"].items(), key=lambda kv: (kv[1]["file"], kv[1]["path"])))}
    p.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def missing(doc: dict, block: dict, lang: str, retry_template: bool = False) -> bool:
    entry = doc["comments"].get(block["sha"], {}).get(lang)
    if entry is None:
        return True
    return retry_template and entry.get("status") != "model"


def put(doc: dict, block: dict, lang: str, result: dict, models: dict, now: str) -> None:
    entry = doc["comments"].setdefault(block["sha"], {})
    entry.update(file=block["file"], path=block["path"], rules=block["rules"],
                 data_generated_at=block.get("generated_at"), written_at=now, models=models)
    if result["status"] == "model":
        entry[lang] = {"status": "model", "text": result["text"], "sentences": result["sentences"],
                       "fix_rounds": result["rounds"], "warnings": result.get("warnings", [])}
    else:
        entry[lang] = {"status": "template", "reason": result["reason"][:500], "fix_rounds": result["rounds"]}


def prune(doc: dict, live_shas: set) -> list:
    """Drop entries whose facts are on neither dev nor main any more. Returns the dropped keys."""
    gone = [k for k in doc["comments"] if k not in live_shas]
    for k in gone:
        del doc["comments"][k]
    return gone
