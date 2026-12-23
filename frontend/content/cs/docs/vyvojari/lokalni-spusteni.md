---
title: "Lokální spuštění"
translationKey: docs-local-setup
description: "Jak web spustit na vlastním počítači."
weight: 20
---

## Požadavky

- [Hugo](https://gohugo.io/) **0.164.0 extended** (stejná verze jako v CI)
- git
- volitelně Python 3.12 pro backend a Docker pro celý stack

## Web

```bash
git clone --recurse-submodules https://github.com/elixir-cz-pathogens/pathogensportal.git
cd pathogensportal/frontend
hugo server                 # http://localhost:1313/
```

Repozitář má dva submoduly: motiv `frontend/themes/hugo-pathogens-portal` a datové zpracování
`pathogensportal-db`. Bez motivu Hugo sestaví prázdné stránky; pokud jste klonovali bez
`--recurse-submodules`, spusťte `git submodule update --init`.

Produkční build: `hugo --minify` (výstup do `frontend/public/`).

## Backend a celý stack

```bash
(cd backend/website-be && pip install -r requirements.txt && pytest)

# Hugo + backend + PostgreSQL, porty jen na 127.0.0.1
docker compose -f deploy/docker-compose.yml -f deploy/docker-compose.dev.yml up
```

## Nová data pro grafy

Grafová data v `frontend/static/data/charts/` obnovuje serverová pipeline sama (viz
[Architektura](/docs/vyvojari/architektura/)) a necommitují se ručně. Lokálně je přegenerujete
z aktuální větve `dev` datového zpracování. Submodul `pathogensportal-db` je připnutý na starší
vydanou verzi, proto ho na to nepoužívejte:

```bash
git clone -b dev https://github.com/elixir-cz-pathogens/pathogensportal-db.git
cd pathogensportal-db
pip install -r requirements.txt
export DATA_DIR=$PWD/data
export OUTPUT_DIR=/cesta/k/pathogensportal/frontend/static/data/charts   # absolutní cesta

python scripts/run_all.py                 # stažení zdrojů (trvá desítky minut)
python scripts/generate_json.py
python scripts/detect_anomalies.py
python scripts/detect_anomalies.py --zdroj tydenni
python scripts/compute_mem.py
python scripts/compute_nowcast.py
python scripts/compute_resp.py
python scripts/compute_genomics.py
python scripts/compute_isin.py
python scripts/compute_esurv.py
python scripts/last_checked.py
```

Stejné pořadí spouští kontejner z `Dockerfile` repozitáře; popis kroků je v jeho `README.md`.
Pro náhled stačí přegenerovat jen grafy, na kterých pracujete. Změněné JSON pak
do commitu nepřidávejte.
