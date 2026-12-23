---
title: Data a licence
description: "Odkud Pathogen Portal CZ bere data, pod jakou licencí, co z nich nejde vyčíst a jak si data stáhnout."
menu:
  footer_about:
    name: Data a licence
    weight: 4
layout: about_navbar
# Besides the human-readable page, also emit the machine-readable catalogue: /about/data/sources.json
outputs: ["html", "sources"]
---

Portál nesbírá primární data. Zpracovává **veřejně dostupná data a bibliografické záznamy**. Na některé zdroje pouze odkazuje. Tato stránka shrnuje použité zdroje, jejich licence, frekvenci
aktualizace a **známá omezení**.

Závazný je vždy původní zdroj. Liší-li se hodnota na portálu od zdroje, platí údaj zdroje.
Rozdíl prosím [nahlaste](#nahlasit-chybu).  

## Katalog zdrojů

{{< data-catalogue >}}

## Licence

- **Texty, grafy a zpracování na portálu:** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) —
  lze je sdílet a upravovat za podmínky uvedení autora, licence a případných změn. Neplatí to pro
  grafy a řady ze zdrojů, které volné další užití nedovolují nebo licenci neuvádějí (např. SZÚ,
  datové souhrny ÚZIS, WHO); u nich platí podmínky zdroje uvedené v katalogu.
- **Převzatá data:** platí licence původního zdroje, uvedená v katalogu. Pokud zdroj
  licenci neuvádí, katalog to výslovně uvádí. Podmínky dalšího užití je nutné ověřit
  u poskytovatele.
- **Kód:** licence [MIT](https://opensource.org/license/mit); zdrojový kód webu i datového zpracování je veřejný v organizaci [elixir-cz-pathogens na GitHubu](https://github.com/elixir-cz-pathogens).

## Strojově čitelná data

Každý graf se kreslí ze statického souboru JSON, který si můžete stáhnout. Adresy souborů
se nemění, obsah se přepisuje při každé aktualizaci dat. Datum poslední aktualizace je uvedeno
u panelu. Starší verze souborů portál nearchivuje.

{{< data-files >}}

Soubory jsou **zpracovaná data pro grafy**, ne surová data — agregace, přepočty na obyvatele
a výběr řad už v nich jsou. Pro vlastní analýzu sáhněte po původním zdroji.

Katalog zdrojů je k dispozici i ve strojově čitelné podobě ([`sources.json`](sources.json)),
včetně pole `limits` s popisem omezení dat. Stránky panelů obsahují metadata
[schema.org/Dataset](https://schema.org/Dataset) (JSON-LD).

### Katalog podle DCAT-AP-CZ

Data, která **vznikla zpracováním na portálu**, popisuje i katalog podle otevřené formální normy
[DCAT-AP-CZ: Rozhraní katalogů otevřených dat](https://ofn.gov.cz/dcat-ap-cz-rozhraní-katalogů-otevřených-dat/2024-05-28/):
[`/dcat/katalog.jsonld`](/dcat/katalog.jsonld).

V katalogu jsou jen sady, jejichž všechny zdroje dovolují volné další užití. Sady postavené
na zdrojích s omezujícími nebo nevyjasněnými podmínkami (týdenní záchyty respiračních virů ze zpráv
SZÚ, prahy intenzity chřipkové sezóny z dat WHO a ECDC) v něm do vyjasnění podmínek nejsou; na
portálu zůstávají dostupné a platí pro ně podmínky zdroje.

Přebíraná data v tomto katalogu **nejsou**. Publikovali je jejich původci (ÚZIS, SZÚ, MZČR, ČSÚ,
WHO, ECDC); české otevřené sady najdete v [Národním katalogu otevřených dat](https://data.gov.cz),
ostatní na stránkách původců. Portál na ně odkazuje v přehledu výš.

{{% if-intake %}}
## Poskytnout data {#poskytnout-data}

Připravujeme příjem dat přímo od institucí: agregované soubory CSV bez osobních údajů. Funkce je
zatím v pilotní verzi a data v současné době nepřijímáme. [Více o příspěvcích](/about/prispet/).
{{% /if-intake %}}

## Nahlásit chybu {#nahlasit-chybu}

Chyby v datech, nefunkční grafy a nejasné formulace hlaste e-mailem na
[hpaces@img.cas.cz](mailto:hpaces@img.cas.cz), nebo jako issue na GitHubu:
k webu v repozitáři [pathogensportal](https://github.com/elixir-cz-pathogens/pathogensportal/issues),
k datům a výpočtům v [pathogensportal-db](https://github.com/elixir-cz-pathogens/pathogensportal-db/issues).

