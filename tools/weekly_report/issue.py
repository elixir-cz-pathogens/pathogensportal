"""One issue of the weekly overview, built from the chart JSON as it stands.

An issue is a frozen record: the figures it was written from travel with it (the respiratory
tiles, 12 weeks of the 11 ÚZIS diseases, the latest signals), because the chart files are
overwritten every hour and an archived week must not change under its text.

Sections and where they come from (all produced by pathogensportal-db):

  resp     resp_overview.json, copied whole. Its facts block is the measured `resp_overview`
           block of tools/llm_comments, so the text of this section is written under the same
           rules as the comment above the respiratory overview.
  isin     isin_weekly.json: the week's three diseases with most reports and the diseases whose
           count over the last four weeks moved against the four weeks before (direction
           computed here, the model only carries it).
  signals  anomaly_signals.json and anomaly_signals_weekly.json: counts and the strongest
           conclusive signals. No text from a model: the signals are monthly and the page links
           to them.
  lead     two or three sentences over the whole week, from facts of the two sections above.

Nothing here calls a model; see __main__.py.
"""
from __future__ import annotations

import datetime as dt
import re
import json
import math
from pathlib import Path

SCHEMA = 1
RECENT_WEEKS = 12          # bars per disease in the isin section
RESP_MAX_AGE_DAYS = 21     # an older respiratory week (summer: ILI/ARI not reported) is left out
MOVE_MIN = 30              # four-week counts below this are noise for a "change"
MOVE_UP, MOVE_DOWN = 1.25, 0.8
MOVES_MAX = 3
EWS_MAJORITY = 50.0

MONTHS_CS = ["ledna", "února", "března", "dubna", "května", "června", "července", "srpna", "září",
             "října", "listopadu", "prosince"]
MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September",
             "October", "November", "December"]
NBSP = "\u00a0"


# ── weeks ────────────────────────────────────────────────────────────────────

def parse_week(key: str) -> tuple[int, int]:
    y, w = key.split("-W")
    return int(y), int(w)


def monday(key: str) -> dt.date:
    y, w = parse_week(key)
    return dt.date.fromisocalendar(y, w, 1)


def week_label(key: str) -> dict:
    """"14.–20. prosince 2026" / "14–20 December 2026"; across months both month names."""
    a = monday(key)
    b = a + dt.timedelta(days=6)
    if a.month == b.month:
        cs = f"{a.day}.–{b.day}.{NBSP}{MONTHS_CS[b.month - 1]} {b.year}"
        en = f"{a.day}–{b.day}{NBSP}{MONTHS_EN[b.month - 1]} {b.year}"
    else:
        cs = f"{a.day}.{NBSP}{MONTHS_CS[a.month - 1]} – {b.day}.{NBSP}{MONTHS_CS[b.month - 1]} {b.year}"
        en = f"{a.day}{NBSP}{MONTHS_EN[a.month - 1]} – {b.day}{NBSP}{MONTHS_EN[b.month - 1]} {b.year}"
    return {"cs": cs, "en": en}


def shift(key: str, weeks: int) -> str:
    d = monday(key) + dt.timedelta(weeks=weeks)
    y, w, _ = d.isocalendar()
    return f"{y}-W{w:02d}"


# ── values ───────────────────────────────────────────────────────────────────

def _num(n: float, lang: str) -> str:
    s = f"{int(round(n)):,}"
    return s.replace(",", NBSP) if lang == "cs" else s


def value(cs: str, en: str, raw=None, week: str | None = None) -> dict:
    return {"raw": raw, "cs": cs, "en": en, "week": week}


def count(n: float, week: str | None = None) -> dict:
    return value(_num(n, "cs"), _num(n, "en"), raw=n, week=week)


def _lower_first(s: str) -> str:
    # "Plané neštovice" mid-sentence; acronyms and proper names ("RSV", "Lymeská") are not in the list
    return s[:1].lower() + s[1:] if s[:2] != s[:2].upper() else s


def load(charts: Path, name: str) -> dict | None:
    p = charts / f"{name}.json"
    try:
        d = json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    return d if isinstance(d, dict) else None


# ── respiratory ──────────────────────────────────────────────────────────────

RESP_KEYS = ("week", "lab_week", "weeks", "provisional_weeks", "tiles", "facts", "comment")


