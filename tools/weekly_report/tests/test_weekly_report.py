"""Offline tests of the weekly overview: synthetic chart files, fake model."""
import json

import pytest

from tools.llm_comments import loop as LP
from tools.weekly_report import issue as IS
from tools.weekly_report.__main__ import main, write_texts


def _disease(code, cs, en, n_2026, n_2025=None, ews_share=0):
    weeks = {"2026": {"n": n_2026, "ews": [0] * len(n_2026)}}
    if n_2025:
        weeks["2025"] = {"n": n_2025, "ews": [0] * len(n_2025)}
    return {"code": code, "name": {"cs": cs, "en": en}, "weeks": weeks,
            "last_week": {"n": n_2026[-1]},
            "last4": {"n": sum(n_2026[-4:]), "previous": sum(n_2026[-8:-4])},
            "ytd": {"ews_share": ews_share}}


@pytest.fixture
def charts(tmp_path):
    d = tmp_path / "charts"
    d.mkdir()
    isin = {"week": "2026-W51", "diseases": [
        _disease("B01", "Plané neštovice", "Chickenpox", [100] * 43 + [100, 100, 100, 100, 200, 200, 200, 200], ews_share=80),
        _disease("A37.0", "Černý kašel", "Whooping cough", [10] * 51),
        _disease("B15", "Hepatitida A", "Hepatitis A", [20] * 47 + [5, 5, 5, 5]),
    ]}
    (d / "isin_weekly.json").write_text(json.dumps(isin), encoding="utf-8")
    resp = {"week": "2026-W50", "lab_week": "2026-W50", "weeks": ["2026-W49", "2026-W50"], "provisional_weeks": [],
            "tiles": [{"id": "ili", "week": "2026-W50", "value": 60.0, "series": []}],
            "comment": {"cs": "Šablona.", "en": "Template.", "sentences": [], "origin": "template"},
            "facts": {"values": {"ili": {"raw": 60.0, "cs": "60,0", "en": "60.0", "week": "2026-W50"},
                                 "wk": {"raw": None, "cs": "7.–13. prosince", "en": "7–13 December", "week": "2026-W50"}},
                      "facts": [{"id": "ili_now", "kind": "measurement", "cs": "Týden {wk} – ILI {ili} na 100 tis.",
                                 "en": "Week of {wk} – ILI {ili} per 100,000."},
                                {"id": "source", "kind": "meta", "cs": "Zdroj ÚZIS.", "en": "Source ÚZIS."}],
                      "required": ["ili_now"]},
            "meta": {"title": "x", "source_ids": ["uzis-ili"]}}
    (d / "resp_overview.json").write_text(json.dumps(resp), encoding="utf-8")
    sig = {"target_period": "2025-12", "signals": [{"diagnoza": "B15", "score": 9}]}   # a year old: left out
    (d / "anomaly_signals.json").write_text(json.dumps(sig), encoding="utf-8")
    wsig = {"target_period": "2026-11", "n_series_scored": 154,
            "signals": [{"diagnoza": "B01", "diagnoza_nazev": "Plané neštovice", "kraj_nazev": "Praha", "score": 5, "observed": 9, "expected": 2},
                        {"diagnoza": "B02", "score": 3, "reporting_channel": {"robust": False}}]}
    (d / "anomaly_signals_weekly.json").write_text(json.dumps(wsig), encoding="utf-8")
    return d


def test_week_label_and_shift():
    assert IS.week_label("2026-W51") == {"cs": "14.–20.\u00a0prosince 2026", "en": "14–20\u00a0December 2026"}
    assert IS.shift("2026-W01", -1) == "2025-W52"
    assert IS.week_label("2026-W49")["cs"].startswith("30.\u00a0listopadu")


def test_recent_crosses_the_year():
    x = _disease("B01", "a", "a", [1, 2, 3], n_2025=list(range(100, 152)))
    counts, _ = IS._recent(x, 2026, 3, 5)
    assert counts == [150, 151, 1, 2, 3]


def test_issue_sections(charts):
    doc = IS.build(charts, as_of="2026-12-21")
    assert doc["week"] == "2026-W51" and doc["week_from"] == "2026-12-14" and doc["week_to"] == "2026-12-20"
    assert doc["resp"]["week"] == "2026-W50"
    isin = doc["isin"]
    assert len(isin["weeks"]) == 12 and isin["weeks"][-1] == "2026-W51"
    ids = [f["id"] for f in isin["facts"]["facts"]]
    assert ids[0] == "isin_top" and "isin_ews" in ids
    v = isin["facts"]["values"]
    assert v["name_1"]["cs"] == "plané neštovice" and v["dir_1"]["cs"] == "víc než"     # rises first
    assert v["dir_2"]["cs"] == "méně než"                                                  # hepatitis A falls
    assert "name_3" not in v                                                                # whooping cough is flat
    assert list(doc["signals"]) == ["weekly"]                                               # the stale month is dropped
    assert doc["signals"]["weekly"]["n_conclusive"] == 1 and doc["signals"]["weekly"]["n_undecided"] == 1
    assert doc["lead_facts"]["required"] == ["ili_now", "isin_move_1"]


def test_resp_too_old_is_left_out(charts):
    doc = IS.build(charts, week="2027-W05")
    assert doc["resp"] is None and doc["isin"] is None   # the summary is of another week


def test_fake_run_writes_once(charts, tmp_path, capsys):
    out = tmp_path / "tydny"
    assert main(["build", "--charts", str(charts), "--out", str(out), "--fake", "--as-of", "2026-12-21"]) == 0
    doc = json.loads((out / "2026-W51.json").read_text(encoding="utf-8"))
    assert set(doc["texts"]) == {"lead", "resp", "isin"}
    for by in doc["texts"].values():
        for e in by.values():
            assert e["text"] and e["basis"]
            assert not any("{" in f for b in e["basis"] for f in b["facts"])   # placeholders filled
    assert doc["bullets"]["cs"] and doc["llm"]["models"]["generator"] == "fake"
    (out / "2026-W51.json").write_text("{}", encoding="utf-8")
    main(["build", "--charts", str(charts), "--out", str(out), "--fake"])
    assert (out / "2026-W51.json").read_text(encoding="utf-8") == "{}"                     # published week kept
    assert "left as published" in capsys.readouterr().out


def test_failed_model_falls_back_to_template(charts):
    doc = IS.build(charts, as_of="2026-12-21")

    def broken(role, system, user):
        return {"role": role, "model": "x", "raw": "", "error": "boom", "seconds": 0.0}

    write_texts(doc, broken, {"generator": "x", "critic": "y"})
    assert doc["texts"]["resp"]["cs"] == {**doc["texts"]["resp"]["cs"], "origin": "template", "text": "Šablona."}
    lead = doc["texts"]["lead"]["en"]
    assert lead["origin"] == "template" and lead["text"].startswith("Week of 7–13 December – ILI 60.0")
    assert doc["llm"]["failed_calls"] > 0


def test_new_blocks_have_rules():
    from tools.llm_comments.rules import RULES, compose_system
    for block in ("tyden_souhrn", "tyden_isin"):
        assert block in RULES["bloky"]
        for lang in ("cs", "en"):
            assert compose_system({"blok": block, "values": {}, "facts": [], "required": []}, lang)
