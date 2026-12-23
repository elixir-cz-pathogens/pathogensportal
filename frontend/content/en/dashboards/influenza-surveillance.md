---
title: "Influenza and respiratory viruses"
origin: aggregated
description: "Virological surveillance of influenza and respiratory viruses in the Czech Republic — seasonal overviews 2012–2026, NIPH/NRL data."
image: "/images/cards/flu.webp"
highlight: true
tags: ["influenza", "RSV", "surveillance", "NIPH", "Czech Republic"]
data_source: '<a href="https://szu.gov.cz/publikace-szu/data/akutni-respiracni-infekce-chripka/" target="_blank">NIPH — National Reference Laboratory for Influenza</a> · positivity: <a href="https://www.who.int/tools/flunet" target="_blank">WHO FluNet</a>, <a href="https://erviss.org/" target="_blank">ECDC ERVISS</a> · reported cases and hospitals: <a href="https://www.nzip.cz/data/2860-respiracni-infekce-denni-reporting-esurveillance-datovy-souhrn" target="_blank">ÚZIS e-surveillance</a>'
update_from: "flu_weekly.json"
update_read: "week"
---

### This week

{{< resp part="overview" >}}

---

{{% if-data file="esurv_hosp_current.json" %}}
### Reported cases and hospitals

The daily ÚZIS report is one to two weeks fresher than the weekly data above. It is not the rate
from selected practices but the automated reports of all connected physicians, so it is not
compared with the epidemic threshold.

{{< chart id="fluCasesDaily" src="/data/charts/esurv_cases.json" series="0" type="line" title="Influenza reported by physicians — 7-day sum" height="280" note="Absolute counts of influenza cases reported by physicians, sum over the 7 days ending on the given day, all of Czechia, daily ÚZIS e-surveillance report. A public holiday lowers the sum." >}}

How many patients with influenza and with RSV were in hospital on the same day, from the daily
ÚZIS report with the state as of yesterday. These are automated reports of the connected
hospitals, and every hospital stay during which the infection was recorded is counted. Cases
reported by physicians, intensive-care admissions and vaccination are on the dashboard
[Respiratory infections — daily overview and hospitals](/en/dashboards/respiratory-daily/).

{{< chart id="fluHospDaily" src="/data/charts/esurv_hosp_current.json" series="0,2" type="line" title="In hospital with influenza and RSV — daily count" height="300" note="Absolute counts of patients in hospital at the same time, all of Czechia, daily ÚZIS e-surveillance report. The influenza series starts on 18 October 2025." >}}

---
{{% /if-data %}}

### Which influenza types are circulating

For some specimens laboratories determine whether the virus is influenza A or B and, for influenza A, its subtype.
The chart shows weekly detections in the running and the previous season; the bars below it show the subtype shares by season.

{{< resp part="types" note="Absolute counts of laboratory detections per calendar week, whole country, ECDC ERVISS data (non-sentinel laboratories). “A, subtype not determined” are influenza A detections for which the laboratory did not determine the subtype. Counts grow with testing volume, so seasons cannot be compared by them. The latest two weeks are still being completed." note_seasons="Season = week 40 to week 39 of the following year. The subtype is determined for only some specimens and they are not selected at random, so the share need not reflect all patients. With fewer than 30 subtyped detections the share is not drawn." >}}

---

### Seasonal influenza overview

Laboratory-confirmed influenza A and B cases across the seasons from 2012/13 to the current one.
The decline in the 2020/21 and 2021/22 seasons coincides in time with the COVID-19
countermeasures (masks, contact restrictions). The running season is updated
continuously, so its column keeps growing during the winter.

{{< chart id="fluSeason" src="/data/charts/flu_season_overview.json" type="bar" title="Influenza A vs. B — totals per season" height="360"  note="Absolute counts of laboratory-confirmed detections per season, whole country. These are tested samples, not an estimate of total illness in the population." >}}

---

### Weekly course of the running season

Laboratory detections by calendar week, from the NRL's weekly PDF reports —
updated every week, including over the summer.

{{< chart id="fluWeekly" src="/data/charts/flu_weekly.json" type="line" title="Weekly detections — current season" height="340" note="Absolute counts of laboratory detections per calendar week, whole country. Influenza A includes the H1N1pdm and H3N2 subtypes." >}}

---

### Positivity of laboratory specimens