def resp_section(charts: Path, week: str) -> dict | None:
    d = load(charts, "resp_overview")
    if not d or not isinstance(d.get("facts"), dict) or not d.get("week"):
        return None
    age = (monday(week) - monday(d["week"])).days
    if age > RESP_MAX_AGE_DAYS:
        return None
    out = {k: d[k] for k in RESP_KEYS if k in d}
    meta = d.get("meta") or {}
    out["meta"] = {k: meta[k] for k in ("title", "source_ids", "licence") if k in meta}
    return out


# ── 11 diseases of the weekly ÚZIS summary ───────────────────────────────────

def _recent(disease: dict, year: int, wk: int, n: int) -> tuple[list, list]:
    """Last n weekly counts (and EWS parts) up to week `wk` of `year`, across the year boundary."""
    counts, ews = [], []
    y, w = year, wk
    weeks = disease.get("weeks") or {}
    while len(counts) < n:
        cur = weeks.get(str(y)) or {}
        nn, ee = cur.get("n") or [], cur.get("ews") or []
        if w < 1:
            y -= 1
            prev = weeks.get(str(y)) or {}
            if not prev:
                break
            w = len(prev.get("n") or [])
            continue
        counts.insert(0, nn[w - 1] if w - 1 < len(nn) else None)
        ews.insert(0, ee[w - 1] if w - 1 < len(ee) else None)
        w -= 1
    return counts, ews


# The dashboard each of the 11 diseases is shown on in full.
DASHBOARD = {"B01": "infectious-diseases-childhood", "B02": "infectious-diseases-childhood",
             "B05": "infectious-diseases-childhood", "B26": "infectious-diseases-childhood",
             "A37.0": "infectious-diseases-childhood", "B27": "infectious-diseases-childhood",
             "A69.2": "infectious-diseases-vector", "B86": "infectious-diseases-skin",
             "A04.5": "infectious-diseases-gastro", "A02": "infectious-diseases-gastro",
             "B15": "infectious-diseases-hepatitis"}


def isin_section(charts: Path) -> dict | None:
    d = load(charts, "isin_weekly")
    if not d or not d.get("diseases") or not d.get("week"):
        return None
    week = d["week"]
    year, wk = parse_week(week)
    diseases = []
    for x in d["diseases"]:
        last4 = x.get("last4") or {}
        series, ews = _recent(x, year, wk, RECENT_WEEKS)
        diseases.append({
            "code": x["code"], "name": x["name"],
            "last_week": (x.get("last_week") or {}).get("n"),
            "n4": last4.get("n"), "p4": last4.get("previous"),
            "ews_share": (x.get("ytd") or {}).get("ews_share"),
            "series": series, "ews": ews,
            "dashboard": DASHBOARD.get(x["code"], "infectious-diseases"),
        })
    return {"week": week, "first_week": shift(week, -(RECENT_WEEKS - 1)), "diseases": diseases,
            "weeks": [shift(week, i - RECENT_WEEKS + 1) for i in range(RECENT_WEEKS)],
            "facts": isin_facts(week, diseases)}


def _direction(n4, p4) -> str | None:
    if n4 is None or p4 is None or max(n4, p4) < MOVE_MIN:
        return None
    if p4 == 0 or n4 / p4 >= MOVE_UP:
        return "up"
    if n4 / p4 <= MOVE_DOWN:
        return "down"
    return None


DIR = {"up": ("víc než", "more than"), "down": ("méně než", "fewer than")}


