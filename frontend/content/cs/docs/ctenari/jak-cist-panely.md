---
title: "Jak číst panely"
translationKey: docs-read-dashboards
description: "Datum aktualizace, původ dat, počty, podíly a přepočty, tabulka u grafu a ikonky na kartách."
weight: 10
---

## Datum aktualizace

U každého panelu je uvedeno, jak aktuální jsou jeho data. Podle typu dat se zobrazuje jeden
z těchto údajů:

| Údaj | Význam |
|---|---|
| **Aktualizace: 16. 10. 2026, 05:56 UTC** | Kdy portál naposledy zpracoval data ze zdroje. Neříká, za jaké období data jsou. |
| **Data k 13. 9. 2026 (KT 37/26)** | Poslední den nebo kalendářní týden, který data pokrývají. |
| **Data k 12/2025** | Poslední měsíc, který data pokrývají. |
| **Data za rok 2025** | Data jsou roční; uvedený je poslední dostupný rok. |

Datum se vždy čte přímo z datového souboru, ne z data úpravy stránky.

{{% if-data file="last_checked.json" %}}
U některých grafů najdete také údaj **Poslední kontrola zdroje**. Uvádí, kdy portál naposledy úspěšně ověřil dostupnost nových dat.
Pokud se dotaz nezdaří, datum kontroly se neposune. U grafu s více zdroji porovnáme data posledních úspěšných kontrol jednotlivých zdrojů a uvedeme nejstarší z nich. Datum kontroly se může změnit, i když hodnoty zůstaly stejné.
{{% /if-data %}}

Zpracování může proběhnout dnes a přesto obsahovat data za starší období. Například otevřený
export dat ISIN zatím končí prosincem 2025, takže pohled Všechny nemoci na stránce
[Signály](/signals/) vyhodnocuje prosinec 2025, i když je údaj „Aktualizace“ novější. Jak často se mění jednotlivé zdroje, shrnuje stránka
[Aktuálnost dat](/docs/ctenari/aktualnost-dat/).

## Původ dat

Každý panel nese štítek s původem dat: **Veřejný zdroj**, **Vlastní analýza** nebo
**Vytvořeno s pomocí AI**. Význam štítků je popsán na stránce
[O portálu](/about/#odkud-data-pocházejí).

## Počty, podíly a přepočet na obyvatele

U grafu si ověřte, co čísla vyjadřují. Vedle **počtů případů** a **přepočtů na 100 000 obyvatel** uvádíme i **podíly**. V sezónním srovnání jde o podíl případů připadajících na určitý měsíc, u chřipky o podíl pozitivních testů ve vybraných ordinacích.
Ke srovnání krajů nebo období s různou velikostí populace používejte přepočtené hodnoty.
Samotné počty případů do značné míry závisí na počtu obyvatel.
Víc o tom, jak data číst, je na stránce [Jak data interpretovat](/docs/ctenari/interpretace/).

## Tabulka a podrobné hodnoty

U grafů s tlačítkem **Tabulka** si můžete zobrazit přesné hodnoty. U sezónních srovnání rozbalte pod grafem počty a podíly podle měsíců. U chřipky a odpadních vod najdete výsledky přímo v tabulce.
Přesnou hodnotu
bodu nebo kraje zobrazíte najetím myší, na mobilu klepnutím. Datové soubory ke stažení popisuje
stránka [Stažení dat a licence](/docs/ctenari/citace-a-data/).

## Ikonky na kartách

| Ikonka | Kde | Význam |
|---|---|---|
| <i class="bi bi-robot"></i> | vpravo nahoře | obsah vznikl s pomocí AI a prošel odbornou revizí |
| <i class="bi bi-box-arrow-up-right"></i> | vpravo nahoře | panel se otevře na jiném webu |
| ✦ AI | vpravo dole | ilustraci vygenerovala AI (týká se obrázku, ne dat) |
