"""Write one issue of the weekly overview.

    python -m tools.weekly_report build --charts frontend/static/data/charts \
        --out frontend/static/data/tydny [--week 2026-W51] [--fake]

The issue for a week is written once. An existing file is left alone (exit 0, "exists") unless
--force: a published week is a record of what the portal said then, and the reviewer approved
exactly that text. Texts come from the generator + critic loop of tools/llm_comments with the
same publication rule: a text is used only when it passed the machine check and the critic
approved it; otherwise the section carries the template (its required facts, sentence by
sentence) and says so.

Run by .github/workflows/weekly-report.yaml, which opens the issue as a content PR for review.
"""
from __future__ import annotations

import argparse
import concurrent.futures as cf
import datetime as dt
import json
import pathlib
import sys
import threading

from tools.llm_comments import client as CL
from tools.llm_comments import loop as LP

from . import issue as IS

WORKERS = 2
LANGS = ("cs", "en")


def _snap(block: str, facts: dict) -> dict:
    return LP.snapshot({"facts": facts}, block)


def jobs(doc: dict) -> list[tuple[str, str, dict]]:
    """(section, rules block, snapshot) for every text the issue needs."""
    out = []
    if doc.get("lead_facts"):
        out.append(("lead", "tyden_souhrn", _snap("tyden_souhrn", doc["lead_facts"])))
    if doc.get("resp"):
        out.append(("resp", "resp_overview", LP.snapshot(doc["resp"], "resp_overview")))
    if doc.get("isin") and doc["isin"]["facts"]["required"]:
        out.append(("isin", "tyden_isin", _snap("tyden_isin", doc["isin"]["facts"])))
    return out


def _template(section: str, snap: dict, doc: dict, lang: str) -> str:
    if section == "resp":   # the template comment pathogensportal-db composed for the same facts
        return (doc["resp"].get("comment") or {}).get(lang) or IS.template_text(snap, lang)
    return IS.template_text(snap, lang)


def write_texts(doc: dict, caller, models: dict, langs=LANGS, log=None) -> dict:
    lock = threading.Lock()
    calls = []

    def logged(role, system, user):
        rec = caller(role, system, user)
        with lock:
            calls.append({k: rec.get(k) for k in ("role", "model", "seconds", "tokens", "error") if rec.get(k)})
            if log:
                log.write(json.dumps(rec, ensure_ascii=False) + "\n")
                log.flush()
        return rec

    def one(job, lang):
        section, block, snap = job
        r = LP.run(snap, lang, logged)
        if r["status"] == "model":
            entry = {"origin": "model", "text": r["text"], "warnings": r.get("warnings", []), "rounds": r["rounds"],
                     "basis": IS.basis(snap, r["sentences"], lang)}
        else:
            entry = {"origin": "template", "text": _template(section, snap, doc, lang), "reason": r.get("reason", ""),
                     "basis": IS.basis(snap, None, lang)}
        print(f"  {entry['origin']:8s} {lang} {section:5s} {r.get('reason', '')[:100]}", flush=True)
        return section, lang, entry

    todo = [(j, lang) for j in jobs(doc) for lang in langs]
    texts: dict = {}
    with cf.ThreadPoolExecutor(max_workers=WORKERS) as ex:
        for section, lang, entry in ex.map(lambda t: one(*t), todo):
            texts.setdefault(section, {})[lang] = entry
    doc["texts"] = texts
    if doc.get("lead_facts"):
        doc["bullets"] = {lang: IS.bullets(doc["lead_facts"], lang) for lang in langs}
    doc["llm"] = {"models": models, "calls": len(calls),
                  "failed_calls": sum(1 for c in calls if c.get("error")),
                  "written_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")}
    return doc


def cmd_build(a) -> int:
    charts = pathlib.Path(a.charts)
    backfilled = {"from": a.backfilled_from, "data_as_of": a.as_of} if a.backfilled_from else None
    doc = IS.build(charts, week=a.week, as_of=a.as_of, backfilled=backfilled)
    out = pathlib.Path(a.out) / f"{doc['week']}.json"
    if out.exists() and not a.force:
        print(f"{out}: exists, left as published")
        return 0
    models = {r: CL.MODELS[r]["model"] for r in CL.MODELS}
    if a.fake:
        caller, models = LP.fake_caller(), {r: "fake" for r in models}
    else:
        caller = CL.Caller(CL.make_client())
    log = open(a.log, "a", encoding="utf-8") if a.log else None
    try:
        write_texts(doc, caller, models, a.langs.split(","), log)
    finally:
        if log:
            log.close()
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    origins = {f"{s}/{l}": e["origin"] for s, by in doc["texts"].items() for l, e in by.items()}
    print(f"{out}: {doc['week']} ({doc['label']['cs']}), texts {origins}")
    if a.report:
        pathlib.Path(a.report).write_text(report(doc), encoding="utf-8")
    return 0


def report(doc: dict) -> str:
    """PR body: the texts to review, with the facts each one rests on."""
    lines = [f"## Týdenní přehled {doc['week']} ({doc['label']['cs']})", "",
             f"Stav dat k {doc['data_as_of']}. Texty napsal jazykový model "
             f"({doc.get('llm', {}).get('models', {}).get('generator', '?')}, kontrola "
             f"{doc.get('llm', {}).get('models', {}).get('critic', '?')}); před sloučením je přečti proti číslům.", ""]
    for section, by in doc["texts"].items():
        lines.append(f"### {section}")
        for lang, e in by.items():
            lines.append(f"- **{lang}** ({e['origin']}): {e['text']}")
            for w in e.get("warnings", []):
                lines.append(f"  - ⚠ {w}")
        lines.append("")
    lines += ["### Kontrola", "- [ ] čísla v textu sedí s grafy", "- [ ] text nic nedomýšlí (příčiny, předpovědi)",
              "- [ ] upozornění (předběžná data, EWS) zůstala", ""]
    return "\n".join(lines)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m tools.weekly_report")
    sub = ap.add_subparsers(dest="cmd", required=True)
    b = sub.add_parser("build", help="write the issue for the latest (or given) week")
    b.add_argument("--charts", required=True, help="directory with the chart JSON")
    b.add_argument("--out", required=True, help="directory of the issues (frontend/static/data/tydny)")
    b.add_argument("--week", help="ISO week, e.g. 2026-W51 (default: the latest week of the data)")
    b.add_argument("--as-of", help="date the data are as of (default: today)")
    b.add_argument("--backfilled-from", help="mark the issue as made afterwards from this data state")
    b.add_argument("--langs", default="cs,en")
    b.add_argument("--fake", action="store_true", help="no model calls: templates in place of texts")
    b.add_argument("--force", action="store_true", help="overwrite an existing issue")
    b.add_argument("--log", help="append every model call (JSON lines) here")
    b.add_argument("--report", help="write the PR description here")
    a = ap.parse_args(argv)
    return cmd_build(a)


if __name__ == "__main__":
    sys.exit(main())