def isin_facts(week: str, diseases: list) -> dict:
    lab = week_label(week)
    values = {"wk_isin": value(lab["cs"].rsplit(" ", 1)[0], lab["en"].rsplit(" ", 1)[0], week=week)}
    facts, required = [], []

    top = sorted((x for x in diseases if x["last_week"]), key=lambda x: -x["last_week"])[:3]
    if top:
        for i, x in enumerate(top, 1):
            values[f"top{i}"] = value(_lower_first(x["name"]["cs"]), _lower_first(x["name"]["en"]))
            values[f"n{i}"] = count(x["last_week"], week)
        names_cs = ", ".join(f"{{top{i}}} ({{n{i}}})" for i in range(1, len(top) + 1))
        facts.append({"id": "isin_top", "kind": "measurement",
                      "cs": f"Týden {{wk_isin}} – nejvíc hlášených případů z 11 sledovaných nemocí: {names_cs}.",
                      "en": f"Week of {{wk_isin}} – most reported cases among the 11 diseases followed: {names_cs}."})
        required.append("isin_top")

    moves = []
    for x in diseases:
        d = _direction(x["n4"], x["p4"])
        if d:
            moves.append((d, abs(math.log((x["n4"] + 1) / (x["p4"] + 1))), x))
    moves.sort(key=lambda m: (m[0] != "up", -m[1]))
    for i, (d, _, x) in enumerate(moves[:MOVES_MAX], 1):
        values[f"name_{i}"] = value(_lower_first(x["name"]["cs"]), _lower_first(x["name"]["en"]))  # fill() capitalises a sentence start
        values[f"n4_{i}"] = count(x["n4"], week)
        values[f"p4_{i}"] = count(x["p4"])
        values[f"dir_{i}"] = value(*DIR[d])
        facts.append({"id": f"isin_move_{i}", "kind": "measurement",
                      "cs": f"{{name_{i}}}: za čtyři týdny do {{wk_isin}} {{n4_{i}}} hlášených případů, "
                            f"{{dir_{i}}} za čtyři týdny před nimi ({{p4_{i}}}).",
                      "en": f"{{name_{i}}}: {{n4_{i}}} reported cases in the four weeks to {{wk_isin}}, "
                            f"{{dir_{i}}} in the four weeks before ({{p4_{i}}})."})
        if i == 1:
            required.append("isin_move_1")

    ews = [x for x in diseases if (x["ews_share"] or 0) >= EWS_MAJORITY]
    if ews:
        values["ews_names"] = value(", ".join(_lower_first(x["name"]["cs"]) for x in ews),
                                    ", ".join(_lower_first(x["name"]["en"]) for x in ews))
        facts.append({"id": "isin_ews", "kind": "caveat",
                      "cs": "U nemocí {ews_names} vzniká většina letošních záznamů z hlášení EWS, které se používá "
                            "od července 2025; s předchozími roky se jejich počty srovnávat nedají.",
                      "en": "For {ews_names}, most of this year's records come from EWS reports, in use since "
                            "July 2025; their numbers cannot be compared with previous years."})
    facts.append({"id": "isin_source", "kind": "source",
                  "cs": "Údaje jsou z týdenního souhrnu ÚZIS: hlášené případy 11 sledovaných nemocí.",
                  "en": "The figures come from the weekly ÚZIS summary: reported cases of 11 diseases."})
    return {"values": values, "facts": facts, "required": required}


# ── signals (no model text) ──────────────────────────────────────────────────

def _undecided(s: dict) -> bool:
    ch = s.get("reporting_channel")
    return bool(ch and not ch.get("robust"))


def _signal_row(s: dict) -> dict:
    return {"diagnosis": {"cs": s.get("diagnoza_nazev"), "en": s.get("diagnoza_nazev_en") or s.get("diagnoza_nazev")},
            "region": {"cs": s.get("kraj_nazev"), "en": s.get("kraj_nazev_en") or s.get("kraj_nazev")},
            "code": s.get("diagnoza"), "region_code": s.get("kraj_kod"),
            "observed": s.get("observed"), "expected": s.get("expected"), "threshold": s.get("threshold"),
            "score": s.get("score"), "type": s.get("type")}


SIGNALS_MAX_MONTHS = 3      # a month older than this is history, not news of the week


def _months_before(period: str, week: str) -> int:
    y, m = (int(x) for x in period.split("-")[:2])
    d = monday(week)
    return (d.year - y) * 12 + d.month - m


def signals_section(charts: Path, week: str) -> dict | None:
    out = {}
    for key, name in (("all", "anomaly_signals"), ("weekly", "anomaly_signals_weekly")):
        d = load(charts, name)
        if not d or not d.get("target_period"):
            continue
        if _months_before(d["target_period"], week) > SIGNALS_MAX_MONTHS:
            continue
        sig = d.get("signals") or []
        conclusive = [s for s in sig if not _undecided(s) and s.get("fdr_pass", True)]
        conclusive.sort(key=lambda s: (s.get("score") is None, -(s.get("score") or 0), -(s.get("observed") or 0)))
        out[key] = {"period": d["target_period"], "n_series": d.get("n_series_scored"),
                    "n_signals": len(sig), "n_conclusive": len(conclusive),
                    "n_undecided": sum(1 for s in sig if _undecided(s)),
                    "top": [_signal_row(s) for s in conclusive[:5]]}
    return out or None


