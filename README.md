# Pathogen Portal CZ

The Czech portal for tracking pathogen data (COVID-19, influenza, …). The **frontend** is a static site
built with [Hugo](https://gohugo.io/); the **backend** consists of containerized FastAPI services.

Production runs at **https://pathogens.vm.cesnet.cz/** (Apache, Let's Encrypt certificate).

> **Language:** the site's content is in Czech (that is what the public reads). Everything else — docs,
> code, comments, commit messages — is in English.

## Structure

```
frontend/            Hugo site (the theme is a git submodule under frontend/themes/)
frontend/content/    page content (dashboards, news, …)
frontend/layouts/    template overrides from the theme (see "Theme template overrides")
frontend/static/     static assets incl. frontend/static/data/charts/*.json for the charts
frontend/static/vendor/  locally hosted Bootstrap, jQuery, DataTables, Chart.js
                         (see "Why the libraries are local and not from a CDN")
backend/             FastAPI services — one directory = one container
  website-be/          API gateway and business logic
  llm-agent-be/        the AI core (semantic queries, reasoning)
  mcp/                 Model Context Protocol adapter
deploy/              docker-compose (production + dev override) + .env.example
.github/workflows/   CI and automations (see WORKFLOWS_GUIDE.md)
```

The scrapers and DB schema live in a separate repo, **`pathogensportal-db`**, attached as a **git
submodule** (`pathogensportal-db/`, pinned to a tag). Server provisioning and monitoring are managed in a
separate private infrastructure repository.

## Theme template overrides

The `hugo-pathogens-portal` theme is a git submodule (an external repository), so it is not edited directly.
Hugo can override any theme template with a file of the same name in `frontend/layouts/`. This is used
for:

- `frontend/layouts/partials/head.html`, `footer.html` — loading local (not CDN) libraries, see below
- `frontend/layouts/partials/navbar.html` — fixing the ELIXIR logo link (it should go to
  `elixir-europe.org`, not back to the home page)
- `frontend/layouts/dashboards/single.html` — a local Chart.js instead of the CDN one

When updating the theme (the submodule), check whether these overrides still make sense.

### Chart data

Chart JSON is **committed** into `frontend/static/data/charts/` (the site is purely static). To regenerate:
```bash
git submodule update --init --recursive
OUTPUT_DIR=../frontend/static/data/charts python pathogensportal-db/scripts/generate_json.py
# or in a container:
docker compose -f deploy/docker-compose.yml --profile tools run --rm datascrapper
```

### How data reaches the site: static first, the API as a bonus

The committed JSON is still both the **source of truth and the fallback** — the site works unchanged
without a backend. On top of that, there is a live path through `website-be`:

```
external sources ──scrapers──> CSV ──generate_json.py──> chart JSON ──┬──> committed to git ──> /data/charts/*.json
                                                                      └──> app.loader ──> Postgres ──> /api/charts/<key>
```

The frontend (`static/js/pp-charts.js`) asks `/api/charts` **once per page**. When the API answers, the
charts take their data from the database; when it doesn't, they load the static file. The payload is
byte-for-byte identical in both cases, so only the URL differs. Each card's footer shows where the data
came from ("live data from the database" / "static snapshot of the data").

Populating the database (idempotent — `recorded_at` is the file's mtime):
```bash
docker compose -f deploy/docker-compose.yml -f deploy/docker-compose.dev.yml \
  exec website-be python -m app.loader
```

The data lives in the `dashboard_data` table from the submodule's schema; `website-be` can create it
itself (`app/db.py`) so it also works against a DB without `init.sql`.

### Chart appearance

Chart colours, spacing and typography live in `frontend/static/css/dashboards.css` as CSS variables
(`--pp-*`); `pp-charts.js` reads them from there and **ignores the colours written in the chart JSON**,
so the portal's appearance does not depend on the generator in the `pathogensportal-db` submodule. The
eight-colour data palette is validated for distinguishability under colour blindness, so don't reorder the
slots; the ninth and further series collapse into a grey "Other" (they stay itemized in the table below
the chart).

Dark mode is prepared (a set of tokens under `[data-bs-theme="dark"]`) but only switches on once a theme
toggle is added across the whole site — currently nothing sets that attribute on `<html>`.

## Local development

Requires Docker + Docker Compose. The theme is a submodule → clone with `--recurse-submodules`.

```bash
docker compose -f deploy/docker-compose.yml -f deploy/docker-compose.dev.yml up
```

- Hugo dev server: http://localhost:1313/ (live reload)
- website-be / llm-agent-be / mcp: `127.0.0.1:8000` / `:8001` / `:8002` (health: `/health`)
- PostgreSQL: `127.0.0.1:5432`

The dev server runs on a different port from the API, so the frontend needs an absolute URL: compose
passes `HUGO_PARAMS_APIBASE=http://localhost:8000` (in production both sit behind the same Apache and
`params.apibase` stays empty). Note the parameter name has **no underscore**, deliberately — Hugo treats
`_` in an env variable as a level separator, so `HUGO_PARAMS_API_BASE` would produce `params.api.base`.

For the charts to use live data, the loader has to be run once after startup (see above) — otherwise the
database is empty and the frontend stays on the static JSON.

Secrets: copy `deploy/.env.example` to `deploy/.env` and fill it in (it is not committed).

## Building the FE / testing the BE

```bash
(cd frontend && hugo --minify)                         # -> frontend/public/
(cd backend/website-be && pip install -r requirements.txt && pytest)
```

### European comparisons

The `europe` shortcode on the disease, flu and wastewater dashboards reads a small
`europe_*.json` file from `frontend/static/data/charts/`. The initial HTML, interactive controls
and CSV export share that snapshot. The full JSON is also linked from the page and its structured
data. No third-party requests are needed to see the results. A missing file omits its panel.
The SZÚ map and general PubMed search work even without the European data release.

After a clean Hugo build, run the bilingual checks with the existing tools dependencies.

```bash
python -m pip install -r tools/requirements.txt
python tools/check_europe.py              # supports older or partial data releases
python tools/check_europe.py --complete   # release check with all six files present
```

For a visual check, change year on the tick-borne page and diagnosis on the gastrointestinal
page. Check the positive and total tests for a flu week, then select another virus and sampling
date in the Swedish grid. Verify that downloads match the selected series. A flu CSV includes
all displayed weeks. A wastewater CSV includes all dates for the selected virus.

The companion generator is `scripts/compute_europe.py` in `pathogensportal-db`.
Keep the existing release pin until a reviewed data release contains it. A feature-branch
snapshot supports local review but cannot enable refresh on the server. Regenerate through
the standard release process when promoting these changes. Never edit generated JSON by hand.

## Why the libraries are local and not from a CDN

The theme's template originally loaded Bootstrap, Bootstrap Icons, DataTables, jQuery and Chart.js from
external CDNs (`cdn.jsdelivr.net`, `cdn.datatables.net`, `code.jquery.com`). On networks that block or
filter those domains (common on academic and corporate networks), the CSS/JS never loaded at all and the
page rendered unstyled. Therefore all of those libraries are hosted locally in
`frontend/static/vendor/`, and the templates reference them by a **relative** path (`/vendor/...`), so
they are always loaded from the same domain and the same protocol (http/https) as the rest of the page.

**Important:** anything in `frontend/layouts/` (the template overrides) must reference the site's own assets by a
relative path or through Hugo's `.RelPermalink`, never `.Permalink` (which generates an absolute URL from
`baseURL`, i.e. hardcoded `https://`) — otherwise, when visited over `http://`, the browser attempts a
CORS request elsewhere and fails on an untrusted certificate.

## Conventions and deployment

Commit/branch conventions and workflows: see `CONTRIBUTING.md` and `.github/workflows/WORKFLOWS_GUIDE.md`.
In production, Apache serves the static Hugo build (TLS: Let's Encrypt) and is the reverse proxy in front
of the BE services. Pushes to `dev` deploy to staging and merges into `main` deploy to production
automatically; see the deploy section of `WORKFLOWS_GUIDE.md`.

## Licence

Two licences, by what a file is (decided 22 Oct 2026):

| What | Licence | File |
|---|---|---|
| Code — templates, styles, scripts, backend, workflows, tools | MIT | [`LICENSE`](LICENSE) |
| Content and data — `frontend/content/`, `frontend/static/data/`, `frontend/data/` | CC BY 4.0 | [`LICENSE-CC-BY-4.0`](LICENSE-CC-BY-4.0) |

Third-party files keep their own licences: the libraries in `frontend/static/vendor/`, the theme
submodule and the images credited in `frontend/static/images/cards/CREDITS.md`. The
`pathogensportal-db` submodule carries its own licence. **Data taken over from a third-party source
stay under that source's terms** (listed in `frontend/data/sources.yaml`); CC BY 4.0 covers the
portal's own texts, charts and processing.
