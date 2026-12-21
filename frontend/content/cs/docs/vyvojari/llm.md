---
title: "Jazykové modely (LLM)"
translationKey: docs-llm
description: "Jak je portál napojený na jazykový model, co dnes běží a jak na tom stavět."
weight: 55
---

## Stručně

- Portál má přístup k jazykovému modelu přes národní službu **e-INFRA CZ (CERIT-SC)**.
- Model se volá **jen z GitHub Actions**, ne ze serveru a ne z prohlížeče návštěvníka.
- **Nic, co model napíše, se nepublikuje samo.** Každý výstup přichází jako pull request do `main`
  a na web se dostane až po schválení člověkem.
- První skutečné použití jsou **komentáře nad grafy** (`tools/llm_comments`, workflow
  `llm-comments.yaml`, viz [Komentáře k datům](#komentáře-k-datům)). Zkušební workflow čeká na
  sloučení PR #103.

## Jak je to zapojené

```
GitHub Actions (workflow na větvi main)
  │  1. dostane klíč z prostředí „llm“
  │  2. pošle modelu data a zadání
  ▼
e-INFRA CZ (CERIT-SC) ── jazykový model ──► vrátí text
  │
  ▼
GitHub Actions
  │  3. zapíše text do obsahu webu
  │  4. otevře pull request do main
  ▼
náhled na stagingu → schválení recenzentem → sloučení → nasazení
```

Je to stejná cesta, jakou už dnes chodí situační reporty: obsahový PR, náhled pod
`/preview/pr-<číslo>/`, schválení, nasazení (viz [Vydávání a nasazení](/docs/vyvojari/vydavani/)).

## Poskytovatel a model

| | |
|---|---|
| Služba | e-INFRA CZ, AI-as-a-service provozovaná CERIT-SC; modely běží na jejich hardwaru v ČR |
| Rozhraní | kompatibilní s OpenAI API (`/v1/models`, `/v1/chat/completions`), autorizace `Bearer` |
| Model | zkušební workflow: `mistral-medium-3.5` (Mistral AI); komentáře k datům: `kimi-k3.1-pro` (píše) a `glm-5.3` (kontroluje) |
| Časový limit | 30 minut na jeden požadavek bez streamování |
| Dokumentace | [katalog modelů](https://docs.cerit-sc.cz/en/docs/ai-as-a-service/llm-models), [API](https://docs.cerit-sc.cz/en/docs/ai-as-a-service/ai-api) |

Model je zadaný **přesným názvem, ne aliasem**. Aliasy služby (`mini`, `agentic`, …) může
provozovatel kdykoli přesměrovat na jiný model; přesný název se nezmění, a když ho provozovatel
stáhne, zkušební workflow selže a hned se to pozná. Změnu modelu je potřeba domluvit se
správcem portálu.

## Klíč a nastavení

Klíč i nastavení jsou v repozitáři `elixir-cz-pathogens/pathogensportal`, v **prostředí
(environment) `llm`**:

| Název | Druh | Hodnota |
|---|---|---|
| `LLM_API_KEY` | tajemství prostředí | klíč ke službě |
| `LLM_BASE_URL` | proměnná prostředí | `https://llm.ai.e-infra.cz/v1` |
| `LLM_MODEL` | proměnná prostředí | `mistral-medium-3.5` |

Co z toho plyne:

- **Prostředí `llm` pustí klíč jen do běhů z větve `main`.** Workflow spuštěný z `dev` nebo
  z jiné větve klíč nedostane. Na `dev` může pushnout kdokoli bez kontroly; kdyby klíč byl
  dostupný tam, mohl by ho kdokoli vypsat.
- **Workflow, který model volá, musí ležet na `main`.** Workflow běží z větve, na které je
  uložený — na `main` se tedy dostane pull requestem jako každá jiná změna.
- **Klíč není v repozitáři `pathogensportal-db`.** Kód, který model volá, proto patří do
  repozitáře webu (`pathogensportal`), i když data připravuje `-db`.
- Klíč nikdy nevypisuj do logu ani do výstupu. GitHub ho v logu sice maskuje, ale ne
  v souborech, které workflow vytvoří.

## Zkušební workflow

`.github/workflows/llm-smoke.yaml` se spouští ručně: *Actions → „CHECK: LLM key smoke test“ →
Run workflow* na větvi `main`. Zeptá se služby na seznam modelů, vypíše ho a selže, pokud v něm
není `LLM_MODEL`. Modelu nic neposílá, takže nic nestojí. Hodí se spustit vždy, když se něco
změní na straně služby nebo klíče.

## Jak volat model z vlastního workflow

Workflow musí mít `environment: llm` a předat proměnné kroku:

```yaml
on:
  workflow_dispatch:
  schedule:
    - cron: "30 3 * * *"

jobs:
  generate:
    runs-on: ubuntu-latest
    environment: llm
    steps:
      - uses: actions/checkout@v5
      - run: python tools/llm_texts.py
        env:
          LLM_API_KEY: ${{ secrets.LLM_API_KEY }}
          LLM_BASE_URL: ${{ vars.LLM_BASE_URL }}
          LLM_MODEL: ${{ vars.LLM_MODEL }}
```

V Pythonu stačí knihovna `openai` s jinou adresou:

```python
import os
from openai import OpenAI

client = OpenAI(base_url=os.environ["LLM_BASE_URL"], api_key=os.environ["LLM_API_KEY"])
response = client.chat.completions.create(
    model=os.environ["LLM_MODEL"],
    messages=[
        {"role": "system", "content": "Píšeš stručné a věcné texty k epidemiologickým grafům."},
        {"role": "user", "content": "Data: ..."},
    ],
    timeout=1800,
)
print(response.model)                       # model, který skutečně odpověděl
print(response.choices[0].message.content)
```

`response.model` zapiš do popisu pull requestu, aby recenzent věděl, čím text vznikl.

## Co dnes běží

| Část | Stav |
|---|---|
| Klíč a prostředí `llm` | nastavené |
| Zkušební workflow `llm-smoke.yaml` | připravený v PR #103 do `main`; po sloučení se spouští ručně |
| Komentáře k datům (`llm-comments.yaml`, `tools/llm_comments`) | hotové; běží, jakmile workflow leží na `main` |
| Kontejnery `llm-agent-be` a `mcp` | běží na stagingu, ale jsou to jen kostry s endpointem `/health`; model zatím nevolají |
| Situační reporty (Ebola) | texty připravuje AI agent mimo infrastrukturu portálu; na portál přicházejí jako obsahové PR s náhledem a schvaluje je odborný recenzent |

## Komentáře k datům

Nad grafy panelů je krátký komentář (shortcode `comment` a bloky `resp`, `genomics`, `isin`).
`pathogensportal-db` ho skládá šablonou ze seznamu faktů (`scripts/facts.py`). Jazykový model
z týchž faktů napíše čtivější text; šablona zůstává jako záloha.

### Co se kdy volá

- Každý blok s komentářem má v datech **otisk faktů** `facts.sha` (SHA-256 z hodnot, faktů a
  povinných faktů, prvních 16 znaků).
- Workflow `llm-comments.yaml` běží po každém nasazení stagingu (tedy po každém obnovení dat na
  `dev`), po změně dat na `main` a ručně. Čte data z `dev` i z `main`.
- Model dostane **jen bloky, jejichž otisk ještě nemá text**. Beze změny dat se nic nevolá a nic
  neplatí. Každý blok se píše česky i anglicky zvlášť.

### Smyčka pro jeden blok a jazyk

```
fakta ─► vstupní kontrola (chybějící hodnoty, vložené pokyny) ─► neprojde: šablona
  ▼
generátor kimi-k3.1-pro píše věty se zástupnými znaky ({ili_now}); čísla dosadí kód
  ▼
strojová kontrola (čísla jen z faktů, povinné fakty, zakázaná slova, délka)
  + nezávislý kontrolor glm-5.3 v novém volání bez historie
  ▼
nález? ─► oprava generátorem (nejvýš 2×) ─► znovu obě kontroly
  ▼
prošlo vším ─► text modelu · jinak ─► šablona
```

Pravidla, zadání a kontroly jsou v `tools/llm_comments/pravidla.yaml` a `prompts/`. Jsou převzaté
z měření v prosinci 2026: chyby ve zveřejněném textu měla šablona v 59 % textů, samotný generátor
v 15 %, generátor s kontrolorem v 8 %. Bloky ISIN a e-surveillance v měření nebyly; mají pravidla
stejného druhu (`bloky_portal`) a jejich první texty je třeba číst pozorně.

Modely jsou v kódu (`client.py`) přesným jménem, ne v proměnné `LLM_MODEL`: změřená je dvojice
modelů a jejich nastavení. Změna modelu je změna kódu s novým měřením a domlouvá se se správcem.

### Kde texty jsou a jak se dostanou na web

- Texty jsou ve `frontend/static/data/llm/comments.json`, klíčem je otisk faktů. Do grafových JSON
  se nezapisují: ty patří datové pipeline a každý běh je přepíše.
- Workflow je zapíše na větev `content/llm-comments` a otevře nebo aktualizuje **pull request do
  `main`** s přehledem: text modelu, šablona, nálezy kontrol. Záznam všech volání (zadání,
  odpovědi, úvahy modelů) je v artefaktu běhu.
- Na webu `static/js/pp-llm.js` nahradí šablonu textem modelu **jen tehdy, když otisk faktů
  v aktuálním grafovém souboru přesně sedí**. Nová data s jinými fakty → zase šablona, dokud nový
  text neprojde dalším PR. Štítek u komentáře ukazuje, kdo text napsal.
- Staré texty, jejichž fakta už nejsou na `dev` ani na `main`, workflow ze souboru vyřadí.

### Jak recenzovat PR

Otevři náhled a u každého komentáře rozbal „Z čeho text vychází“. Čísla v textu pocházejí
z faktů (dosazuje je kód); kontroluj význam: nic nepřidáno, žádné upozornění zeslabené, nic
přehnaně jisté. Když text nesedí, smaž jeho záznam z `comments.json` v PR, nebo PR zavři; stránka
pak ukáže šablonu.

### Ručně a lokálně

```bash
pip install -r tools/llm_comments/requirements.txt
python -m pytest -q tools/llm_comments                                    # bez sítě
python -m tools.llm_comments plan --charts frontend/static/data/charts    # co by se psalo
python -m tools.llm_comments run --fake --charts frontend/static/data/charts --store /tmp/c.json
LLM_API_KEY=… python -m tools.llm_comments run --charts frontend/static/data/charts --store /tmp/c.json
```

## Týdenní přehled „Uplynulý týden v ČR“

Stránka `/weekly/` (menu „Týdenní přehled“, odkaz na hlavní stránce pod respiračními dlaždicemi)
ukazuje vždy nejnovější týden a archiv všech týdnů. Každý týden je **jedno neměnné číslo**:
`frontend/static/data/tydny/<YYYY-Www>.json` se zmrazenými údaji z grafových JSON (respirační
přehled, 11 nemocí z týdenního souhrnu ÚZIS, signály) a třemi krátkými texty (úvod, respirační
infekce, hlášené nemoci). Signály text modelu nemají, jen počty.

- Texty píše stejná smyčka jako komentáře k datům (`tools/llm_comments`). Respirační sekce
  používá změřený blok `resp_overview`, úvod a hlášené nemoci nové bloky `tyden_souhrn`
  a `tyden_isin` v `pravidla.yaml`. Fakta pro ně skládá `tools/weekly_report/issue.py`.
- Text, který neprojde strojovou kontrolou nebo kontrolorem, nahradí šablona (povinné fakty
  věta po větě); stránka to u textu řekne.
- Workflow `weekly-report.yaml` běží v pátek (a ručně): sestaví číslo z dat `dev` a otevře **PR do
  `main`** z větve `content/weekly-report-<týden>`. Popis PR obsahuje všechny texty a kontrolní
  seznam. Vyjde až sloučením. Číslo, které na `main` už je, se nepřepisuje (jen `--force`).
- Stránky týdnů generuje content adapter `content/<jazyk>/weekly/_content.gotmpl` ze souborů
  čísel; šablony `layouts/weekly/` a `partials/weekly-issue.html`. Text se vkládá escapovaný,
  žádné HTML z modelu se na stránku nedostane.
- Na stránce je vždy malé upozornění: text napsal jazykový model a četl ho člověk; čísla za poslední
  týdny jsou předběžná (vzorky a záchyty se hlásí se zpožděním); číslo ukazuje stav dat k datu
  a dodatečně se neopravuje.

Lokálně:

```bash
python -m pytest -q tools/weekly_report
python -m tools.weekly_report build --fake --charts frontend/static/data/charts --out frontend/static/data/tydny
LLM_API_KEY=… python -m tools.weekly_report build --charts frontend/static/data/charts --out /tmp/tydny --report /tmp/r.md
```

V náhledu (`HUGO_PARAMS_WEEKLYVARIANTS=true`) má stránka přepínač tří variant: A jen úvod, B úvod
a texty sekcí (výchozí), C úvod a fakta jako body.

## Otevřené otázky

- **Pod jakou identitou PR otevírat.** Pull request otevřený s `GITHUB_TOKEN` nespustí kontroly
  ani náhled. Workflow proto použije tajemství `LLM_PR_TOKEN` (GitHub App nebo účet robota
  s právy contents a pull-requests), když existuje; bez něj je potřeba PR jednou zavřít a znovu
  otevřít ručně. V nastavení repozitáře musí být povoleno „Allow GitHub Actions to create and
  approve pull requests“. Když je nastavená proměnná `CONTENT_AUTHOR`, musí odpovídat identitě,
  pod kterou PR vzniká, jinak se náhled nepostaví.
- **Izolace agenta.** Pokud má model víc než psát text (spouštět nástroje, číst soubory),
  potřebuje oddělené prostředí bez přístupu k síti, tajemstvím a databázi. Komentáře k datům
  model jen píší; kód běží z `main`, z `dev` se čtou jen data.
