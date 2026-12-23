---
title: "Chřipka a respirační viry"
origin: aggregated
description: "Virologická surveillance chřipky a respiračních virů v České republice — sezónní přehledy 2012–2026, data SZÚ/NRL."
image: "/images/cards/flu.webp"
highlight: true
tags: ["chřipka", "RSV", "surveillance", "SZÚ", "ČR"]
data_source: '<a href="https://szu.gov.cz/publikace-szu/data/akutni-respiracni-infekce-chripka/" target="_blank">SZÚ — Národní referenční laboratoř pro chřipku</a> · pozitivita: <a href="https://www.who.int/tools/flunet" target="_blank">WHO FluNet</a>, <a href="https://erviss.org/" target="_blank">ECDC ERVISS</a> · hlášené případy a nemocnice: <a href="https://www.nzip.cz/data/2860-respiracni-infekce-denni-reporting-esurveillance-datovy-souhrn" target="_blank">ÚZIS e-surveillance</a>'
update_from: "flu_weekly.json"
update_read: "week"
---

### Tento týden

{{< resp part="overview" >}}

---

{{% if-data file="esurv_hosp_current.json" %}}
### Hlášené případy a nemocnice

Denní report ÚZIS je o týden až dva čerstvější než týdenní data výše. Nejde o nemocnost
z vybraných ordinací, ale o automatizovaná hlášení všech zapojených lékařů, proto se nesrovnává
s epidemickým prahem.

{{< chart id="fluCasesDaily" src="/data/charts/esurv_cases.json" series="0" type="line" title="Chřipka hlášená lékaři — součet za 7 dní" height="280" note="Absolutní počty případů chřipky hlášených lékaři, součet za 7 dní končících daným dnem, celá ČR, denní report e-surveillance ÚZIS. Státní svátek součet sníží." >}}

Kolik pacientů s chřipkou a s RSV leželo v nemocnici ve stejný den, podle denního reportu
ÚZIS se stavem ke včerejšku. Jde o automatizovaná hlášení zapojených nemocnic a počítá se každá
hospitalizace, při které byla infekce zaznamenána. Případy hlášené lékaři, příjmy na JIP
a očkování ukazuje panel [Respirační infekce — denní přehled a nemocnice](/dashboards/respiratory-daily/).

{{< chart id="fluHospDaily" src="/data/charts/esurv_hosp_current.json" series="0,2" type="line" title="Hospitalizovaní s chřipkou a RSV — stav po dnech" height="300" note="Absolutní počty současně hospitalizovaných, celá ČR, denní report e-surveillance ÚZIS. Řada chřipky začíná 18. října 2025." >}}

---
{{% /if-data %}}

### Které typy chřipky kolují

Laboratoře u části vzorků určují, zda jde o chřipku A, nebo B, a u chřipky A i její subtyp.
Graf ukazuje týdenní záchyty v běžící a v minulé sezóně, pruhy pod ním podíl subtypů v jednotlivých sezónách.

{{< resp part="types" note="Absolutní počty laboratorních záchytů za kalendářní týden, celá ČR, data ECDC ERVISS (nesentinelové laboratoře). „A bez určení subtypu“ jsou záchyty chřipky A, u kterých laboratoř subtyp neurčovala. Počty rostou s objemem testování, sezóny podle nich nelze srovnávat. Poslední dva týdny se ještě doplňují." note_seasons="Sezóna = týden 40 až týden 39 následujícího roku. Subtyp se určuje jen u části vzorků a jejich výběr není náhodný, podíl proto nemusí odpovídat všem nemocným. Při méně než 30 subtypovaných záchytech se podíl nekreslí." >}}

---

### Sezónní přehled chřipky

Počet laboratorně potvrzených případů chřipky A a B napříč sezónami od 2012/13 po běžící sezónu.
Pokles v sezónách 2020/21 a 2021/22 se časově shoduje s protiepidemickými opatřeními
(roušky, omezení kontaktů). Běžící sezóna se doplňuje průběžně, její sloupec proto
během zimy roste.

{{< chart id="fluSeason" src="/data/charts/flu_season_overview.json" type="bar" title="Chřipka A vs. B — celkem za sezónu" height="360"  note="Absolutní počty laboratorně potvrzených záchytů za celou sezónu, celá ČR. Jde o vyšetřené vzorky, ne odhad celkové nemocnosti v populaci." >}}

---

### Týdenní průběh běžící sezóny

Laboratorní záchyty po kalendářních týdnech, z týdenních PDF hlášení NRL —
aktualizuje se každý týden včetně letního období.

{{< chart id="fluWeekly" src="/data/charts/flu_weekly.json" type="line" title="Týdenní detekce — běžící sezóna" height="340" note="Absolutní počty laboratorních záchytů za kalendářní týden, celá ČR. Influenza A zahrnuje i subtypy H1N1pdm a H3N2." >}}

---

### Pozitivita laboratorních vzorků

