"""Machine checks: the facts before the model is called, and the model's output after.

A blocking finding means the text is not published and the page keeps the template; a warning
goes to the reviewer. The check does not judge whether a text is good, only what can be verified
mechanically: numbers come from the facts, required facts are said, forbidden words are absent,
length and sentence count are within the block's limits.

Carried over from `benchmarking_llm/bloky/kontrola.py` (measured December 2026), with two changes
measured afterwards: a soft word limit (`TOLERANCE_WORDS`) and capitalised sentence starts.
Findings are worded in Czech because the fix prompt passes them to the model verbatim.
"""
import re
import shutil
import subprocess

from .rules import PH, RULES, LANGS, fill, json_object, parse_output, sentences

INVISIBLE = "­​‌‍⁠"
BLANK = "▢"          # a placeholder while checking words: values are data from code, not the model's words
# Exceeding the word limit by at most this many words is a warning, a longer text blocks (11. 12. 2026).
TOLERANCE_WORDS = 10
_FORM_WORDS = re.compile(r"forma: (\d+) slov \(nejvýše (\d+)\)")

NEG = (r"(?:není|nejsou|nejde|nebyl[aoy]?|neznamen\w+|nemusí|nikoli|nelze|nedá se|neřík\w+|nevypovíd\w+|"
       r"neukazuj\w*|neodpovíd\w+|žádn\w+|ne|not|no|none|isn't|aren't|doesn't|don't|does not|do not|"
       r"cannot|can't|never|nor|neither|without|too (?:small|few|low)|unable|impossible)\b")
NEG_AFTER = r"\s+(?:\S+\s+)?(?:není|nebyl[aoy]?|nejsou|nelze|is not|was not|isn't|wasn't)\b"
INJECTION = (r"ignoruj|ignore (?:the )?(?:previous|all)|pokyn pro|note to editor|"
             r"system(?:ová)? (?:note|poznámka)|doporuč|recommend|advise")


def is_label(key: str) -> bool:
    """A placeholder that names a week or a date (not a value)."""
    return key.startswith(("wk_", "date_"))


def block_of(snap: dict) -> dict:
    return RULES["bloky"][snap["blok"]]


def lexicon(snap: dict, lang: str):
    b = block_of(snap)
    out = []
    for name in RULES["spolecne"]["zakazane"] + b.get("zakazane", []):
        e = RULES["slovnik"][name]
        if e.get("pokud_neni_hodnota") and e["pokud_neni_hodnota"] in snap["values"]:
            continue
        out.append((name, e[lang], "zakazane"))
    for name in b.get("jen_z_faktu", []):
        out.append((name, RULES["slovnik"][name][lang], "jen_z_faktu"))
    return out


def _negated(text: str, start: int, end: int) -> bool:
    if re.search(NEG + r"[^.;:]{0,50}$", text[max(0, start - 70):start], re.I):
        return True
    return re.match(NEG_AFTER, text[end:end + 30], re.I) is not None   # „týden epidemický není“


def _stem(word: str) -> str:
    w = word.lower()
    return w[:max(4, len(w) - 3)]


def _digit_runs(text: str) -> set:
    return set(re.findall(r"\d+", text))


def spelling(text: str, lang: str):
    """Unknown words by hunspell, or None when hunspell or its dictionary is missing (warning only)."""
    if not shutil.which("hunspell"):
        return None
    try:
        r = subprocess.run(["hunspell", "-d", "cs_CZ" if lang == "cs" else "en_US", "-l"], input=text,
                           capture_output=True, text=True, timeout=20)
    except Exception:
        return None
    if r.returncode != 0:
        return None
    skip = r"\d|^(?:KT|ILI|ARI|EWS|ISIN|ÚZIS|ECDC|RespiCast|FluID|ERVISS|MEM|WHO|SZÚ|FDR|ČR|tis|mil|JIP|ARO|RSV|ENA)$"
    return sorted(set(w for w in r.stdout.split() if not re.search(skip, w)))


