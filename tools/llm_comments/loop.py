"""The two-stage loop for one block in one language: generator -> independent critic -> fix -> …

  gen   the generator (Kimi) writes a draft from the FACTS.
  k0    the critic (GLM) gets, in a new call without history, the same brief and facts and the
        draft with values filled in, and returns findings that must cite a fact or a rule.
        The machine check (check.py) runs on the same draft.
  o1    when there is a counted finding of the critic or a blocking machine finding, the generator
        gets, again without history, the facts, its draft and the findings, and fixes the draft.
  k1, o2, k2   the same, at most MAX_FIXES times.

Publication rule (fixed before the measurement, benchmarking_llm/docs/METODIKA_SMYCKA.md): the
model's text is used only when it passed the machine check AND the last critic approved it.
Otherwise — also when a call fails — the page keeps the template.
"""
import json
import re

from . import check as CH
from .rules import RULES, compose_system, prompt, system_for_critic, user_message

MAX_FIXES = 2
KINDS = {"fakta", "mimo_fakta", "vynechano", "pravidlo", "zavadejici", "jazyk"}
HEAD = {
    "cs": ("ZADÁNÍ AUTORA", "FAKTA A HODNOTY", "TEXT KE KONTROLE", "fakta", "Zkontroluj text podle postupu. Vrať pouze JSON.",
           "NÁVRH", "NÁLEZY", "strojová kontrola", "věta", "opora", "návrh opravy", "chybí"),
    "en": ("AUTHOR'S BRIEF", "FACTS AND VALUES", "TEXT TO REVIEW", "facts", "Review the text following the procedure. Return only JSON.",
           "DRAFT", "FINDINGS", "automatic check", "sentence", "basis", "suggested fix", "missing"),
}


def snapshot(node: dict, block: str) -> dict:
    """What the model sees of a facts block: values, facts and required IDs (without dropped facts)."""
    drop = set(RULES.get("vynechat_fakta", []))
    f = node["facts"]
    return {"blok": block, "values": f["values"],
            "facts": [x for x in f["facts"] if x["id"] not in drop],
            "required": [r for r in f["required"] if r not in drop]}


def critic_message(snap: dict, lang: str, sents: list) -> str:
    h = HEAD[lang]
    lines = [f"## {h[0]}", "", system_for_critic(snap, lang), "", f"## {h[1]}", "", user_message(snap, lang, ask=False),
             "", f"## {h[2]}", ""]
    for i, v in enumerate(sents, 1):
        lines.append(f"{i}. {v['text']}  [{h[3]}: {', '.join(v['facts']) or '–'}]")
    lines += ["", h[4]]
    return "\n".join(lines)


def fix_message(snap: dict, lang: str, draft: dict, findings: list, machine: list) -> str:
    h = HEAD[lang]
    body = json.dumps({"sentences": draft["sentences"]}, ensure_ascii=False, indent=1)
    lines = [user_message(snap, lang, ask=False), "", prompt("fix", lang).strip(), "", f"## {h[5]}", "", body, "",
             f"## {h[6]}", ""]
    n = 0
    for x in findings:
        n += 1
        where = f"{h[8]} {x['veta']}" if x["veta"] else h[11]
        cit = f" („{x['citace']}“)" if x.get("citace") else ""
        fix = f" {h[10].capitalize()}: {x['navrh']}" if x.get("navrh") else ""
        lines.append(f"{n}. [{where} · {x['typ']} · {h[9]}: {x['opora']}]{cit} {x['popis']}{fix}")
    facts = {f["id"]: f for f in snap["facts"]}
    for b in machine:
        n += 1
        lines.append(f"{n}. [{h[7]}] {b}")
        # "missing required: definition" alone was not enough: the generator answered that the fact
        # was there and did not add its substance. Hence the whole wording of the fact.
        ids = re.findall(r"(?:chybí povinné|missing required)[^:]*:\s*([\w, ]+)|povinný fakt (\w+)", b)
        for fid in {x.strip() for grp in ids for part in grp for x in part.split(",") if x.strip()}:
            if fid in facts:
                txt = re.sub(r"\{([a-z][a-z0-9_]*)\}",
                             lambda m: snap["values"].get(m.group(1), {}).get(lang, m.group(0)), facts[fid][lang])
                lines.append(("   Fakt" if lang == "cs" else "   Fact") + f" [{fid}]: „{txt}“ – " +
                             ("věta, která se na něj odvolává, musí říct jeho podstatu, nestačí uvést jeho ID."
                              if lang == "cs" else "the sentence citing it must state its substance; citing its ID is not enough."))
    return "\n".join(lines)


def _severity(z) -> str:
    z = str(z or "").lower()
    return "zasadni" if z.startswith(("zás", "zas", "major", "crit")) else "drobna"


