---
title: "COVID-19: epidemiologická situace"
origin: aggregated
description: "Týdenní přehled covidu-19 v ČR: nové případy a úmrtí, hospitalizace, testování a pozitivita, 7denní incidence."
image: "/images/cards/covid.webp"
highlight: true
tags: ["SARS-CoV-2", "hospitalizace", "vakcinace", "surveillance", "MZČR", "ČR"]
data_source: '<a href="https://onemocneni-aktualne.mzcr.cz" target="_blank">MZČR — onemocnění aktuálně</a> · <a href="https://erviss.org/" target="_blank">ECDC ERVISS</a>'
# The date comes from posledni_datum in this JSON, not from here.
update_from: "covid_summary.json"
update_read: "stamp"
---

{{< nav-pills group="infekcni-nemoci" active="covid" >}}

Tento panel sleduje vývoj covidu-19 v České republice od března 2020. Vychází z otevřených
datových sad Ministerstva zdravotnictví ČR, které se obnovují denně; pozitivitu v laboratorní
surveillance respiračních virů přebírá z evropského systému ECDC ERVISS.

Grafy ukazují posledních 12 měsíců. Vlny z let 2020–2022 byly řádově vyšší než dnešní čísla
a v jednom grafu by současný vývoj nebyl vidět — starší roky nebo celé období proto zvolíte
přepínačem nad grafy.

<a href="https://onemocneni-aktualne.mzcr.cz/covid-19" target="_blank" class="btn btn-primary mb-3 me-2">
  Oficiální COVID-19 portál MZČR →
</a>
<a href="https://virus.img.cas.cz/" target="_blank" class="btn btn-outline-secondary mb-3">
  Průběžně aktualizované grafy SARS-CoV-2 (virus.img.cas.cz) →
</a>

---

{{< stat-card src="/data/charts/covid_summary.json" >}}

{{< period-switch >}}

### Nové případy

Potvrzený případ je člověk s pozitivním testem. Kolik se testuje, se v čase výrazně měnilo,
takže graf zachytí jen část nakažených a počty z různých let nejde přímo srovnávat. Dobře ale
ukazuje, kdy vlna roste a kdy opadá.

{{< comment src="/data/charts/covid_comments.json" block="cases" >}}

{{< chart id="covidCases" src="/data/charts/covid_cases_weekly.json" series="0" type="bar" period="page" title="Nové případy za týden" height="340" note="Absolutní počty: nově potvrzené případy sečtené za kalendářní týden, celá ČR. Nepřepočteno na obyvatele." >}}

Stejná čísla v přepočtu na obyvatele. Průběh odpovídá týdenním počtům, jednotka se hodí
pro srovnání s jinými zeměmi.

{{< chart id="covidInc" src="/data/charts/covid_incidence.json" title="7denní incidence na 100 000 obyvatel" height="280"  note="Přepočet na populaci: nové případy za posledních 7 dní na 100 000 obyvatel." period="page" >}}

---

### Úmrtí

Úmrtí přicházejí za vlnou případů s odstupem několika týdnů. Při nízkých počtech číslo mezi
týdny kolísá; o vývoji vypovídá až delší období, ne rozdíl dvou sousedních týdnů.

{{< comment src="/data/charts/covid_comments.json" block="deaths" >}}

{{< chart id="covidDeaths" src="/data/charts/covid_cases_weekly.json" series="1" type="bar" period="page" title="Úmrtí za týden" height="300" note="Absolutní počty: úmrtí sečtená za kalendářní týden, celá ČR. Nepřepočteno na obyvatele." >}}

---

### Hospitalizace

Graf ukazuje, kolik pacientů s covidem-19 leželo v nemocnici ve stejnou chvíli, ne kolik jich
bylo nově přijato. Na tom, kolik se testuje mimo nemocnice, závisí méně než počet případů.
Řady JIP, UPV a ECMO jsou části celkového počtu, nepřičítají se k němu.

{{< comment src="/data/charts/covid_comments.json" block="hospitalization" >}}

{{< chart id="covidHosp" src="/data/charts/covid_hospitalization.json" title="Hospitalizace — stav pacientů (týdenní maximum)" height="380"  note="Absolutní počty současně hospitalizovaných pacientů (týdenní maximum denního stavu), celá ČR." period="page" >}}

---

### Testování a pozitivita

Pozitivita je podíl testů s pozitivním výsledkem. Na počtu provedených testů závisí méně než
počet případů, proto lépe ukazuje, zda nákazy v posledních týdnech přibývá, nebo ubývá.
Po najetí myší nebo klepnutí na bod se zobrazí, z kolika testů procento vzniklo.

{{< comment src="/data/charts/covid_comments.json" block="positivity" >}}

{{< chart id="covidTest" src="/data/charts/covid_testing.json" title="Pozitivita testů na covid-19 (%)" height="300"  note="Podíl pozitivních mezi provedenými testy za kalendářní týden, zvlášť pro PCR a antigenní testy — každý typ testu má vlastní jmenovatel. Od poloviny srpna 2026 se hlásí mnohem méně PCR testů než dřív (koncem srpna kolem 70 týdně, od září zhruba 100–330), pozitivita PCR je proto rozkolísaná; týden s méně než 30 testy se neuvádí." period="page" >}}

Pozitivita v laboratorní surveillance respiračních virů podle ECDC — SARS-CoV-2 vedle
chřipky a RSV. Chřipka a RSV se počítají ze stejných vyšetřených vzorků, SARS-CoV-2 měl vlastní
počet vzorků.

{{< chart id="covidPositivityErviss" src="/data/charts/flu_positivity_weekly.json" type="line" title="Týdenní pozitivita — SARS-CoV-2, chřipka, RSV" height="320" note="Podíl pozitivních mezi vyšetřenými vzorky v procentech, celá ČR, data ECDC ERVISS. SARS-CoV-2 končí týdnem 33/2026: od dalšího týdne ERVISS uvádí jiný počet vyšetřených vzorků (stejný jako u chřipky) a čísla na řadu nenavazují." >}}

---

### Metodika a omezení

Data pocházejí z **otevřených datových sad MZČR** (API v2) a pokrývají období od března 2020.

| Ukazatel | Zdroj | Aktualizace |
|---|---|---|
| Nové případy, úmrtí | [MZČR — osoby](https://onemocneni-aktualne.mzcr.cz/covid-19) | denně |
| Hospitalizace | [MZČR — hospitalizace](https://onemocneni-aktualne.mzcr.cz/covid-19) | denně |
| PCR a antigenní testy | [MZČR — testy](https://onemocneni-aktualne.mzcr.cz/covid-19) | denně |
| Pozitivita v laboratorní surveillance | [ECDC ERVISS](https://erviss.org/) | týdně |

<p class="stat-source">Data: <a href="https://onemocneni-aktualne.mzcr.cz/api/v2/covid-19" target="_blank">MZČR Open Data API v2</a> · podmínky užití: <a href="https://data.gov.cz/zdroj/datov%C3%A9-sady/00024341/9c7c00c45a83021ea370be94fe1b4ca1" target="_blank">neobsahuje autorská díla, databáze není chráněná (NKOD)</a></p>
<p class="stat-source">ECDC ERVISS: „Dataset provided by ECDC based on data provided by public health authorities, scientific institutes or health care providers in the relevant reporting countries and/or by WHO.“ · Úpravy: týdenní pozitivitu z počtu vyšetřených vzorků a záchytů vypočítal portál.</p>
