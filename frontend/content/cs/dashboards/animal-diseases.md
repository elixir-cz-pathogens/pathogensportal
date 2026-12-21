---
title: "Nákazy zvířat"
origin: aggregated
description: "Ptačí chřipka a Newcastleská choroba v Česku: ohniska v chovech a nálezy u volně žijících ptáků na mapě, s filtrem podle sezóny, kategorie chovu, druhu, kraje a genotypu."
image: "/images/cards/infectious-hub.svg"
tags: ["nákazy zvířat", "ptačí chřipka", "H5N1", "Newcastleská choroba", "APMV-1", "mapa", "ČR"]
data_source: '<a href="https://svs.gov.cz/zdravi-zvirat/ptaci-chripka-influenza-drubeze/ptaci-chripka-v-cr/" target="_blank">Státní veterinární správa</a>'
update_freq: "pracovní verze, data se zatím obnovují ručně"
---

Panel ukazuje **nákazy ptáků, které se v Česku úředně tlumí**: ptačí chřipku (vysoce
patogenní aviární influenzu, dnes hlavně H5N1) a Newcastleskou chorobu (APMV-1). Každý bod
je jedno ohnisko v chovu nebo jeden nález u volně žijících ptáků. Přepínačem v záhlaví
mapy se volí nákaza; filtry zúží mapu na sezónu, kategorii chovu, druh ptáka, genotyp
nebo kraj. Grafy a tabulka pod mapou ukazují vždy to, co je právě na mapě.

{{% if-data file="outbreak_map.json" %}}
{{< outbreak-map >}}
{{% /if-data %}}
{{% if-data file="outbreak_map.json" not="true" %}}
{{< callout >}}Data k mapě zatím nejsou k dispozici.{{< /callout >}}
{{% /if-data %}}

### Jak mapu číst

- **Bod je ohnisko nebo nález, ne počet ptáků.** Malochov se šesti slepicemi a velkochov
  s desítkami tisíc nosnic vypadají na mapě stejně; velikost chovu je v podrobnostech bodu.
- **Sezóna** se počítá od července do června, protože vlna ptačí chřipky obvykle začíná
  na podzim a končí na jaře.
- **Datum** je den potvrzení v národní referenční laboratoři, ne den, kdy ptáci uhynuli.

### Metodika a omezení

- **Jde o nákazy zvířat** pod dozorem Státní veterinární správy (SVS), ne o onemocnění lidí.
- **Veřejné tabulky SVS neuvádějí souřadnice**, jen kraj, okres a obec. Bod proto leží
  ve středu obce (hranice obcí: Eurostat GISCO, 2021). Když obec nejde dohledat, bod leží
  v okresním městě a v podrobnostech to stojí. Několik záznamů bez dohledatelného místa
  na mapě chybí.
- **Pracovní mapa laboratoře** (sezóna 2025/26) má přesnou polohu z GPS, na portálu je
  zaokrouhlená zhruba na kilometr: u drobných chovů by přesný bod byl adresou soukromé
  osoby. Datum, druh a genotyp v ní zatím nejsou, rok se bere z čísla vzorku.
- **Genotyp** zatím nedodal žádný zdroj; filtr ho ukáže, až bude v datech.
- Newcastleská choroba má na stránce SVS místa ohnisek až od roku 2025; starší roky
  (2012–2021) uvádějí jen kraj a na mapě nejsou.
- Starší tabulky SVS číslovaly chovy a volně žijící ptáky zvlášť od jedničky; u čísla
  ohniska je proto v závorce, ze které tabulky pochází.
- **Kontrola proti EU ADIS** pod mapou porovnává počty s evropským systémem hlášení nákaz
  (do něj hlásí za ČR rovněž SVS). ADIS veřejně neuvádí souřadnice ani obec a čísla ohnisek
  v něm nejsou přiřazená k okresům, takže slouží jen ke kontrole počtů a k tomu, aby bylo
  vidět, když je mapa proti evropskému hlášení pozadu. Rozdíl v počtech sám o sobě neznamená
  chybu — ADIS a tabulky SVS vznikají jiným postupem a v jiný čas.

<p class="stat-source">
  Zdroj: <a href="https://svs.gov.cz/zdravi-zvirat/ptaci-chripka-influenza-drubeze/ptaci-chripka-v-cr/" target="_blank">SVS — Ptačí chřipka v ČR</a>,
  <a href="https://svs.gov.cz/zdravi-zvirat/newcastleska-choroba/newcastleska-choroba-nakazova-situace-v-cr/" target="_blank">SVS — Newcastleská choroba v ČR</a> ·
  pracovní mapy národní referenční laboratoře (2025/26) ·
  <a href="https://food.ec.europa.eu/animals/animal-diseases/animal-disease-information-system-adis_en" target="_blank">EU ADIS</a>
  (© European Union, 1995-2026, CC BY 4.0) pro kontrolní počty · hranice © EuroGeographics (Eurostat GISCO) ·
  Úpravy: umístění do obce, přiřazení kraje, sezóny a souhrny počítá Pathogen Portal.
</p>