# ── lead ─────────────────────────────────────────────────────────────────────

LEAD_FROM_RESP = ("ili_now", "level_now", "trend", "flu_pos", "flu_dir", "cov_cases", "hosp_new", "caveat_provisional")
LEAD_REQUIRED_RESP = ("ili_now", "level_now", "trend")


def lead_facts(resp: dict | None, isin: dict | None) -> dict | None:
    values, facts, required = {}, [], []
    if resp:
        f = resp["facts"]
        chosen = [x for x in f["facts"] if x["id"] in LEAD_FROM_RESP]
        facts += chosen
        values.update(f["values"])
        required += [i for i in LEAD_REQUIRED_RESP if any(x["id"] == i for x in chosen)]
    if isin:
        f = isin["facts"]
        ids = [x["id"] for x in f["facts"]]
        pick = "isin_move_1" if "isin_move_1" in ids else ("isin_top" if "isin_top" in ids else None)
        facts += [x for x in f["facts"] if x["id"] in ("isin_top", "isin_move_1", "isin_ews")]
        values.update(f["values"])
        if pick:
            required.append(pick)
    if not required:
        return None
    return {"values": values, "facts": facts, "required": required}


def fill(text: str, values: dict, lang: str) -> str:
    t = re.sub(r"\{([a-z][a-z0-9_]*)\}", lambda m: values.get(m.group(1), {}).get(lang, ""), text)
    return t[:1].upper() + t[1:]


def template_text(facts: dict, lang: str) -> str:
    """The fallback: the required facts with their values, sentence by sentence."""
    by = {x["id"]: x for x in facts["facts"]}
    return " ".join(fill(by[fid][lang], facts["values"], lang) for fid in facts["required"])


def basis(facts: dict, sentences: list | None, lang: str) -> list:
    """Each sentence with the facts it rests on, filled: the reader's "what is this based on"."""
    by = {x["id"]: x for x in facts["facts"]}
    if not sentences:
        sentences = [{"text": fill(by[f][lang], facts["values"], lang), "facts": [f]} for f in facts["required"]]
    return [{"text": s.get("text") or s.get(lang, ""),
             "facts": [fill(by[f][lang], facts["values"], lang) for f in s.get("facts", []) if f in by]}
            for s in sentences]


def bullets(facts: dict, lang: str) -> list[str]:
    """Variant C: the lead's facts as a list, no model involved."""
    return [fill(x[lang], facts["values"], lang) for x in facts["facts"] if x.get("kind") not in ("source", "meta")]


# ── the issue ────────────────────────────────────────────────────────────────

def issue_week(charts: Path) -> str | None:
    """The latest closed week the data cover: the ÚZIS summary, else the COVID-19 tile."""
    d = load(charts, "isin_weekly")
    if d and d.get("week"):
        return d["week"]
    r = load(charts, "resp_overview")
    if r:
        weeks = [t.get("week") for t in r.get("tiles", []) if t.get("week")]
        if weeks:
            return max(weeks)
    return None


def build(charts: Path, week: str | None = None, as_of: str | None = None, backfilled: dict | None = None) -> dict:
    week = week or issue_week(charts)
    if not week:
        raise ValueError("data have no week (isin_weekly.json / resp_overview.json missing)")
    resp = resp_section(charts, week)
    isin = isin_section(charts)
    if isin and isin["week"] != week:
        isin = None                       # a summary of another week does not belong to this issue
    sources = sorted(set(((resp or {}).get("meta") or {}).get("source_ids", [])) |
                     ({"uzis-isin-weekly"} if isin else set()))
    return {
        "schema": SCHEMA,
        "week": week,
        "week_from": monday(week).isoformat(),
        "week_to": (monday(week) + dt.timedelta(days=6)).isoformat(),
        "label": week_label(week),
        "data_as_of": as_of or dt.date.today().isoformat(),
        "backfilled": backfilled,
        "resp": resp,
        "isin": isin,
        "signals": signals_section(charts, week),
        "lead_facts": lead_facts(resp, isin),
        "sources": sources,
        "texts": {},
    }
