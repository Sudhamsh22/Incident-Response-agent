# Retrace

**Incident response, with memory.** An on-call copilot built from the Incident Response Agent build plan: recall past outages, cite the evidence, avoid previously failed fixes, and learn from an engineer’s verdict.

![Retrace incident workspace](artifacts/workspace-desktop.png)

## Run locally

Requires Node.js 22+ and Python 3.11–3.13. No API keys are needed for the local demo.

```sh
python -m venv .venv
```

On Windows:

```powershell
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
npm ci
npm run evaluate
npm run dev
```

On macOS or Linux:

```sh
.venv/bin/python -m pip install -r backend/requirements.txt
npm ci
npm run evaluate
npm run dev
```

Open **http://127.0.0.1:3000**. FastAPI runs at **http://127.0.0.1:8000**, with interactive API documentation at **/docs**. The npm commands automatically prefer the project’s `.venv`, so shell activation is optional.

The first API start creates SQLite data and seeds forty synthetic memories plus three open alerts. The workspace automatically investigates the payment alert. Nothing connects to infrastructure or runs commands.

## What works

- **Incident workspace:** select or create an alert, inspect logs and activity, and receive a ranked diagnosis.
- **Memory comparison:** toggle memory off for the general baseline and on for evidence from similar incidents.
- **Visible memory:** inspect recalled incidents, original logs, fix outcomes, and their influence on the response.
- **Failure memory:** warnings link remedies to the incidents where they failed. Contradictory outcomes suppress a previously successful remedy pending investigation.
- **Learning loop:** record a fix as worked or failed, correct the suspected cause, and add verification notes. Successful verdicts resolve incidents; failed verdicts keep them open. Both become retrievable lessons.
- **History and memory bank:** searchable tables, service and status filters, detail dialogs, and keyboard search (`Ctrl/⌘ K`).
- **Failure patterns:** service-filtered local summaries and optional on-demand Hindsight reflection.
- **Evaluation:** measured local memory on/off results, with methods and limitations shown in the UI.
- **Responsive interface:** desktop and mobile layouts, keyboard navigation, dialog focus handling, loading states, and recoverable errors.

## Two explicit operating modes

| Layer      | Credential-free demo                                  | Configured cloud                                       |
| ---------- | ----------------------------------------------------- | ------------------------------------------------------ |
| Interface  | Next.js App Router, React, Tailwind CSS, Lucide icons | Same                                                   |
| API        | FastAPI + Pydantic                                    | Same                                                   |
| App data   | SQLite incident and verdict records                   | Same; hosting needs persistent storage                 |
| Recall     | Local lexical matching                                | Hindsight recall, followed by local document hydration |
| Diagnosis  | Deterministic fixture-driven suggestions              | Groq JSON responses validated by Pydantic              |
| Retention  | Local transaction, available immediately              | Local transaction plus asynchronous Hindsight retain   |
| Reflection | Group recorded outcomes by failure family             | Hindsight reflect, with local grouped evidence         |

Local fallback is never labeled as Hindsight or LLM inference. Settings distinguish “configured” from a tested connection. No credentials were supplied during this build, so live cloud requests have **not** been verified.

## Connect Hindsight and Groq

Copy `.env.example` to `.env` and set the server-side credentials:

```dotenv
HINDSIGHT_API_URL=https://your-hindsight-endpoint
HINDSIGHT_API_KEY=your-key
HINDSIGHT_BANK_ID=retrace-your-team
GROQ_API_KEY=your-key
GROQ_MODEL=openai/gpt-oss-120b
GROQ_BACKUP_MODEL=qwen/qwen3.8-27b
```

Then run:

```sh
npm run seed -- --cloud
npm run dev
```

The cloud seed creates a team bank, submits incident documents with deterministic IDs, and creates a **“Recurring failure patterns and unsafe fixes”** mental model. It refreshes after consolidation with a thirty-minute refresh floor. Retention/indexing is asynchronous; wait for indexing before the live demo. Reflection stays outside the alert diagnosis path.

