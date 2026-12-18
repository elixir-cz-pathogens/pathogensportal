"""LLM comments for the portal's comment blocks. Run from the repository root:

  python -m tools.llm_comments plan  --charts frontend/static/data/charts [--charts other/charts]
  python -m tools.llm_comments run   --charts … [--fake] [--budget-min 300] [--log run.jsonl] [--report report.md]

`plan` lists the blocks whose facts have no text in the store yet. `run` sends exactly those to the
loop (generator + critic), CS and EN separately, writes the results into the store, drops entries
whose facts are no longer in any of the given chart directories, and writes a Markdown report for
the pull request. `--fake` uses an offline stand-in instead of the models (no key, no network).

Several `--charts` directories can be given: the workflow passes the data of `dev` (staging) and of
`main` (production), so both sites get texts for the facts they show.
"""
import argparse
import concurrent.futures as cf
import datetime as dt
import json
import pathlib
import sys
import threading
import time

from . import blocks as BK
from . import client as CL
from . import loop as LP
from . import store as ST
from .rules import LANGS

DEFAULT_STORE = pathlib.Path("frontend/static/data/llm/comments.json")
WORKERS = 2          # CERIT-SC asks for no more than two requests at a time


def _collect(dirs):
    found = []
    for d in dirs:
        found += BK.find(pathlib.Path(d), origin=str(d))
    return found


def _todo(found, doc, langs, retry_template):
    skipped, todo = [], []
    for b in BK.unique(found):
        if not b["rules"]:
            skipped.append((b, "no rules for this file (pravidla.yaml: soubory)"))
            continue
        for lang in langs:
            if ST.missing(doc, b, lang, retry_template):
                todo.append((b, lang))
    return todo, skipped


def cmd_plan(a):
    found = _collect(a.charts)
    doc = ST.load(a.store)
    todo, skipped = _todo(found, doc, a.langs.split(","), a.retry_template)
    print(f"{len(found)} blocks in {len(a.charts)} directories, {len(BK.unique(found))} distinct facts, "
          f"{len(todo)} texts to write")
    for b, lang in todo:
        print(f"  {b['sha']}  {lang}  {b['file']}#{b['path']}  ({b['rules']})")
    for b, why in skipped:
        print(f"  skipped {b['file']}#{b['path']}: {why}")
    stale = [b for b in found if not b["sha_matches"]]
    for b in stale:
        print(f"  WARNING {b['file']}#{b['path']}: facts.sha in the data does not match the facts")
    return 0


def _report(results, skipped, pruned, models, elapsed, unfinished) -> str:
    n_model = sum(1 for _, _, r in results if r["status"] == "model")
    n_tpl = sum(1 for _, _, r in results if r["status"] == "template")
    n_err = sum(1 for _, _, r in results if r["status"] == "error")
    lines = ["## Data comments written by a language model", "",
             f"Generator `{models['generator']}`, critic `{models['critic']}` (e-INFRA CZ). "
             f"Only blocks whose facts changed were sent. Run time {elapsed / 60:.0f} min.", "",
             f"- **{n_model}** texts passed the machine check and the critic and will replace the template",
             f"- **{n_tpl}** stay with the template (the loop did not approve the model's text)",
             f"- **{n_err}** failed calls (tried again on the next run)"]
    if unfinished:
        lines.append(f"- **{unfinished}** not attempted in this run (time budget); the next run continues")
    if pruned:
        lines.append(f"- {len(pruned)} old texts removed (their facts are no longer on dev or main)")
    lines += ["", "How to review: open the preview, compare each text with the list \"Z čeho text vychází / "
              "What this text is based on\" under it. Every number in the text comes from the facts; "
              "check the meaning: nothing added, no caveat weakened.", ""]
    for b, lang, r in results:
        head = f"### `{b['file']}#{b['path']}` · {lang} · {r['status']}"
        lines += [head, ""]
        if r["status"] == "model":
            lines += [f"> {r['text']}", ""]
            tmpl = b["node"]["comment"].get(lang)
            if tmpl:
                lines += ["<details><summary>template</summary>", "", tmpl, "", "</details>", ""]
            if r.get("warnings"):
                lines += ["Warnings: " + "; ".join(r["warnings"]), ""]
        else:
            lines += [f"Reason: {r['reason']}", ""]
        for h in r.get("history", []):
            if h["step"].startswith("k"):
                counted = [f for f in h["findings"] if f["zavaznost"] == "zasadni" and f["opora_platna"]]
                if counted or h["machine"]:
                    items = [f"machine: {m}" for m in h["machine"]] + \
                            [f"critic (sentence {f['veta']}, {f['opora']}): {f['popis']}" for f in counted]
                    lines.append(f"- {h['step']}: " + " · ".join(items))
            elif h.get("rejected"):
                lines.append(f"- {h['step']}: generator rejected " + "; ".join(str(x.get("duvod", x)) for x in h["rejected"]))
        lines.append("")
    for b, why in skipped:
        lines.append(f"- skipped `{b['file']}#{b['path']}`: {why}")
    return "\n".join(lines).rstrip() + "\n"