def read_critic(raw: str, snap: dict, n_sents: int) -> dict:
    """
    Critic answer -> {"findings", "counted", "verdict"}. Only a major finding with a basis counts:
    a fact ID that exists, a rule number, or a section of the brief (form, terms, required). The
    verdict is derived from the findings, not from the model's own "verdict" field.
    """
    obj = CH.json_object(raw)
    ids = {f["id"] for f in snap["facts"]}
    out = []
    for x in obj.get("nalezy") or obj.get("findings") or []:
        if not isinstance(x, dict):
            continue
        try:
            veta = int(x.get("veta", x.get("sentence", 0)) or 0)
        except (TypeError, ValueError):
            veta = 0
        basis = str(x.get("opora", x.get("basis", "")) or "").strip()
        kind = str(x.get("typ", "") or "").strip().lower()
        n = {"veta": veta if 0 <= veta <= n_sents else 0, "typ": kind if kind in KINDS else "jine",
             "zavaznost": _severity(x.get("zavaznost", x.get("severity"))), "opora": basis,
             "citace": str(x.get("citace", "") or "")[:300], "popis": str(x.get("popis", "") or "")[:600],
             "navrh": str(x.get("navrh", "") or "")[:400]}
        tokens = set(re.findall(r"[a-z][a-z0-9_]*", basis.lower()))
        n["opora_platna"] = bool(tokens & ids) or bool(re.search(r"(pravidl|rule)\w*\s*\d+", basis, re.I)) \
            or bool(re.match(r"\s*(forma|form|pojm|term|povinn|required)", basis, re.I))
        out.append(n)
    counted = [x for x in out if x["zavaznost"] == "zasadni" and x["opora_platna"]]
    return {"findings": out, "counted": counted, "verdict": "fix" if counted else "approved"}


def _parse(rec: dict):
    if rec.get("error"):
        return None, f"call failed: {rec['error'][:200]}"
    try:
        return CH.parse_output(rec["raw"]), None
    except Exception as e:
        return None, f"unreadable JSON: {e}"


def _call_meta(rec: dict) -> dict:
    return {k: rec.get(k) for k in ("role", "model", "served_by", "seconds", "tokens", "retried", "error") if rec.get(k)}


def run(snap: dict, lang: str, call) -> dict:
    """
    One block in one language. `call(role, system, user) -> record` (client.Caller or a fake).

    Returns {"status": "model" | "template" | "error", "reason", "text", "sentences", "rounds",
    "history", "calls"}. "error" means a call failed (try again next run); "template" means the
    loop decided against the model's text (keep the template until the facts change).
    """
    out = {"status": "template", "reason": "", "rounds": 0, "history": [], "calls": []}
    g = CH.gate(snap)
    if not g["pass"]:
        out["reason"] = "gate: " + "; ".join(g["problems"])
        return out

    system = compose_system(snap, lang)

    def step(role, sys_msg, user):
        rec = call(role, sys_msg, user)
        out["calls"].append(_call_meta(rec))
        return rec

    gen = step("generator", system, user_message(snap, lang))
    draft, err = _parse(gen)
    if draft is None:
        out.update(status="error" if gen.get("error") else "template", reason=f"generator: {err}")
        return out
    det = CH.validate(snap, draft, lang)

    for rnd in range(MAX_FIXES + 1):
        crit = step("critic", prompt("critic", lang), critic_message(snap, lang, det["sentences"]))
        if crit.get("error"):
            out.update(status="error", reason=f"critic: {crit['error'][:200]}")
            return out
        try:
            r = read_critic(crit["raw"], snap, len(det["sentences"]))
        except Exception as e:
            out.update(status="error", reason=f"critic: unreadable JSON: {e}")
            return out
        out["history"].append({"step": f"k{rnd}", "machine_passed": det["pass"], "machine": det["blocking"],
                               "warnings": det["warnings"], "verdict": r["verdict"], "findings": r["findings"],
                               "text": det["text"]})
        if det["pass"] and r["verdict"] == "approved":
            out.update(status="model", reason="approved", text=det["text"], sentences=det["sentences"],
                       warnings=det["warnings"])
            return out
        if rnd == MAX_FIXES:
            out["reason"] = f"not approved after {MAX_FIXES} fixes"
            return out
        fix = step("generator", system, fix_message(snap, lang, draft, r["counted"], det["blocking"]))
        new, err = _parse(fix)
        if new is None:
            out.update(status="error" if fix.get("error") else "template", reason=f"fix: {err}")
            return out
        try:
            rejected = CH.json_object(fix["raw"]).get("odmitnute") or []
        except Exception:
            rejected = []
        out["history"].append({"step": f"o{rnd + 1}", "rejected": rejected})
        out["rounds"] += 1
        draft, det = new, CH.validate(snap, new, lang)
    return out


# ── offline stand-ins for tests and dry runs (--fake) ─────────────────────

def fake_caller(snap_by_user=None):
    """A caller that writes the required facts as sentences and approves everything. No network."""
    def call(role, system, user):
        if role == "critic":
            return {"role": role, "model": "fake", "raw": '{"nalezy": [], "verdikt": "schvaleno"}', "seconds": 0.0}
        facts = re.findall(r"^- \[(\w+)\] (.*)$", user, re.M)
        req = re.search(r"^(?:POVINNÉ|REQUIRED): (.*)$", user, re.M)
        need = [x.strip() for x in req.group(1).split(",")] if req else []
        by = dict(facts)
        sents = [{"text": by[r], "facts": [r]} for r in need if r in by]
        return {"role": role, "model": "fake", "raw": json.dumps({"sentences": sents, "odmitnute": []},
                                                                 ensure_ascii=False), "seconds": 0.0}
    return call
