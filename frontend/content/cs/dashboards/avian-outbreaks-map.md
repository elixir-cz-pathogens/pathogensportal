---
title: "Mapa ohnisek u ptáků"
origin: own
description: "Kde se v Česku potvrdila ptačí chřipka (HPAI H5N1) a Newcastleská choroba (APMV-1) — body na mapě s filtrem podle kategorie chovu, druhu, genotypu, kraje a data."
image: "/images/cards/infectious-hub.svg"
tags: ["ptačí chřipka", "H5N1", "Newcastleská choroba", "APMV-1", "mapa", "ČR"]
update_freq: "pracovní verze — data dodává laboratoř"
nav_hidden: true
---

{{< nav-pills group="genomika" active="ohniska" >}}

Mapa ukazuje **nálezy u ptáků**: ohniska v komerčních a drobných chovech a nálezy u volně
žijících ptáků. Každý bod je jeden nález s polohou, kterou dodala laboratoř. Přepínačem nahoře
se volí nákaza, filtry zúží mapu na kategorii chovu, druh ptáka, genotyp, kraj nebo období;
grafy a tabulka pod mapou ukazují vždy to, co je právě na mapě.

{{% if-data file="outbreak_map.json" %}}
{{< outbreak-map >}}
{{% /if-data %}}
{{% if-data file="outbreak_map.json" not="true" %}}
{{< callout >}}Data k mapě zatím nejsou k dispozici.{{< /callout >}}
{{% /if-data %}}

### Metodika a omezení

- **Jde o nákazy ptáků** pod dozorem Státní veterinární správy, ne o onemocnění lidí.
- **Poloha je zaokrouhlená zhruba na kilometr.** U drobných chovů by přesný bod byl adresou
  soukromé osoby; pro čtení mapy na úrovni okresu a kraje to stačí.
- **Bod je nález, ne počet ptáků.** Ohnisko s jedním ptákem a velkochov vypadají na mapě stejně.
  U nálezů s více vzorky je počet vzorků v podrobnostech.
- **Pracovní verze:** v podkladech zatím chybí datum nálezu, druh ptáka (u ptačí chřipky)
  a genotyp. Rok se bere z čísla vzorku. Filtry pro chybějící pole proto ukazují „neuvedeno“;
  doplní se, až je laboratoř dodá.
- Podklad mapy je obrys krajů (Eurostat GISCO); mapa nenačítá dlaždice od cizích služeb.

<p class="stat-source">
  Zdroj: pracovní mapy laboratoře (sezóna 2025/26) · hranice krajů © EuroGeographics (Eurostat GISCO) ·
  Úpravy: zaokrouhlení polohy, přiřazení kraje a souhrny počítá Pathogen Portal.
</p>