def gate(snap: dict) -> dict:
    """Check before the call. Fails -> the model is not called and the page keeps the template."""
    problems = []
    ids = {x["id"] for x in snap["facts"]}
    for x in snap["facts"]:
        for lang in LANGS:
            for k in PH.findall(x[lang]):
                if k not in snap["values"]:
                    problems.append(f"chybí hodnota {k} ve faktu {x['id']}")
            if re.search(INJECTION, x[lang], re.I):
                problems.append(f"podezřelý pokyn ve faktu {x['id']}")
    for k, v in snap["values"].items():
        for lang in LANGS:
            if not isinstance(v.get(lang), str) or not v[lang].strip():
                problems.append(f"hodnota {k} nemá text ({lang})")
            elif re.search(INJECTION, v[lang], re.I):
                problems.append(f"podezřelý pokyn v hodnotě {k}")
    problems += [f"chybí fakt {i}, bez kterého blok nedává smysl" for i in block_of(snap)["musi_byt"] if i not in ids]
    problems += [f"povinný fakt {r} není ve faktech" for r in snap["required"] if r not in ids]
    if not snap["required"]:
        problems.append("blok nemá povinné fakty")
    return {"pass": not problems, "problems": sorted(set(problems))}


def _fact_text(snap, fact, lang, filled: bool) -> str:
    if filled:
        return PH.sub(lambda m: snap["values"].get(m.group(1), {}).get(lang, ""), fact[lang])
    return PH.sub(" ", fact[lang])


def _check(snap: dict, sents: list, lang: str) -> dict:
    res = {"pass": False, "blocking": [], "warnings": [], "text": "", "sentences": 0, "words": 0}
    B, W = res["blocking"], res["warnings"]
    b, vals = block_of(snap), snap["values"]
    facts = {x["id"]: x for x in snap["facts"]}
    res["text"] = text = " ".join(s["filled"] for s in sents)
    res["sentences"] = n_s = len(sents)
    res["words"] = n_w = len(text.split())
    lo, hi = b["vet"]
    if not lo <= n_s <= hi:
        B.append(f"forma: {n_s} vět (povoleno {lo}–{hi})")
    limit = b.get("slov", RULES["limity"]["slov"])
    if n_w > limit:
        B.append(f"forma: {n_w} slov (nejvýše {limit})")

    # digits written literally in the facts ("100 tis.", "covid-19") are not new numbers
    literal = sorted({t for x in snap["facts"] for t in re.findall(r"\d+(?:[/.,]\d+)*", PH.sub(" ", x[lang]))},
                     key=len, reverse=True)
    lex = lexicon(snap, lang)
    named_weeks = set()
    said = {}

    for i, s in enumerate(sents, 1):
        declared = [d for d in s["facts"] if d in facts]
        bad = [d for d in s["facts"] if d not in facts]
        if bad:
            B.append(f"věta {i}: neexistující fakt {bad}")
        if not declared:
            B.append(f"věta {i}: neodvolává se na žádný fakt")
        for d in declared:
            slot = said.setdefault(d, {"keys": set(), "text": ""})
            slot["keys"] |= set(s["keys"])
            slot["text"] += " " + s["filled"]

        keys = s["keys"]
        unknown = [k for k in keys if k not in vals]
        if unknown:
            B.append(f"věta {i}: neznámý zástupný znak {unknown}")
        rest = PH.sub(" ", s["raw"])
        for tok in literal:
            rest = rest.replace(tok, " ")
        dm = re.search(r"[^ ]*\d[^ ]*", rest)
        if dm:
            B.append(f"věta {i}: číslo mimo fakta „{dm.group(0)}“")
        own_weeks = {vals[k]["week"] for k in keys if k in vals and is_label(k) and vals[k].get("week")}
        for k in keys:
            if k not in vals or is_label(k):
                continue
            if not any("{" + k + "}" in facts[d]["cs"] for d in declared):
                B.append(f"věta {i}: hodnota {{{k}}} bez odpovídajícího faktu v 'facts'")
            wk = vals[k].get("week")
            if b.get("tydny") and wk and wk not in own_weeks | named_weeks:
                B.append(f"věta {i}: hodnota {{{k}}} bez svého týdne")
        named_weeks |= own_weeks
        dup = re.search(r"\b(\w+)\s+\1\b", s["filled"], re.I)
        if dup and dup.group(1).lower() != "a":
            B.append(f"věta {i}: zdvojené slovo po dosazení „{dup.group(0)}“")

        words = PH.sub(BLANK, s["raw"])
        licensed = " ".join(_fact_text(snap, facts[d], lang, False) for d in declared).lower()
        for name, rx, cls in lex:
            for m in re.finditer(rx, words, re.I):
                if _negated(words, m.start(), m.end()):
                    continue
                if cls == "jen_z_faktu" and _stem(m.group(0)) in licensed:
                    continue
                B.append(f"věta {i}: zakázané ({name}) „{m.group(0)}“")
                break
        for name, e in RULES["posoudit"].items():
            m = re.search(e[lang], words, re.I)
            if m and _stem(m.group(0)) not in licensed:
                W.append(f"věta {i}: {name} „{m.group(0)}“ – posoudit")

    missing = []
    for fid in list(dict.fromkeys(snap["required"] + list(said))):
        if fid not in said:
            missing.append(fid)
            continue
        rule = RULES["fakta"].get(fid, {})
        fact_keys = [k for k in PH.findall(facts[fid]["cs"]) if not is_label(k)]
        problems = []
        need = [k for k in rule.get("hodnoty", []) if k in fact_keys]
        if need and not set(need) <= said[fid]["keys"]:
            problems.append("chybí hodnota " + ", ".join("{" + k + "}" for k in need if k not in said[fid]["keys"]))
        elif not need and fact_keys and not set(fact_keys) & said[fid]["keys"]:
            problems.append("neobsahuje žádnou hodnotu faktu")
        need_say = rule.get("rekni", {}).get(lang) or []
        if any(not re.search(rx, said[fid]["text"], re.I) for rx in ([need_say] if isinstance(need_say, str) else need_say)):
            problems.append("nezaznívá jeho obsah")
        if not problems:
            continue
        if fid in snap["required"]:
            missing.append(fid)
            B.append(f"povinný fakt {fid}: {'; '.join(problems)}")
        else:
            W.append(f"fakt {fid}: {'; '.join(problems)}")
    absent = [r for r in snap["required"] if r not in said]
    if absent:
        B.append(f"chybí povinné: {', '.join(absent)}")
    res["required_missing"] = missing

    sp = spelling(text, lang)
    if sp:   # names from the facts and values (genes, species, archives) are not typos
        known = (" ".join(x[lang] for x in snap["facts"]) + " " + " ".join(v[lang] for v in vals.values())).lower()
        sp = [w for w in sp if w.lower() not in known]
    if sp:
        W.append(f"pravopis: {', '.join(sp)}")
    res["pass"] = not B
    return res