def cmd_run(a):
    found = _collect(a.charts)
    if not found:
        print("No comment blocks found; nothing to do.")
        return 0
    doc = ST.load(a.store)
    todo, skipped = _todo(found, doc, a.langs.split(","), a.retry_template)
    if a.max_texts is not None:
        todo = todo[:a.max_texts]
    models = {r: CL.MODELS[r]["model"] for r in CL.MODELS}
    if a.fake:
        caller = LP.fake_caller()
        models = {r: "fake" for r in models}
    else:
        caller = CL.Caller(CL.make_client())

    lock = threading.Lock()
    log = open(a.log, "a", encoding="utf-8") if a.log else None
    results, deadline, t0 = [], time.time() + a.budget_min * 60, time.time()

    def logging_caller(role, system, user):
        rec = caller(role, system, user)
        if log:
            with lock:
                log.write(json.dumps({k: v for k, v in rec.items()}, ensure_ascii=False) + "\n")
                log.flush()
        return rec

    def one(b, lang):
        if time.time() > deadline:
            return b, lang, None
        snap = LP.snapshot(b["node"], b["rules"])
        r = LP.run(snap, lang, logging_caller)
        now = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")
        with lock:
            if r["status"] != "error":
                ST.put(doc, b, lang, r, models, now)
                ST.save(a.store, doc)     # after every text: a cancelled job keeps what it paid for
            print(f"  {r['status']:8s} {lang} {b['file']}#{b['path']}  {r.get('reason', '')[:120]}", flush=True)
        return b, lang, r

    print(f"{len(todo)} texts to write ({len(BK.unique(found))} distinct facts)", flush=True)
    with cf.ThreadPoolExecutor(max_workers=1 if a.fake else WORKERS) as ex:
        for b, lang, r in ex.map(lambda t: one(*t), todo):
            if r is not None:
                results.append((b, lang, r))
    if log:
        log.close()
    unfinished = len(todo) - len(results)

    live = {b["sha"] for b in found}
    pruned = ST.prune(doc, live) if not a.no_prune else []
    ST.save(a.store, doc)
    report = _report(results, skipped, pruned, models, time.time() - t0, unfinished)
    if a.report:
        # No report when nothing happened: the open PR keeps the description of the texts it carries.
        if results or pruned:
            pathlib.Path(a.report).write_text(report, encoding="utf-8")
    else:
        print(report)
    print(f"done: {len(results)} texts, {unfinished} left for the next run, {len(pruned)} pruned", flush=True)
    return 0


def main(argv=None):
    p = argparse.ArgumentParser(prog="python -m tools.llm_comments")
    sub = p.add_subparsers(dest="cmd", required=True)
    for name in ("plan", "run"):
        s = sub.add_parser(name)
        s.add_argument("--charts", action="append", required=True, help="chart JSON directory (repeatable)")
        s.add_argument("--store", type=pathlib.Path, default=DEFAULT_STORE)
        s.add_argument("--langs", default=",".join(LANGS))
        s.add_argument("--retry-template", action="store_true",
                       help="ask again also where the loop kept the template for unchanged facts")
    r = sub.choices["run"]
    r.add_argument("--fake", action="store_true", help="offline stand-in for the models")
    r.add_argument("--budget-min", type=float, default=300, help="start no new text after this many minutes")
    r.add_argument("--max-texts", type=int, default=None)
    r.add_argument("--log", help="JSONL with every call (prompts, answers, reasoning); no key in it")
    r.add_argument("--report", help="Markdown report for the pull request")
    r.add_argument("--no-prune", action="store_true")
    a = p.parse_args(argv)
    return {"plan": cmd_plan, "run": cmd_run}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
