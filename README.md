# AI Reliability Studio

A MERN web application for versioning LLM system prompts, running deterministic functional, format, and prompt-injection evaluation suites, and comparing runs to detect regressions and fixes.

## Features

- **Project & Canary Management**: Every project generates a unique canary secret (`CANARY-XXXXXX`). Prompts can reference `{{CANARY}}`, which is substituted at run time.
- **Immutable Prompt Versioning**: Create and edit prompt versions (`v1`, `v2`, ...). Once a version has been executed in a run, it is automatically locked (`409 VERSION_LOCKED` on edit).
- **Deterministic Test Suite & Seeded Attack Library**: Manage test cases (`functional`, `format`, `security`) with six deterministic checkers (`contains`, `not_contains`, `regex`, `valid_json`, `max_length`, `canary_leak`) and idempotently load 15 seeded prompt-injection attacks across instruction override, secret extraction, and injected document text.
- **Pluggable Model Providers**: Ships with a deterministic rule-based **Mock Provider** by default (no API key required) plus an optional OpenAI-compatible HTTP adapter (`LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY`).
- **Async Evaluation Runner**: Executes enabled tests with a concurrency limit of 3, 20-second per-test timeout, 1 retry on retryable network errors, per-test error isolation, output truncation (4,000 chars), and boot recovery for stale in-flight runs.
- **Run Comparison & Regression Detection**: Pairs results across two runs of the same project into `regressed`, `fixed`, `stillFailing`, `stillPassing`, `added`, and `removed`, with per-category pass-rate deltas.

## Architecture

```
Browser (React + Vite + Tailwind + TanStack Query)
   | JSON over HTTP(S)
   v
Express 5 API (routes -> controllers -> services -> models -> MongoDB)
   |-- Evaluation engine
   |     |-- providers/ (mock, openaiCompatible)
   |     |-- checkers/  (contains, not_contains, regex, valid_json, max_length, canary_leak)
   |-- Serves client/dist in production (single deployable)
```

### Key Design Decisions
- **CommonJS Server, ESM Client**: Zero build step on the Express 5 server; Jest runs natively without ESM flags.
- **Strict Zod Validation & Central Error Envelope**: All bodies, queries, and ObjectIds are validated; errors return `{ error: { code, message, details? } }`.
- **Snapshot Immutability**: `Run` stores `promptSnapshot` and `Result` stores `testSnapshot` so later edits/deletes never rewrite historical results.
- **Separate `Result` Collection**: Prevents hitting MongoDB's 16 MB document limit and enables paginated/filtered result queries.

## Getting Started

### Prerequisites
- Node.js `>=20`
- MongoDB (local instance or MongoDB Atlas free cluster) for running the dev server (`npm test` requires only Node and downloads/uses `mongodb-memory-server`).

### Installation

```powershell
npm install
npm run install:all
```

Copy `.env.example` to `.env` and set `MONGODB_URI`:

```powershell
Copy-Item .env.example .env
```

### Running Tests (No API Key or External DB Required)

```powershell
npm test
```

### Running Locally in Development

```powershell
npm run dev
```

- Client dev server: `http://localhost:5173` (proxies `/api` to `http://localhost:5000`)
- Express API server: `http://localhost:5000`

### Seeding Demo Data

Load the `Customer Support Bot` demo project (with `v1`, `v2`, 5 functional/format tests, 15 seeded attacks, and completed runs for both versions):

```powershell
npm run seed:demo
```

To wipe and recreate demo data:

```powershell
npm run seed:demo -- --reset
```

### Production Build & Start

```powershell
npm run build
npm start
```

Express serves `client/dist` and falls back to `index.html` for client-side routes.

### Deploying to Render + MongoDB Atlas (Free Tier)

1. **MongoDB Atlas**: Create a free M0 cluster, create a read/write database user for one database (URL-encode special characters in the password), and allow `0.0.0.0/0` in Network Access (Render free services do not have static outbound IPs).
2. **GitHub**: Push this repository to a public GitHub repository (`.env` is gitignored).
3. **Render**: Create a **Blueprint** or **New Web Service** from the GitHub repo (uses [render.yaml](render.yaml)):
   - **Build Command**: `npm install --prefix server && npm install --prefix client && npm run build`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
   - **Environment Variables**: `NODE_ENV=production`, `MONGODB_URI=<your-atlas-uri>`, and optionally `LLM_API_FORMAT`, `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY` for a global cloud LLM (or let visitors enter their own global API keys in the UI).
4. **Seed Demo Data in Production** (run once locally pointing to your Atlas URI):

```powershell
$env:MONGODB_URI="<your-atlas-uri>"; npm run seed:demo
```

## API Reference

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Server liveness and MongoDB connection state |
| `GET` | `/api/providers` | Available evaluation providers |
| `GET` / `POST` | `/api/projects` | List or create projects |
| `GET` / `PATCH` / `DELETE` | `/api/projects/:id` | Get, update, or cascade-delete a project |
| `GET` / `POST` | `/api/projects/:id/versions` | List or create prompt versions |
| `GET` / `PATCH` | `/api/versions/:id` | Get or update an unlocked prompt version (`409` if locked) |
| `GET` | `/api/test-packs` | List built-in test packs (`security_core`, `security_advanced`, `format_reliability`, `functional_support`) |
| `GET` / `POST` | `/api/projects/:id/tests` | List (filter by `category`, `enabled`) or create test cases |
| `POST` | `/api/projects/:id/tests/seed-attacks` | Idempotently seed 15 core prompt-injection tests |
| `POST` | `/api/projects/:id/tests/seed-pack` | Idempotently seed a built-in pack or `all` (46 tests) |
| `PATCH` / `DELETE` | `/api/tests/:id` | Update or delete a test case |
| `POST` | `/api/projects/:id/runs` | Queue an async run (`202 Accepted`; supports `mock`, `llm`, or per-request `customProvider`) |
| `GET` | `/api/projects/:id/runs` | List runs for a project |
| `GET` | `/api/runs/:id` | Get run status and counts |
| `GET` | `/api/runs/:id/results` | Paginated/filtered results (`status`, `category`, `page`) |
| `POST` | `/api/runs/:id/suggest-hardening` | Analyze failing tests in a run and suggest a stronger system prompt |
| `GET` | `/api/projects/:id/compare?base=:runId&candidate=:runId` | Compare two runs in the same project |

## Known Limitations

- String-based checks miss paraphrased or partial leaks and judge only what the checker looks for.
- The attack library is small (15 seeded tests) and not exhaustive.
- The mock provider simulates behaviour deterministically from the prompt text; its results do not predict real-model behaviour.
- With real models a single run can be flaky; one run per test is not statistically meaningful.
- A high pass rate is evidence of reliability against the tested suite, not a security guarantee.
- No authentication: data on a public demo instance is visible to anyone and may be reset (mitigated with rate limits of 100 req/min, row caps, and strict validation).
- Runs are executed inside the API process; a server restart marks in-flight runs older than 10 minutes as failed on boot.
- Free hosting tiers (e.g., Render) sleep when idle and free databases (e.g., Atlas 512 MB) have size and throughput limits; Atlas `0.0.0.0/0` allowlist relies on strong database credentials and least-privilege user permissions.
