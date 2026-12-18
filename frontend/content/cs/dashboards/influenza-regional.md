---
title: "Chřipka — regionální surveillance"
origin: aggregated
description: "Týdenní laboratorní záchyty respiračních virů po krajích ČR — z týdenních PDF hlášení SZÚ/NRL, aktualizováno každý týden."
image: "/images/cards/flu.webp"
highlight: false
tags: ["chřipka", "surveillance", "kraje", "SZÚ", "ČR"]
data_source: '<a href="https://szu.gov.cz/publikace-szu/data/akutni-respiracni-infekce-chripka/" target="_blank">SZÚ — Národní referenční laboratoř pro chřipku</a>'
update_from: "flu_regional_weekly.json"
update_read: "week"
---

### Sezónní součty po krajích

Souhrn laboratorních vyšetření respiračních virů po krajích za běžící sezónu
(od 40. kalendářního týdne). Praha a Střední Čechy sdílejí virologické
laboratoře a vykazují se společně; Zlínský kraj nemá
v hlášení samostatnou virologickou laboratoř.

{{< chart id="fluRegionalOverview" src="/data/charts/flu_regional_overview.json" type="bar" title="Laboratorní vyšetření po krajích — běžící sezóna" height="420" note="Absolutní počty za sezónu: pozitivní záchyty a vyšetřené vzorky. Rozdíly mezi kraji odrážejí hlavně kapacitu laboratoří, ne jen výskyt nemoci." >}}

---

### Týdenní průběh — kraje s nejvyšším záchytem

Pozitivní záchyty po kalendářních týdnech v šesti krajích s nejvyšším celkovým
počtem. Data přibývají každý týden včetně léta.

{{< chart id="fluRegionalWeekly" src="/data/charts/flu_regional_weekly.json" type="line" title="Pozitivní záchyty po týdnech — běžící sezóna" height="380" note="Absolutní počty pozitivních laboratorních vyšetření za kalendářní týden. Nepřepočteno na obyvatele ani na počet vyšetřených vzorků." >}}

---

### Metodika a omezení

Každý týden vychází na webu SZÚ zpráva (PDF) s laboratorními výsledky po virologických
pracovištích. Údaje se z těchto zpráv automaticky přebírají a skládají do časové řady.
SZÚ občas vydá opravenou tabulku některého týdne (16. 11. 2026 například znovu 45. týden);
opravená tabulka nahradí dřívější údaje, takže se starší týdny mohou zpětně změnit.
Převzaté hodnoty se kontrolují proti kumulativním součtům uvedeným ve zprávě.

<p class="stat-source">
  Zdroj: <a href="https://szu.gov.cz/publikace-szu/data/akutni-respiracni-infekce-chripka/" target="_blank">SZÚ — týdenní hlášení ARI/chřipka</a> ·
  laboratorní vyšetření (PCR/IF) · běžící sezóna, od KT 40
</p>
