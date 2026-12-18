"""Rules, prompts and rendering: what the model is asked, and how its answer becomes text.

`pravidla.yaml` is the single place the rules live. The system prompt is composed from it and the
validator (check.py) reads the same file, so the model is never told a rule the check does not
enforce, and the check never enforces a rule the model was not told. The file, the prompts and
this module are carried over from the measurement in `benchmarking_llm` (December 2026) with the
prompt variant that was measured ("v2"). Keys in the YAML are Czech because that is the measured
file; do not translate them, the prompt text depends on them.

The model never writes a number. It writes placeholders such as `{ili_now}` and `fill()` puts the
formatted value from the facts in their place.
"""
import json
import pathlib
import re

import yaml

HERE = pathlib.Path(__file__).resolve().parent
PROMPTS = HERE / "prompts"
LANGS = ("cs", "en")
PH = re.compile(r"\{([a-z][a-z0-9_]*)\}")
VARIANT = "v2"   # the measured prompt variant: digits from facts may be copied, a week is named once


def load_rules() -> dict:
    rules = yaml.safe_load((HERE / "pravidla.yaml").read_text(encoding="utf-8"))
    rules["bloky"] = {**rules["bloky"], **rules.pop("bloky_portal", {})}
    rules["fakta"] = {**rules["fakta"], **rules.pop("fakta_portal", {})}
    return rules


RULES = load_rules()


def prompt(name: str, lang: str) -> str:
    return (PROMPTS / f"{name}_{lang}.md").read_text(encoding="utf-8")


# ── messages ─────────────────────────────────────────────────────────────────

LABELS = {
    "cs": ("FAKTA", "HODNOTY", "POVINNÉ", "Napiš komentář podle pravidel. Vrať pouze JSON."),
    "en": ("FACTS", "VALUES", "REQUIRED", "Write the commentary following the rules. Return only JSON."),
}


def user_message(snap: dict, lang: str, ask: bool = True) -> str:
    """Facts, values and required IDs; nothing else. `ask=False` drops the closing instruction."""
    h_f, h_v, h_r, question = LABELS[lang]
    lines = [f"{h_f}:"]
    for f in snap["facts"]:
        lines.append(f"- [{f['id']}] {f[lang]}")
    lines += ["", f"{h_v}:"]
    for k in sorted({k for f in snap["facts"] for k in PH.findall(f[lang])}):
        lines.append(f"- {{{k}}} = {snap['values'][k][lang]}")
    lines += ["", f"{h_r}: " + ", ".join(snap["required"])]
    if ask:
        lines += ["", question]
    return "\n".join(lines)


def compose_system(snap: dict, lang: str) -> str:
    """System prompt of the generator: shared frame + the block's task, rules, terms and form."""
    b, sp = RULES["bloky"][snap["blok"]], RULES["spolecne"]
    var, tv = RULES["varianty"][VARIANT], RULES["texty_variant"]
    # A rule about a placeholder this state of the data does not have (e.g. {trend} without a trend
    # estimate) would lead the model to use a value that does not exist.
    own = [r for r in b["pravidla"][lang] if all(k in snap["values"] for k in PH.findall(r))]
    rules = list(sp["pravidla"][lang]) + own
    for name in sp["zakazane"] + b.get("zakazane", []) + b.get("jen_z_faktu", []):
        rules.append(RULES["slovnik"][name]["modelu"][lang])
    weeks = tv["tydny_volne"][lang] if var.get("tydny") == "volne" else sp["tydny"][lang]
    lim = {**RULES["limity"], **{k: b[k] for k in ("slov", "cil_slov") if k in b}}
    form = b["forma"][lang] + "\n\n" + sp["forma"][lang].replace("{cil_slov}", lim["cil_slov"]) \
        .replace("{slov}", str(lim["slov"]))
    example = b["priklad"] if b["priklad"] in snap["values"] else next(iter(sorted(snap["values"])), "hodnota")
    text = prompt("system", lang)
    for mark, value in (("{{UKOL}}", b["ukol"][lang]), ("{{PRIKLAD}}", "{" + example + "}"),
                        ("{{TYDNY}}", "- " + weeks if b.get("tydny") else ""),
                        ("{{CISLICE}}", tv["cislice"][lang] if var.get("cislice") else ""),
                        ("{{PRAVIDLA}}", "\n".join(f"{i}. {r}" for i, r in enumerate(rules, 1))),
                        ("{{POJMY}}", "\n".join(f"- {p}" for p in b["pojmy"][lang])),
                        ("{{FORMA}}", form)):
        text = text.replace(mark, value)
    return text.replace("\n\n\n", "\n\n").strip() + "\n"


def system_for_critic(snap: dict, lang: str) -> str:
    """
    The author's brief without the output-format section (JSON, placeholders, "no digits"). The
    critic reads text with the values filled in; the rule about digits would lead it to false
    findings. Rules, terms and form stay word for word, with the same numbering.
    """
    return re.sub(r"\n# (?:Výstup|Output)\n.*?(?=\n# )", "\n", compose_system(snap, lang), flags=re.S).strip()


# ── model output ─────────────────────────────────────────────────────────────

def json_object(raw: str) -> dict:
    """The JSON object in a model answer; tolerates a ```json fence and text around it."""
    t = re.sub(r"^```(?:json)?\s*|\s*```$", "", (raw or "").strip())
    a, b = t.find("{"), t.rfind("}")
    if a < 0 or b < 0:
        raise ValueError("no JSON object in the answer")
    t = t[a:b + 1]
    try:
        return json.loads(t)
    except json.JSONDecodeError:
        # GLM writes Czech quotes „…" with an ASCII closing quote, which ends the JSON string.
        return json.loads(re.sub(r'„([^"“„\n]{0,300})"', r"„\1“", t))


def parse_output(raw: str) -> dict:
    """Model answer -> {"sentences": [{"text", "facts"}]} or ValueError."""
    obj = json_object(raw)
    sents = obj.get("sentences")
    if not isinstance(sents, list) or not sents:
        raise ValueError("missing 'sentences'")
    for s in sents:
        if not isinstance(s, dict) or not isinstance(s.get("text"), str) or not isinstance(s.get("facts", []), list):
            raise ValueError("bad sentence item")
    return {"sentences": [{"text": s["text"].strip(), "facts": [str(x) for x in s.get("facts", [])]} for s in sents]}


def fill(structured: dict, snap: dict, lang: str) -> str:
    """Placeholders -> formatted values. An unknown placeholder stays visible as ⟦key⟧ (and is blocked)."""
    vals = snap["values"]
    out = []
    for s in structured["sentences"]:
        text = PH.sub(lambda m: vals[m.group(1)][lang] if m.group(1) in vals else f"⟦{m.group(1)}⟧", s["text"])
        text = re.sub(r"\s+", " ", text).strip()
        if text and text[-1] not in ".!?":
            text += "."
        out.append(text)
    return " ".join(out)


def capitalise(sentence: str) -> str:
    """First letter of a sentence upper-case ("week 08/18 was…" after filling a value at the start)."""
    for i, ch in enumerate(sentence):
        if ch.isalpha():
            return sentence[:i] + ch.upper() + sentence[i + 1:]
        if not (ch.isspace() or ch in "„“\"'(«"):
            return sentence
    return sentence


def sentences(structured: dict, snap: dict, lang: str) -> list:
    """[{"text": sentence with values, "facts": [...]}] as published."""
    return [{"text": capitalise(fill({"sentences": [s]}, snap, lang)), "facts": list(s["facts"])}
            for s in structured["sentences"]]
