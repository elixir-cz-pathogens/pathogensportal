---
title: "Map of outbreaks in birds"
origin: own
description: "Where avian influenza (HPAI H5N1) and Newcastle disease (APMV-1) were confirmed in Czechia — points on a map, filtered by category of holding, species, genotype, region and date."
image: "/images/cards/infectious-hub.svg"
tags: ["avian influenza", "H5N1", "Newcastle disease", "APMV-1", "map", "Czechia"]
update_freq: "working version — data supplied by the laboratory"
nav_hidden: true
---

{{< nav-pills group="genomika" active="ohniska" >}}

The map shows **findings in birds**: outbreaks in commercial farms and backyard flocks and
findings in wild birds. Each point is one finding at the position supplied by the laboratory.
The switch at the top selects the disease; the filters narrow the map down to a category of
holding, bird species, genotype, region or period. The charts and the table below the map
always show what is currently on the map.

{{% if-data file="outbreak_map.json" %}}
{{< outbreak-map >}}
{{% /if-data %}}
{{% if-data file="outbreak_map.json" not="true" %}}
{{< callout >}}The map data are not available yet.{{< /callout >}}
{{% /if-data %}}

### Method and limits

- **These are diseases of birds** under the supervision of the State Veterinary Administration,
  not human illness.
- **Positions are rounded to about a kilometre.** For backyard flocks the exact point would be
  the address of a private person; district and region level is what the map is read at.
- **A point is a finding, not a number of birds.** An outbreak in one bird and one in a large
  farm look the same. For findings with several samples, the number is in the details.
- **Working version:** the date of the finding, the bird species (for avian influenza) and the
  genotype are not in the data yet. The year is taken from the sample number. Filters for the
  missing fields therefore show "not stated"; they will fill in once the laboratory supplies them.
- The base map is the outline of the regions (Eurostat GISCO); the map loads no tiles from
  third-party services.

<p class="stat-source">
  Source: working maps of the laboratory (season 2025/26) · region boundaries © EuroGeographics (Eurostat GISCO) ·
  Processing: rounding of positions, assignment of regions and summaries by Pathogen Portal.
</p>