Počty záchytů rostou s tím, kolik se testuje — a testuje se čím dál víc: v sezóně
2021/22 kolem 16 tisíc vzorků, v sezóně 2024/25 přes 65 tisíc. Z počtů proto nejde
poznat, jestli byla letošní sezóna silnější než loňská. **Pozitivita**, tedy podíl pozitivních
mezi vyšetřenými vzorky, na objemu testování závisí méně, a umožňuje proto sezóny srovnávat.

{{< chart id="fluPositivitySeasons" src="/data/charts/flu_positivity_seasons.json" type="line" title="Pozitivita chřipky po týdnech sezóny" height="360" note="Podíl pozitivních na chřipku mezi laboratorně vyšetřenými vzorky (nesentinelový systém), v procentech; každá čára je jedna sezóna, osa X jde od týdne 40 do týdne 20. Sezóny od 2021/22 — dřív se vyšetřovaly stovky cíleně vybraných vzorků a procenta nejsou srovnatelná. Týden s méně než 30 vzorky se neuvádí." >}}

Týdenní řada ukazuje tři hlavní respirační viry vedle sebe. Chřipka a RSV se počítají ze
stejných vyšetřených vzorků, SARS-CoV-2 měl vlastní počet vzorků. Po najetí myší nebo klepnutí na bod se zobrazí, z kolika vzorků procento vzniklo.

{{< chart id="fluPositivityWeekly" src="/data/charts/flu_positivity_weekly.json" type="line" title="Týdenní pozitivita — chřipka, RSV, SARS-CoV-2" height="340" note="Podíl pozitivních mezi vyšetřenými vzorky v procentech, celá ČR, data ECDC ERVISS. Řada začíná 1/2025, od kdy ERVISS souvisle uvádí počet vzorků vyšetřených na RSV. SARS-CoV-2 končí týdnem 33/2026: od dalšího týdne se hlásí jiný počet vyšetřených a čísla na řadu nenavazují. Poslední 2–3 týdny chybějí, dokud laboratoře nenahlásí výsledky." >}}

{{< europe part="flu" src="/data/charts/europe_flu.json" >}}

---

### Respirační viry v jednotlivých sezónách

Přehled všech sledovaných respiračních virů (chřipka, RSV, rhinoviry, koronaviry,
adenoviry…) napříč sezónami. Týdenní průběh aktuální sezóny po krajích najdete na
stránce [Chřipka — regionální surveillance](/dashboards/influenza-regional/).

{{< chart id="fluResp" src="/data/charts/flu_respiratory_all.json" type="bar" title="Respirační viry — detekce za sezónu" height="420"  note="Absolutní počty laboratorních záchytů jednotlivých virů za sezónu, celá ČR." >}}

---

### Metodika a omezení

Data pocházejí z **NRL pro chřipku a nechřipkové respirační viry** při SZÚ Praha.
Každý epidemiologický týden NRL publikuje zprávu s výsledky virologického vyšetření
vzorků od pacientů s ARI/ILI; historické sezóny jsou extrahované z archivních zpráv,
aktuální sezóna se stahuje automaticky.

Sledované patogeny:
- **chřipka A** (H1N1pdm, H3N2) a **chřipka B**
- **RSV** (respirační syncytiální virus)
- **HRV** (rhinoviry), **HAdV** (adenoviry), **HPIV** (parainfluenzaviry)
- **HMPV** (lidský metapneumovirus), **CoV** (sezónní koronaviry), **hBoV** (lidský bokavirus)
- *Mycoplasma pneumoniae* (atypická pneumonie)

### Další zdroje k chřipce

- [SZÚ — aktuální zprávy chřipka/ARI](https://szu.gov.cz/publikace-szu/data/akutni-respiracni-infekce-chripka/)
- [WHO FluNet](https://www.who.int/tools/flunet)
- [ECDC — sezónní chřipka](https://www.ecdc.europa.eu/en/seasonal-influenza)
- [Fylogeneze chřipky (Nextstrain)](/dashboards/nextstrain-influenza/) — evoluce kmenů a výběr vakcinačních kmenů

<p class="stat-source">
  Zdroj: <a href="https://szu.gov.cz" target="_blank">SZÚ Praha</a> · NRL chřipka ·
  sezóny od 2012/13 po běžící · kategorie: laboratorní detekce (PCR/IF)
</p>
<p class="stat-source">
  Pozitivita: WHO, FluNet, 2026, data stažena při posledním obnovení panelu; podkladová data poskytla Česká republika (<a href="https://www.who.int/about/policies/publishing/data-policy/terms-and-conditions" target="_blank">podmínky WHO</a>) ·
  ECDC ERVISS: „Dataset provided by ECDC based on data provided by public health authorities, scientific institutes or health care providers in the relevant reporting countries and/or by WHO.“ · Úpravy: pozitivitu z počtu vyšetřených vzorků a záchytů a součty podle typu a subtypu vypočítal portál; práh a trend ILI v přehledu týdne jsou výpočet portálu (viz <a href="/dashboards/influenza-intensity/">Chřipka — intenzita sezóny</a>).
</p>
