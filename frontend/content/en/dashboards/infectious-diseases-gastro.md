---
title: "Infectious diseases — gastrointestinal/foodborne"
origin: aggregated
description: "Salmonellosis, campylobacteriosis, viral intestinal infections, shigellosis and food poisoning in the Czech Republic: this year by week, annual development and age (ÚZIS ISIN)."
image: "/images/cards/id-gastro.webp"
update_from: "isin_group_gastrointestinal.json"
update_read: "year"
tags: ["infectious diseases", "ÚZIS", "ISIN", "foodborne"]
data_source: '<a href="https://www.nzip.cz/data/2621-infekcni-nemoci-otevrena-data" target="_blank">ÚZIS CZ — ISIN open data (CC BY 4.0)</a> · <a href="https://www.nzip.cz/data/2620-infekcni-nemoci-mezirocni-srovnani-datovy-souhrn" target="_blank">ÚZIS CZ — weekly data summary</a>'
build:
  list: never
  render: always
---

{{< nav-pills group="infekcni-nemoci" active="strevni" >}}

Infections transmitted by food, water or unwashed hands: salmonellosis, campylobacteriosis and other bacterial intestinal infections, viral intestinal infections (rotavirus, norovirus), shigellosis and bacterial food poisoning.

{{% if-data file="isin_weekly.json" %}}
---

### This year by week

The diagnoses of this group that ÚZIS publishes by week, up to the previous week: salmonellosis and campylobacteriosis. The bars show reported cases and, in a separate colour, the part created from EWS reports.

{{< isin part="weekly" group="gastrointestinal" note="Absolute counts of reported cases per calendar week (Monday to Sunday), whole country, from the weekly ÚZIS data summary. “From EWS reports” are records based on automated reporting; they are part of the total, not additional cases. The number of reported cases is not the number of people ill." note_age="Rates per population are computed by the portal (denominators from the Czech Statistical Office), not an official statistic. Age groups differ in width, so the rate per 100,000 population of the group is shown instead of the count." >}}
{{% /if-data %}}

{{< europe part="gastro" src="/data/charts/europe_salmonellosis.json" other="/data/charts/europe_shigellosis.json" >}}

---

### Annual counts

Each diagnosis has its own chart with its own axis, because counts within the group differ by orders of magnitude. The bars are single years; hover over a bar or open the table for the exact value.

{{% if-data file="isin_groups.json" %}}
{{< isin part="group" group="gastrointestinal" note="Absolute annual counts of reported cases, whole country, open ISIN data. Not population-adjusted. The axes of the charts differ: bar heights can be compared only within one chart." >}}
{{% /if-data %}}
{{% if-data file="isin_groups.json" not="true" %}}
{{< chart id="isinGastro" src="/data/charts/isin_group_gastrointestinal.json" type="bar" title="Gastrointestinal/foodborne diseases — annual case counts" height="420"  note="Absolute annual counts of notified cases, whole country. Not population-adjusted." >}}
{{% /if-data %}}

{{% if-data file="isin_groups.json" %}}
---

### Age

How many reported cases of this group fall on 100,000 people of the same age. The age groups differ in width (the first covers one year of age, the last everyone from 75), so the count alone is not shown.

{{< isin part="group-age" group="gastrointestinal" note="Diagnoses of this group in the last completed year, whole country. Rates per population are computed by the portal (denominators from the Czech Statistical Office), not an official CZSO statistic." >}}
{{% /if-data %}}

---

### Methodology and limitations

- The data come from the open **ISIN** data (Infectious Diseases Information System, ÚZIS CZ), mandatory notification under Act No. 258/2000 Coll. They are updated once a year and end with December of the last completed year.
- Weekly counts come from the ÚZIS data summary “Meziroční srovnání počtu infekčních nemocí po týdnech v ČR” (year-on-year comparison of infectious diseases by week). The summary states no licence, only a citation (below).
- Records from EWS reports (automated reporting from healthcare providers and laboratories) appear in the data from July 2025 and their share keeps growing; counts from then on cannot be compared with earlier years.
- The number of reported cases is not the number of people ill: it captures only those who saw a physician and were reported.
- Rates per 100,000 population are computed by the portal from Czech Statistical Office data (population on 31 December); they are not an official CZSO statistic.

<p class="stat-source">
  Source: <a href="https://www.nzip.cz/data/2621-infekcni-nemoci-otevrena-data" target="_blank">ÚZIS CZ — ISIN Open Data</a> ·
  Licence: <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank">CC BY 4.0</a> ·
  denominators <a href="https://csu.gov.cz" target="_blank">Czech Statistical Office</a> (<a href="https://csu.gov.cz/podminky_pro_vyuzivani_a_dalsi_zverejnovani_statistickych_udaju_csu" target="_blank">CZSO terms</a>)
</p>
<p class="stat-source">
  Weekly data: Šanca O., Májek T., Davidová H., Rázková K., Klimeš D., Kubát J., Blaha M., Jarkovský J. Meziroční srovnání počtu infekčních nemocí po týdnech v ČR. Národní zdravotnický informační portál [online]. Praha: Ministerstvo zdravotnictví ČR a Ústav zdravotnických informací a statistiky ČR, 2026. Dostupné z: <a href="https://www.nzip.cz/data/2620-infekcni-nemoci-mezirocni-srovnani-datovy-souhrn" target="_blank">https://www.nzip.cz/data/2620-infekcni-nemoci-mezirocni-srovnani-datovy-souhrn</a>. ISSN 2695-0340. Modifications: totals for the year and the last four weeks, the share of records from EWS reports and age-group rates per 100,000 population computed by the portal.
</p>
