---
title: "Animal diseases"
origin: aggregated
description: "Avian influenza and Newcastle disease in Czechia: outbreaks in holdings and findings in wild birds on a map, filtered by season, category of holding, species, region and genotype."
image: "/images/cards/infectious-hub.svg"
tags: ["animal diseases", "avian influenza", "H5N1", "Newcastle disease", "APMV-1", "map", "Czechia"]
data_source: '<a href="https://svs.gov.cz/zdravi-zvirat/ptaci-chripka-influenza-drubeze/ptaci-chripka-v-cr/" target="_blank">State Veterinary Administration</a>'
update_freq: "working version, data refreshed by hand for now"
---

The panel shows **notifiable diseases of birds controlled by the state in Czechia**: avian
influenza (highly pathogenic avian influenza, now mainly H5N1) and Newcastle disease
(APMV-1). Each point is one outbreak in a holding or one finding in wild birds. The switch
in the map header selects the disease; the filters narrow the map down to a season,
category of holding, bird species, genotype or region. The charts and the table below the
map always show what is currently on the map.

{{% if-data file="outbreak_map.json" %}}
{{< outbreak-map >}}
{{% /if-data %}}
{{% if-data file="outbreak_map.json" not="true" %}}
{{< callout >}}The map data are not available yet.{{< /callout >}}
{{% /if-data %}}

### How to read the map

- **A point is an outbreak or a finding, not a number of birds.** A backyard flock of six
  hens and a farm with tens of thousands of layers look the same; the size of the holding
  is in the point's details.
- **Season** runs from July to June, because a wave of avian influenza usually starts in
  autumn and ends in spring.
- **Date** is the day of confirmation in the national reference laboratory, not the day
  the birds died.

### Method and limits

- **These are animal diseases** under the supervision of the State Veterinary
  Administration (SVA), not human illness.
- **The public SVA tables give no coordinates**, only region, district and municipality.
  The point is therefore at the centre of the municipality (boundaries: Eurostat GISCO,
  2021). Where the municipality cannot be found, the point is in the district town and the
  details say so. A few records without a place that can be found are missing from the map.
- **The working map of the laboratory** (season 2025/26) has exact GPS positions; the
  portal rounds them to about a kilometre, because for backyard flocks the exact point
  would be the address of a private person. Date, species and genotype are not in it yet;
  the year is taken from the sample number.
- **Genotype** has not been supplied by any source yet; the filter will show it once it is
  in the data.
- For Newcastle disease the SVA page gives places of outbreaks only from 2025; earlier
  years (2012–2021) give only the region and are not on the map.
- Older SVA tables numbered holdings and wild birds separately from one; the outbreak
  number therefore carries the table it comes from in brackets.
- **The cross-check against EU ADIS** below the map compares counts with the European
  animal disease notification system (to which the SVA also reports for Czechia). ADIS
  publishes no coordinates or municipality and does not pair outbreak references with
  districts, so it serves only to check counts and to show when the map lags behind the
  European notification. A difference in counts is not in itself an error — ADIS and the
  SVA tables are produced by a different route and at a different time.

<p class="stat-source">
  Source: <a href="https://svs.gov.cz/zdravi-zvirat/ptaci-chripka-influenza-drubeze/ptaci-chripka-v-cr/" target="_blank">SVA — Avian influenza in Czechia</a>,
  <a href="https://svs.gov.cz/zdravi-zvirat/newcastleska-choroba/newcastleska-choroba-nakazova-situace-v-cr/" target="_blank">SVA — Newcastle disease in Czechia</a> ·
  working maps of the national reference laboratory (2025/26) ·
  <a href="https://food.ec.europa.eu/animals/animal-diseases/animal-disease-information-system-adis_en" target="_blank">EU ADIS</a>
  (© European Union, 1995-2026, CC BY 4.0) for the control figures · boundaries © EuroGeographics (Eurostat GISCO) ·
  Processing: placement in municipalities, assignment of regions, seasons and summaries by Pathogen Portal.
</p>