Detection counts grow with the amount of testing — and testing keeps growing: about
16,000 specimens in the 2021/22 season, over 65,000 in 2024/25. Counts therefore cannot
tell whether this season was stronger than the last one. **Positivity**, the share of
positive specimens among those tested, depends less on the testing volume and therefore allows
seasons to be compared.

{{< chart id="fluPositivitySeasons" src="/data/charts/flu_positivity_seasons.json" type="line" title="Influenza positivity by week of the season" height="360" note="Share of specimens positive for influenza among those tested in the laboratory (non-sentinel system), in percent; each line is one season, the X axis runs from week 40 to week 20. Seasons from 2021/22 — before that, a few hundred hand-picked specimens were tested and the percentages are not comparable. Weeks with fewer than 30 specimens are not shown." >}}

The weekly series shows the three main respiratory viruses side by side. Influenza and RSV are
computed from the same specimens tested, SARS-CoV-2 had its own number of specimens. Hover over a point or tap it to see how many specimens
the percentage comes from.

{{< chart id="fluPositivityWeekly" src="/data/charts/flu_positivity_weekly.json" type="line" title="Weekly positivity — influenza, RSV, SARS-CoV-2" height="340" note="Share of positive specimens among those tested, in percent, whole country, ECDC ERVISS data. The series starts in week 1/2025, since when ERVISS continuously reports the number of specimens tested for RSV. SARS-CoV-2 ends in week 33/2026: from the following week a different number of tested specimens is reported and the figures do not continue the series. The last 2–3 weeks are missing until the laboratories report their results." >}}

{{< europe part="flu" src="/data/charts/europe_flu.json" >}}

---

### Respiratory viruses by season

All monitored respiratory viruses (influenza, RSV, rhinoviruses, coronaviruses,
adenoviruses…) across the seasons. The weekly course of the current season by region
is on the [Influenza — regional surveillance](/en/dashboards/influenza-regional/) page.

{{< chart id="fluResp" src="/data/charts/flu_respiratory_all.json" type="bar" title="Respiratory viruses — detections per season" height="420"  note="Absolute counts of laboratory detections of each virus per season, whole country." >}}

---

### Methodology and limitations

The data come from the **NRL for influenza and non-influenza respiratory viruses**
at the National Institute of Public Health (SZÚ) in Prague. Every epidemiological
week the NRL publishes a report with virological test results from ARI/ILI patients;
historical seasons are extracted from archived reports, the current season is
downloaded automatically.

Monitored pathogens:
- **influenza A** (H1N1pdm, H3N2) and **influenza B**
- **RSV** (respiratory syncytial virus)
- **HRV** (rhinoviruses), **HAdV** (adenoviruses), **HPIV** (parainfluenza viruses)
- **HMPV** (human metapneumovirus), **CoV** (seasonal coronaviruses), **hBoV** (human bocavirus)
- *Mycoplasma pneumoniae* (atypical pneumonia)

### Further influenza resources

- [SZÚ — current influenza/ARI reports](https://szu.gov.cz/publikace-szu/data/akutni-respiracni-infekce-chripka/)
- [WHO FluNet](https://www.who.int/tools/flunet)
- [ECDC — seasonal influenza](https://www.ecdc.europa.eu/en/seasonal-influenza)
- [Influenza phylogeny (Nextstrain)](/en/dashboards/nextstrain-influenza/) — strain evolution and vaccine strain selection

<p class="stat-source">
  Source: <a href="https://szu.gov.cz" target="_blank">SZÚ Prague</a> · NRL influenza ·
  seasons from 2012/13 to the current one · category: laboratory detections (PCR/IF)
</p>
<p class="stat-source">
  Positivity: WHO, FluNet, 2026, data accessed at the latest dashboard refresh; underlying data provided by Czechia (<a href="https://www.who.int/about/policies/publishing/data-policy/terms-and-conditions" target="_blank">WHO terms</a>) ·
  ECDC ERVISS: “Dataset provided by ECDC based on data provided by public health authorities, scientific institutes or health care providers in the relevant reporting countries and/or by WHO.” · Modifications: positivity from specimens tested and detections, and totals by type and subtype, computed by the portal; the ILI threshold and trend in the weekly overview are the portal's own calculation (see <a href="/en/dashboards/influenza-intensity/">Influenza — season intensity</a>).
</p>
