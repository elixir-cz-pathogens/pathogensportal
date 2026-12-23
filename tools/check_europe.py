#!/usr/bin/env python3
"""Check both languages after 'hugo --minify'. Uses tools/requirements.txt.

An older data release may legitimately contain none or only some of these
files. Pass --complete to require all six when checking a release candidate.
"""
import argparse
import json
from pathlib import Path
from urllib.parse import urlparse

from bs4 import BeautifulSoup
import yaml

FRONT = Path(__file__).resolve().parents[1] / "frontend"
PAGES = {
    "infectious-diseases-vector": ["tbe", "papers"],
    "infectious-diseases-gastro": ["salmonellosis", "shigellosis"],
    "influenza-surveillance": ["flu"],
    "wastewater-monitoring": ["sweden"],
}


def check(condition, message):
    if not condition:
        raise ValueError(message)


def check_ratio(text, numerator, denominator, lang, label):
    """Check both counts, number grouping and the locale-specific separator."""
    numbers = [f"{int(n):,}" for n in (numerator, denominator)]
    if lang == "cs":
        numbers = [n.replace(",", "\u00a0") for n in numbers]
        allowed = (" z\u00a0", " ze\u00a0")
    else:
        allowed = (" / ",)
    check(text in [sep.join(numbers) for sep in allowed], f"{label}: incorrect counts {text!r}")


def check_gastro(pages, soup, expected, lang):
    """The overview and heading must also work with just one data file."""
    overview = BeautifulSoup((pages / "infectious-diseases/index.html").read_text(encoding="utf-8"), "html.parser")
    link = overview.select_one('a[href$="#europe-gastro"]')
    heading = soup.select_one("#europe-gastro-title")
    check(bool(heading) == bool(link) == bool(expected), f"{lang}: wrong gastro heading or link")
    if expected:
        for disease, stem in (("salmonellosis", "salmonelóz"), ("shigellosis", "shigelóz")):
            name = stem if lang == "cs" else disease
            for node in (heading, link):
                check((name in node.get_text().lower()) == ("europe_" + disease in expected),
                      f"{lang}: wrong disease in {node.get_text()!r}")