Model availability varies by account. The backup is configurable and uses an ID listed in the current [Groq documentation](https://console.groq.com/docs/structured-outputs). Integration calls follow the [Hindsight Python client](https://hindsight.ai/oss/sdks/python) and [mental model API](https://hindsight.ai/oss/developer/api/mental-models).

Each deployment has one server-configured team bank. There is no authentication or tenant switching. Use a separate deployment, database, and bank per team; isolation is a deployment convention, not a multi-tenant access-control system.

## Reliability and boundaries

The backend recalls directly, then requests JSON from Groq. Pydantic rejects malformed output, extra fields, unknown citation IDs, and recognized failed-remedy recommendations. The primary model is attempted twice, followed by the backup, within a bounded response budget. No function calling is used in this path.

If Hindsight fails, the UI shows an explicit warning and local matches. A successful empty cloud recall stays empty. If Groq fails or returns invalid output, recalled evidence remains visible with deterministic suggestions. Cloud facts must reference local incident documents before they can become incident citations. Current recorded attempts are also supplied as explicitly labeled local context, so a failed remedy stays excluded while cloud indexing is pending.

Verdicts and cloud outbox entries commit together. Duplicate verdicts for an analysis are rejected. Pending/failed submissions can be retried from settings. Submitted does not mean cloud indexing is complete. Stable document IDs and replacement updates limit duplicate documents.

Common keys, bearer tokens, passwords, connection-string passwords, and private-key blocks are redacted before storage or provider calls. Redaction is best-effort. Failed-fix matching handles lexical variants but cannot prove semantic equivalence for every paraphrase. Commands require human review and are never executed.

The seed data is fictional. Live infrastructure integrations, automatic remediation, logins, multi-agent orchestration, and production monitoring remain outside scope.

## Measured local evaluation

Run `npm run evaluate` to regenerate `backend/evaluation.json` from forty fixed memories and ten held-out synthetic alerts.

| Measure                          | Memory off | Memory on | Plan target   |
| -------------------------------- | ---------- | --------- | ------------- |
| Exact labeled root-cause matches | 0/10       | 10/10     | At least 8/10 |
| Known failed fixes recommended   | 0          | 0         | 0             |
| Invented incident citations      | 0          | 0         | 0             |
| Slowest local response           | 1 ms       | 1 ms      | <10 seconds   |

These results measure the deterministic engine, exclude network latency, and use a narrow synthetic taxonomy. They are **not** cloud performance or production accuracy. The baseline supplies general checks; 0/10 exact family labels does not mean those checks are useless. See [dataset notes](docs/DATASET.md) for limitations. Current timing is in the JSON report and UI.

## Verify

```sh
npm run typecheck
npm test
npm run test:e2e
npm run build
```

The API suite tests learning, contradictory outcomes, citation constraints, no-match behavior, redaction, duplicate verdicts, validation, and mocked cloud failures. Browser tests cover investigations, memory comparison, verdicts and later recall, filters, reflection, evaluation, search, and mobile layout.

Browser tests use Google Chrome, isolated ports 3001/8001, and separate temporary databases. To use Chromium, remove `channel: "chrome"` in `playwright.config.ts` and run `npx playwright install chromium`. Screenshots are saved in `artifacts/`.

## Deploy

### Docker

```sh
docker compose up --build
```

The frontend binds to `127.0.0.1:3000`; the API stays on the internal network. A named volume preserves SQLite. Optional credentials are loaded from `.env`. Docker files are provided but were not executed in this environment.

### Vercel + Render

1. Push the project to your repository.
2. Deploy the API using `render.yaml`. It requests a **paid persistent-disk plan** so SQLite survives restarts. Configure private credentials only for cloud mode.
3. Import the repository into Vercel. Set `API_URL` to the Render HTTPS URL **before building**; Next.js proxies `/api/*` to it.
4. For a cloud demo, run the cloud seed from the hosted API environment. Local document IDs must match retained documents.
5. Verify a cited diagnosis, a verdict, a related alert, and fallback behavior on the hosted app.

No hosting resources have been created. This no-login MVP is for a controlled demo with synthetic data. Anyone who reaches a public deployment can write incidents and verdicts; organizational use needs authentication, authorization, quotas, audit trails, and broader evaluation.

## Project map

```text
app/                    Next.js workspace, styling, and app icon
lib/                    Typed API client and frontend types
backend/main.py         FastAPI routes and reflection
backend/engine.py       Recall, validated diagnosis, Groq, retain
backend/store.py        SQLite transactions and outbox
backend/data.py         Synthetic memories and holdout alerts
backend/safety.py       Secret redaction
backend/tests/          API and safety tests
tests/                  Playwright browser tests
docs/DEMO.md            Three-minute demo and reset instructions
docs/DATASET.md         Provenance and evaluation limitations
```

The PDF is treated as product requirements and planning context. External submission, account, billing, social-post, and team-coordination tasks were not performed. The [demo guide](docs/DEMO.md) records the remaining release steps.