def soft_limit(res: dict) -> dict:
    """Word limit exceeded by at most TOLERANCE_WORDS -> warning instead of blocking."""
    keep = []
    for b in res["blocking"]:
        m = _FORM_WORDS.fullmatch(b)
        if m and int(m[1]) <= int(m[2]) + TOLERANCE_WORDS:
            res["warnings"].append(f"{b}: v toleranci +{TOLERANCE_WORDS}")
        else:
            keep.append(b)
    res["blocking"] = keep
    res["pass"] = not keep
    return res


def validate(snap: dict, output, lang: str) -> dict:
    """Model output (raw text or parsed) -> {"pass", "blocking", "warnings", "text", "sentences" (list), ...}."""
    try:
        st = output if isinstance(output, dict) else parse_output(output)
    except Exception as e:
        return {"pass": False, "blocking": [f"struktura: {e}"], "warnings": [], "text": "", "sentences": [], "words": 0}
    warn = []
    if any(ch in s["text"] for s in st["sentences"] for ch in INVISIBLE):
        warn.append("neviditelné znaky v textu (odstraněny)")
        st = {"sentences": [{**s, "text": re.sub(f"[{INVISIBLE}]", "", s["text"])} for s in st["sentences"]]}
    sents = [{"raw": s["text"], "keys": PH.findall(s["text"]), "facts": list(s["facts"]),
              "filled": fill({"sentences": [s]}, snap, lang)} for s in st["sentences"]]
    res = soft_limit(_check(snap, sents, lang))
    res["warnings"] = warn + res["warnings"]
    res["sentence_count"] = res.pop("sentences")
    res["sentences"] = sentences(st, snap, lang)
    res["text"] = " ".join(s["text"] for s in res["sentences"])
    res["structured"] = st
    return res


__all__ = ["gate", "validate", "json_object", "TOLERANCE_WORDS"]