def verify(public, complete=False):
    registry = {s["id"]: s for s in yaml.safe_load((FRONT / "data/sources.yaml").read_text(encoding="utf-8"))}
    for lang in ("cs", "en"):
        pages = public / ("en" if lang == "en" else "") / "dashboards"
        shown = 0
        for slug, names in PAGES.items():
            label = f"{lang}/{slug}"
            html = (pages / slug / "index.html").read_text(encoding="utf-8")
            soup = BeautifulSoup(html, "html.parser")
            files = {f"europe_{name}": public / f"data/charts/europe_{name}.json" for name in names}
            expected = {key for key, path in files.items() if path.is_file()}
            check(not complete or len(expected) == len(files), f"{label}: missing {files.keys() - expected}")
            if slug == "infectious-diseases-gastro":
                check_gastro(pages, soup, expected, lang)
            panels = soup.select("[data-eu-panel]")
            embedded = [json.loads(p.select_one("[data-eu-json]").string) for p in panels]
            check([d["meta"]["chart_id"] for d in embedded] == [k for k in files if k in expected],
                  f"{label}: unexpected European panels")
            distributions = set()
            for script in soup.select('script[type="application/ld+json"]'):
                record = json.loads(script.string)
                if record.get("@type") == "Dataset":
                    distributions.update(Path(urlparse(x["contentUrl"]).path).name for x in record["distribution"])
            for p, d in zip(panels, embedded, strict=True):
                key = d["meta"]["chart_id"]
                file = files[key]
                check(d == json.loads(file.read_text(encoding="utf-8")), f"{label}: stale {key} in page")
                url = p.select_one(".eu-files a[download]")["href"]
                check(file.name in distributions and url.endswith("/data/charts/" + file.name),
                      f"{label}: missing download or structured data for {key}")
                for source in d["meta"]["sources"]:
                    info = registry[source["id"]]
                    check("/dashboards/" + slug in [s.rstrip("/") for s in info["pages"]],
                          f"{label}: source missing from catalogue")
                    check(info["licence"]["url"] == source["licence"]["url"] and
                          p.find("a", href=info["licence"]["url"]), f"{label}: licence differs from source")
                    if lang == "cs":
                        name = info["licence"]["name"]
                        text = name["cs"] if isinstance(name, dict) else name
                        link = p.select_one(f'.eu-foot a[href="{info["licence"]["url"]}"]')
                        check(link and link.get_text() == text, f"{label}: wrong Czech licence label")
                    check(source["citation"] in p.get_text(), f"{label}: missing citation for {source['id']}")
                if "years" in d:
                    check(len(p.select("table[data-no-datatable] tbody tr")) == 12, f"{label}: missing months")
                    for system in ("cz", "chfl"):
                        n = sum(sum(row[8:11]) for row in d[system])
                        total = sum(map(sum, d[system]))
                        figures = p.select_one(f'[data-eu-share="{system}"]')
                        check_ratio(figures.select_one("[data-eu-count]").get_text(strip=True), n, total, lang, label)
                        check(figures.b.get_text().endswith("\u00a0%" if lang == "cs" else "%"),
                              f"{label}: percentage is not localised")
                if "weeks" in d:
                    weeks = d["weeks"]
                    if lang == "cs":
                        weeks = [f"{int(w[6:])}.\u00a0týden {w[:4]}" for w in weeks]
                    check([opt.get_text() for opt in p.select("[data-eu-date] option")] == weeks,
                          f"{label}: wrong weeks in selector")
                    check([th.get("aria-label") for th in p.select(".eu-flu thead th")[1:]] == weeks,
                          f"{label}: wrong accessible week labels")
                    for country, row in d["values"].items():
                        cells = p.select(f'tr[data-country="{country}"] td')
                        check(len(cells) == len(d["weeks"]), f"{label}: missing week")
                        for td, cell in zip(cells, row, strict=True):
                            if cell == "conflict":
                                check("eu-conflict" in td["class"], f"{label}: hidden conflict")
                            elif cell[0] is None:
                                check("eu-missing" in td["class"], f"{label}: missing value rendered as zero")
                            else:
                                check_ratio(td["title"], cell[1], cell[2], lang, label)
                if "dates" in d:
                    matrix = ["".join(c["data-result"] for c in r.select("td")) for r in p.select(".eu-se tbody tr")]
                    check(matrix == d["results"]["fluA"], f"{label}: invalid initial wastewater grid")
                if "articles" in d:
                    check([a["href"] for a in p.select(".eu-papers a")] ==
                          [f"https://pubmed.ncbi.nlm.nih.gov/{a['pmid']}/" for a in d["articles"]],
                          f"{label}: wrong article links")
            if slug == "infectious-diseases-vector":
                summary = soup.select_one("#europe-studies summary")
                check(summary and "One Health" in " ".join(summary.get_text().split()), f"{label}: One Health missing")
                check(soup.select_one('.eu-search a[href^="https://pubmed.ncbi.nlm.nih.gov/"]'),
                      f"{label}: missing independent PubMed search")
            if slug == "wastewater-monitoring":
                map_link = soup.find("a", href="https://arcg.is/PyKSy1")
                check(map_link and "SARS-CoV-2" in map_link.get_text(), f"{label}: Czech map missing or unclear")
                check(soup.select_one('a[href^="https://szu.gov.cz/"][href*="polioviru-v-odpadnich-vodach"]'),
                      f"{label}: missing separate poliovirus surveillance link")
            shown += len(panels)
        print(f"{lang}: {shown} European panels, source credits, files and external fallbacks verified")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--public", type=Path, default=FRONT / "public")
    parser.add_argument("--complete", action="store_true")
    args = parser.parse_args()
    verify(args.public, args.complete)
