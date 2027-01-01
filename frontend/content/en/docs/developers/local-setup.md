---
title: "Local setup"
translationKey: docs-local-setup
description: "How to run the website on your own computer."
weight: 20
---

## Requirements

- [Hugo](https://gohugo.io/) **0.164.0 extended** (the same version as in CI)
- git
- optionally Python 3.12 for the backend and Docker for the full stack

## Website

```bash
git clone --recurse-submodules https://github.com/elixir-cz-pathogens/pathogensportal.git
cd pathogensportal/frontend
hugo server                 # http://localhost:1313/
```

The repository has two submodules: the theme `frontend/themes/hugo-pathogens-portal` and the data
processing `pathogensportal-db`. Without the theme Hugo builds empty pages; if you cloned without
`--recurse-submodules`, run `git submodule update --init`.

Production build: `hugo --minify` (output in `frontend/public/`).

## Backend and the full stack

```bash
(cd backend/website-be && pip install -r requirements.txt && pytest)

# Hugo + backend + PostgreSQL, ports on 127.0.0.1 only
docker compose -f deploy/docker-compose.yml -f deploy/docker-compose.dev.yml up
```

## New chart data

The chart data in `frontend/static/data/charts/` are refreshed by the server pipeline itself (see
[Architecture](/en/docs/developers/architecture/)) and are not committed by hand. To regenerate them
locally, use the current `dev` branch of the data processing. The `pathogensportal-db` submodule is
pinned to an older release, so do not use it for this:

```bash
git clone -b dev https://github.com/elixir-cz-pathogens/pathogensportal-db.git
cd pathogensportal-db
pip install -r requirements.txt
export DATA_DIR=$PWD/data
export OUTPUT_DIR=/path/to/pathogensportal/frontend/static/data/charts   # absolute path

python scripts/run_all.py                 # downloads the sources (takes tens of minutes)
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

The container from the repository's `Dockerfile` runs the same sequence; its `README.md` describes
the steps. For a preview it is enough to regenerate only the charts you are working on. Do not add
the changed JSON files to a commit.
