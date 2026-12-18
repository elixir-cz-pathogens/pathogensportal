---
title: "Influenza — regional surveillance"
origin: aggregated
description: "Weekly laboratory detections of respiratory viruses by Czech region — from SZÚ/NRL weekly PDF reports, updated every week."
image: "/images/cards/flu.webp"
highlight: false
tags: ["influenza", "surveillance", "regions", "NIPH", "Czech Republic"]
data_source: '<a href="https://szu.gov.cz/publikace-szu/data/akutni-respiracni-infekce-chripka/" target="_blank">NIPH — National Reference Laboratory for Influenza</a>'
update_from: "flu_regional_weekly.json"
update_read: "week"
---

### Season totals by region

Summary of laboratory tests for respiratory viruses by region for the running
season (since calendar week 40). Prague and Central Bohemia share
virological laboratories and report jointly; the Zlín region has no separate virological
laboratory in the reports.

{{< chart id="fluRegionalOverview" src="/data/charts/flu_regional_overview.json" type="bar" title="Laboratory tests by region — current season" height="420" note="Absolute counts per season: positive detections and samples tested. Regional differences mainly reflect laboratory capacity, not just disease occurrence." >}}

---

### Weekly course — regions with the highest detections

Positive detections by calendar week in the six regions with the highest totals.
Data accrue every week, including over the summer.

{{< chart id="fluRegionalWeekly" src="/data/charts/flu_regional_weekly.json" type="line" title="Positive detections by week — current season" height="380" note="Absolute counts of positive laboratory tests per calendar week. Not adjusted for population or for the number of samples tested." >}}

---

### Methodology and limitations

Every week the SZÚ website publishes a report (PDF) with laboratory results by virological
site. The figures are taken over from these reports automatically and assembled into a time
series. SZÚ occasionally publishes a corrected table for a past week (on 16 November 2026, for
example, week 45 again); the corrected table replaces the earlier figures, so past weeks can change. They are checked against the cumulative totals given in the report.

<p class="stat-source">
  Source: <a href="https://szu.gov.cz/publikace-szu/data/akutni-respiracni-infekce-chripka/" target="_blank">SZÚ — weekly ARI/influenza reports</a> ·
  laboratory tests (PCR/IF) · current season, since week 40
</p>
