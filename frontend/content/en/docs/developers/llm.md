---
title: "Language models (LLM)"
translationKey: docs-llm
description: "How the portal is connected to a language model, what runs today and how to build on it."
weight: 55
---

## In short

- The portal has access to a language model through the national **e-INFRA CZ (CERIT-SC)** service.
- The model is called **only from GitHub Actions** — not from the server and not from the visitor's
  browser.
- **Nothing the model writes is published on its own.** Every output arrives as a pull request into
  `main` and reaches the site only after a person approves it.
- The first real use is the **comments above charts** (`tools/llm_comments`, workflow
  `llm-comments.yaml`, see [Data comments](#data-comments)). The smoke-test workflow awaits the merge
  of PR #103.

## How it is wired

```
GitHub Actions (a workflow on the main branch)
  │  1. receives the key from the "llm" environment
  │  2. sends the model data and instructions
  ▼
e-INFRA CZ (CERIT-SC) ── language model ──► returns text
  │
  ▼
GitHub Actions
  │  3. writes the text into the site content
  │  4. opens a pull request into main
  ▼
preview on staging → approval by a reviewer → merge → deployment
```

It is the same path the situation reports already take: a content PR, a preview under
`/preview/pr-<number>/`, approval, deployment (see [Releases and deployment](/en/docs/developers/releases/)).

## Provider and model

| | |
|---|---|
| Service | e-INFRA CZ, AI-as-a-service run by CERIT-SC; the models run on their hardware in the Czech Republic |
| Interface | compatible with the OpenAI API (`/v1/models`, `/v1/chat/completions`), `Bearer` authorisation |
| Model | smoke test: `mistral-medium-3.5` (Mistral AI); data comments: `kimi-k3.1-pro` (writes) and `glm-5.3` (reviews) |
| Time limit | 30 minutes per non-streaming request |
| Documentation | [model catalogue](https://docs.cerit-sc.cz/en/docs/ai-as-a-service/llm-models), [API](https://docs.cerit-sc.cz/en/docs/ai-as-a-service/ai-api) |

The model is given by its **exact name, not an alias**. The service's aliases (`mini`, `agentic`, …)
can be pointed at a different model by the provider at any time; an exact name does not change, and
if the provider retires it, the smoke test fails and it is noticed at once. Changing the model has to
be agreed with the portal administrator.

## Key and settings

The key and the settings are in the `elixir-cz-pathogens/pathogensportal` repository, in the
**`llm` environment**:

| Name | Kind | Value |
|---|---|---|
| `LLM_API_KEY` | environment secret | the key to the service |
| `LLM_BASE_URL` | environment variable | `https://llm.ai.e-infra.cz/v1` |
| `LLM_MODEL` | environment variable | `mistral-medium-3.5` |

What follows from this:

- **The `llm` environment releases the key only to runs from the `main` branch.** A workflow run
  from `dev` or any other branch does not get it. Anyone can push to `dev` without review; if the key
  were available there, anyone could print it.
- **A workflow that calls the model has to live on `main`.** A workflow runs from the branch it is
  stored on — so it reaches `main` through a pull request like any other change.
- **The key is not in the `pathogensportal-db` repository.** Code that calls the model therefore
  belongs in the site repository (`pathogensportal`), even when `-db` prepares the data.
- Never print the key to a log or an output. GitHub masks it in logs, but not in files the workflow
  creates.

## Smoke-test workflow

`.github/workflows/llm-smoke.yaml` is started by hand: *Actions → "CHECK: LLM key smoke test" →
Run workflow* on the `main` branch. It asks the service for its list of models, prints it, and fails
if `LLM_MODEL` is not in it. It sends the model nothing, so it costs nothing. Run it whenever
something changes on the service's side or with the key.

## How to call the model from your own workflow

The workflow needs `environment: llm` and passes the variables to the step:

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

In Python, the `openai` library works with a different address:

```python
import os
from openai import OpenAI

client = OpenAI(base_url=os.environ["LLM_BASE_URL"], api_key=os.environ["LLM_API_KEY"])
response = client.chat.completions.create(
    model=os.environ["LLM_MODEL"],
    messages=[
        {"role": "system", "content": "You write short, factual text for epidemiological charts."},
        {"role": "user", "content": "Data: ..."},
    ],
    timeout=1800,
)
print(response.model)                       # the model that actually answered
print(response.choices[0].message.content)
```

Put `response.model` in the pull request description, so the reviewer knows what produced the text.

## What runs today

| Part | State |
|---|---|
| Key and the `llm` environment | set up |
| Smoke-test workflow `llm-smoke.yaml` | prepared in PR #103 into `main`; started by hand once merged |
| Data comments (`llm-comments.yaml`, `tools/llm_comments`) | ready; runs once the workflow is on `main` |
| Containers `llm-agent-be` and `mcp` | running on staging, but only skeletons with a `/health` endpoint; they do not call the model yet |
| Situation reports (Ebola) | the text is prepared by an AI agent outside the portal's infrastructure; it reaches the portal as content PRs with a preview and is approved by a subject-matter reviewer |

## Data comments

Above the dashboard charts there is a short comment (the `comment` shortcode and the `resp`,
`genomics` and `isin` blocks). `pathogensportal-db` composes it with a template from a list of facts
(`scripts/facts.py`). A language model writes a more readable text from the same facts; the
template stays as the fallback.

### What is called when

- Every comment block carries a **facts fingerprint** `facts.sha` in the data (SHA-256 of the values,
  facts and required facts, first 16 characters).
- The `llm-comments.yaml` workflow runs after every staging deploy (so after every data refresh on
  `dev`), after a data change on `main`, and by hand. It reads the data of both `dev` and `main`.
- The model gets **only the blocks whose fingerprint has no text yet**. Unchanged data call nothing
  and cost nothing. Each block is written in Czech and in English separately.

### The loop for one block and language

```
facts ─► input check (missing values, injected instructions) ─► fails: template
  ▼
generator kimi-k3.1-pro writes sentences with placeholders ({ili_now}); code fills in the numbers
  ▼
machine check (numbers only from the facts, required facts, forbidden words, length)
  + independent critic glm-5.3 in a new call without history
  ▼
finding? ─► fix by the generator (at most 2×) ─► both checks again
  ▼
passed everything ─► model text · otherwise ─► template
```

The rules, prompts and checks are in `tools/llm_comments/pravidla.yaml` and `prompts/`. They come
from the measurement in December 2026: published texts had errors in 59 % of texts with the
template, 15 % with the generator alone and 8 % with generator and critic. The ISIN and
e-surveillance blocks were not in that measurement; they have rules of the same kind
(`bloky_portal`) and their first texts deserve a careful read.

The models are in the code (`client.py`) by exact name, not in the `LLM_MODEL` variable: what was
measured is the pair of models and their settings. Changing a model is a code change with a new
measurement and is agreed with the administrator.

### Where the texts live and how they reach the site

- The texts are in `frontend/static/data/llm/comments.json`, keyed by the facts fingerprint. They are
  not written into the chart JSON: those belong to the data pipeline and every run rewrites them.
- The workflow writes them to the branch `content/llm-comments` and opens or updates a **pull
  request into `main`** with a report: model text, template, findings of the checks. The log of all
  calls (prompts, answers, the models' reasoning) is in the run's artifact.
- On the site, `static/js/pp-llm.js` replaces the template with the model text **only when the
  fingerprint matches the facts in the current chart file exactly**. New data with other facts →
  the template again, until a new text passes another PR. The badge next to the comment says who
  wrote it.
- Old texts whose facts are on neither `dev` nor `main` are dropped by the workflow.

### How to review the PR

Open the preview and expand "What this text is based on" under each comment. The numbers in the
text come from the facts (code fills them in); check the meaning: nothing added, no caveat weakened,
nothing stated more firmly than the facts allow. When a text is not right, delete its entry from
`comments.json` in the PR, or close the PR; the page then shows the template.

### By hand and locally

```bash
pip install -r tools/llm_comments/requirements.txt
python -m pytest -q tools/llm_comments                                    # no network
python -m tools.llm_comments plan --charts frontend/static/data/charts    # what would be written
python -m tools.llm_comments run --fake --charts frontend/static/data/charts --store /tmp/c.json
LLM_API_KEY=… python -m tools.llm_comments run --charts frontend/static/data/charts --store /tmp/c.json
```

## Weekly overview "The past week in Czechia"

The page `/weekly/` (menu "Weekly overview", link on the home page under the respiratory tiles)
always shows the latest week and the archive of all weeks. Each week is **one immutable issue**:
`frontend/static/data/tydny/<YYYY-Www>.json` with the figures frozen from the chart JSON
(respiratory overview, 11 diseases of the weekly ÚZIS summary, signals) and three short texts
(lead, respiratory infections, reported diseases). Signals get counts, no model text.

- The texts come from the same loop as the data comments (`tools/llm_comments`). The respiratory
  section uses the measured block `resp_overview`; the lead and the reported diseases use the new
  blocks `tyden_souhrn` and `tyden_isin` in `pravidla.yaml`. `tools/weekly_report/issue.py`
  assembles their facts.
- A text that fails the machine check or the critic is replaced by the template (the required
  facts, sentence by sentence); the page says so next to the text.
- `weekly-report.yaml` runs on Fridays (and by hand): it builds the issue from the data of `dev`
  and opens a **PR into `main`** from `content/weekly-report-<week>`. The PR description carries
  every text and a checklist. The issue is published only on merge. An issue already on `main` is
  never rewritten (unless `--force`).
- The week pages are generated by the content adapter `content/<lang>/weekly/_content.gotmpl` from
  the issue files; templates `layouts/weekly/` and `partials/weekly-issue.html`. Texts are inserted
  escaped: no HTML from the model reaches the page.
- The page always carries a small notice: a language model wrote the text and a person read it;
  figures for the latest weeks are provisional (samples and detections are reported late); the
  issue shows the data as of a date and is not corrected afterwards.

Locally:

```bash
python -m pytest -q tools/weekly_report
python -m tools.weekly_report build --fake --charts frontend/static/data/charts --out frontend/static/data/tydny
LLM_API_KEY=… python -m tools.weekly_report build --charts frontend/static/data/charts --out /tmp/tydny --report /tmp/r.md
```

In a preview (`HUGO_PARAMS_WEEKLYVARIANTS=true`) the page has a switch between three variants: A
lead only, B lead and section texts (default), C lead and the facts as a list.

## Open questions

- **Which identity opens the PR.** A pull request opened with `GITHUB_TOKEN` triggers neither the
  checks nor the preview. The workflow therefore uses the secret `LLM_PR_TOKEN` (a GitHub App or a
  bot account with contents and pull-requests rights) when it exists; without it, close and reopen
  the PR by hand once. The repository setting "Allow GitHub Actions to create and approve pull
  requests" must be on. When the `CONTENT_AUTHOR` variable is set, it must match the identity that
  opens the PR, otherwise no preview is built.
- **Isolating the agent.** If the model is to do more than write text (run tools, read files), it
  needs a separate environment with no access to the network, secrets or the database. For the data
  comments the model only writes; the code runs from `main`, and only data are read from `dev`.
