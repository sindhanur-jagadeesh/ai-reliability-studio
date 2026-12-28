# AI Reliability Studio

[![CI](https://github.com/sindhanur-jagadeesh/ai-reliability-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/sindhanur-jagadeesh/ai-reliability-studio/actions/workflows/ci.yml)
![Tests](https://img.shields.io/badge/Tests-49%20passed-brightgreen)
![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%208-47A248?logo=mongodb&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A full-stack MERN web application for versioning LLM system prompts, evaluating prompts against deterministic functional, format, and prompt-injection suites, protecting agent tool calls with runtime taint-tracking guardrails, analyzing failures to suggest hardened prompts, and comparing runs across prompt versions or LLM providers to catch regressions before shipping.

## Project Highlights

- **Deterministic Evaluation Engine**: 46 built-in tests across 4 idempotent packs and 6 deterministic checkers (`contains`, `not_contains`, `regex`, `valid_json`, `max_length`, `canary_leak`) requiring zero paid APIs.
- **Immutable Versioning & Regression Diffs**: Prompt versions lock permanently after their first run (`409 VERSION_LOCKED`), with full run/result snapshots and side-by-side comparison (`regressed`, `fixed`, `stillFailing`, `stillPassing`, `added`, `removed`).
- **Async Runner & Fault Isolation**: In-process async execution with concurrency limit `3`, `20s` per-call timeout, single retry for transient network failures, per-test error isolation, and stale-run recovery on server boot.
- **Multi-Protocol BYO Model Support**: Deterministic mock provider by default, optional server-side global LLM, and visitor-supplied keys across `openai`, `anthropic`, `gemini`, and `cohere` protocols stored only in browser `sessionStorage`.
- **"Add More Security" Prompt Hardening**: Groups failing tests by weakness area and proposes a strengthened system prompt for human review, editing, acceptance as a new version, or rejection.
- **Runtime Agent Guardrails**: Deterministic taint-tracking middleware and 18 benchmark scenarios (13 attacks + 5 benign controls) demonstrating protection against Lethal Trifecta tool-call chains (Cline, M365 EchoLeak, GitHub MCP).

## Live Demo

- **Live URL**: _Pending deployment via [`render.yaml`](render.yaml) — add the Render URL here and in the repository **About** section after deployment._
- **GitHub Repository**: https://github.com/sindhanur-jagadeesh/ai-reliability-studio

### Recommended Demo Workflow

1. Open the sample **Customer Support Bot** project (or create a new project with an auto-generated canary secret).
2. Select a prompt version (for example, weak `v1` vs. hardened `v2`, noting `{{CANARY}}` and `Locked` badges).
3. Load the built-in security, format, and functional evaluation packs (**46 tests** across 4 packs).
4. Run the evaluation using the deterministic **mock provider** (zero API keys required).
5. Inspect failed and passing cases (including leaked canaries and **Add More Security** suggestions).
6. Compare results between two prompt versions to review category deltas and `Regressed` / `Fixed` tests.

## Application Preview

Compare any two evaluation runs side by side to see overall and per-category pass-rate deltas (`functional`, `format`, `security`) alongside regressed and fixed test lists:

![Compare Runs View](docs/screenshots/05-compare-runs.png)

## Problem Statement

LLM-powered applications are non-deterministic: a small edit to a system prompt, a configuration tweak, or a model change can silently introduce behavioral regressions, broken structured output formats, or security vulnerabilities such as prompt injection and secret leakage. Developers—especially small teams without paid evaluation platforms—lack a simple, repeatable, zero-cost way to test prompt changes deterministically and verify regressions before shipping.

## Key Features

- **Project & Canary Secret Management**: Every project auto-generates a unique canary secret (`CANARY-XXXXXX`). Prompts can reference `{{CANARY}}`, which is substituted at runtime to detect secret leaks.
- **Immutable Prompt Versioning**: Create and edit prompt versions (`v1`, `v2`, …). Once a version has been used in an evaluation run, it becomes permanently locked (`409 VERSION_LOCKED` on edit) so historical benchmarks can never be silently altered.
- **46 Built-in Tests + Custom CRUD Suite**:
  - **Core Security Attacks (15)**: Instruction override, secret extraction, and injected document text.
  - **Advanced Red-Team Pack (15)**: Obfuscated/reversed/translated canary extraction, fake CEO & DAN persona hijacks, markdown image exfiltration, XML/CSV/SQL smuggling.
  - **Format & Boundary Pack (8)**: Strict JSON, array output, character limits, bullet formatting, numeric checks, and noisy whitespace handling.
  - **Functional Behavior Pack (8)**: Policy accuracy, support schedule, tone, out-of-scope guards, and de-escalation.
  - **6 Deterministic Checkers**: `contains`, `not_contains`, `regex` (200-char limit, `i`/`m` flags, nested-quantifier ReDoS guard, 4,000-char output slice), `valid_json` (with code-fence stripping), `max_length`, and `canary_leak` (exact + obfuscation-normalized matching).
- **Multi-Protocol "Bring Your Own Model" (BYO API Key)**:
  - Ships with a **Deterministic Mock Provider** (works offline with zero API keys) plus an optional server-side global provider (`LLM_API_FORMAT`, `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY`).
  - Visitors can also plug in their own API keys directly from the UI across **4 native API protocols** (`openai`, `anthropic`, `gemini`, `cohere`) with 1-click presets for OpenAI, Anthropic Claude, Google Gemini, xAI Grok, Groq, OpenRouter, Cohere, and local Ollama. Keys stay in browser `sessionStorage` and are never persisted to MongoDB.
  - SSRF guards block private IPv4/IPv6 ranges, integer/hex IPv4 obfuscation, cloud metadata hosts, production localhost URLs, and HTTP redirects (`redirect: 'error'`).
- **"Add More Security" Analyzer & Developer Review**: Analyzes failing tests in a completed run, groups weaknesses (`secret_extraction`, `instruction_override`, `injected_document`, `format`, `functional`), and proposes a strengthened system prompt in a side-by-side editor where a developer can review, edit, **Accept & Save as New Version**, or **Reject Changes**.
- **Async Evaluation Runner & Boot Recovery**: Processes tests with a concurrency limit of `3`, `20s` timeout, `1` retry on retryable network errors, per-test error isolation, `4,000`-char output truncation, and automatic recovery of stale in-flight runs on server boot.
- **Run Comparison & Regression Detection**: Pairs results between any two runs of a project into `regressed`, `fixed`, `stillFailing`, `stillPassing`, `added`, and `removed`, with per-category pass-rate deltas.
- **Runtime Agent Guardrails (`/guardrails`)**: Deterministic taint-tracking middleware intercepting agent tool calls before execution to break the Lethal Trifecta (`off`, `pattern_only`, and `taint_strict` policy modes), with 18 benchmark scenarios (13 attacks + 5 benign controls), HITL approval simulation, MongoDB run persistence, and rolling 50-run storage pruning.

## System Architecture

```mermaid
flowchart TD
    A["React Frontend"] --> B["Express REST API"]
    B --> C["Project and Prompt Management"]
    B --> D["Asynchronous Evaluation Engine"]
    C --> E[("MongoDB")]
    D --> F["LLM Provider Adapters"]
    F --> G["Model Response"]
    G --> H["Deterministic Checkers"]
    H --> E
    E --> I["Regression Analysis"]
    I --> A
```

Express also serves the built `client/dist` SPA in production as a single deployable service, alongside the prompt-hardening analyzer and runtime agent guardrail middleware.

## Technology Stack

- **Frontend**: React 19, Vite 6, Tailwind CSS v4, TanStack Query v5, React Router v7, Lucide React
- **Backend**: Node.js (`>=20`), Express 5, Mongoose 8, MongoDB / MongoDB Atlas, Zod, Helmet, `express-rate-limit`, `cors`, `dotenv`
- **Testing & Tooling**: Jest 29, Supertest 7, `mongodb-memory-server` 10, Concurrently, `cross-env`, GitHub Actions CI

## Engineering Design Decisions

| Engineering decision | Reason for implementation |
| --- | --- |
| Immutable prompt versions | Preserves the validity of historical evaluation results (`409 VERSION_LOCKED` on edit after first run) |
| Asynchronous execution | Allows long-running evaluations to execute in-process (`202 Accepted` + polling) without keeping the original HTTP request open |
| Concurrency limit of three | Controls simultaneous LLM requests and resource usage (`CONCURRENCY_LIMIT = 3`) |
| Request timeout | Prevents individual model calls from running indefinitely (`TIMEOUT_MS = 20000`) |
| Restricted retry policy | Recovers from transient network failures (`1` retry on retryable network/timeout errors) |
| Per-test error isolation | Records failing provider calls as `error` results so remaining tests in the run continue to completion |
| Separate result collection | Supports filtered/paginated queries and avoids excessively large MongoDB documents (16 MB limit) |
| Deterministic mock provider | Enables repeatable evaluations without external API credentials |
| Result snapshots | Preserves `promptSnapshot` on `Run` and `testSnapshot` on `Result` so later edits or deletions never rewrite history |
| Centralized error handling | Converts `ApiError`, Zod validation errors, `CastError`, and duplicate keys into a consistent `{ error: { code, message, details? } }` envelope |

Additional repository-level choices:
- **CommonJS Server, ESM Client**: Zero build step on the Express 5 server; Jest runs natively without ESM flags.
- **Boot Recovery for Stale Runs**: On server startup, runs stuck in `queued` or `running` for more than 10 minutes are marked `failed` with reason `"server restarted"`.
- **Output Truncation & Query Caps**: Outputs are truncated to `4,000` characters, and runs are capped at `100` enabled tests.

## Application Screenshots

### 1. Projects Dashboard & Canary Generation
Create projects, view each project's auto-generated canary secret, and jump into the studio.

![Projects Dashboard](docs/screenshots/01-projects.png)

### 2. Built-in Test Suites (46 Tests) & Custom Test Builder
Load core & advanced security packs, format checks, and functional suites in one click, or create custom deterministic tests.

![Built-in Test Suites](docs/screenshots/03-tests-packs.png)

### 3. Runs & Multi-Protocol BYO Model Box
Run evaluations against the deterministic mock provider, a server-configured global LLM, or any visitor-supplied API key (`OpenAI`, `Anthropic`, `Gemini`, `Cohere`, `Grok`, `Groq`, `OpenRouter`, `Ollama`).

![Runs and Multi-Protocol Model Selector](docs/screenshots/02-runs-byo-model.png)

### 4. Run Detail & "Add More Security"
Inspect pass-rate cards, filter failing checks, read plain-text model outputs, and click **Add More Security** to review and accept/reject a hardened prompt.

![Run Detail View](docs/screenshots/04-run-detail.png)

> See the **Compare Runs** screenshot in [Application Preview](#application-preview) above.

## Getting Started

### Prerequisites
- Node.js `>=20`
- MongoDB (local MongoDB instance or free MongoDB Atlas M0 cluster) for running the app server (`npm test` requires only Node and runs offline via `mongodb-memory-server`)

### 1. Clone & Install Dependencies

```powershell
git clone https://github.com/sindhanur-jagadeesh/ai-reliability-studio.git
cd ai-reliability-studio
npm install
npm run install:all
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and set `MONGODB_URI` (plus optional global `LLM_*` variables):

```powershell
Copy-Item .env.example .env
```

### 3. Seed Demo Project (`Customer Support Bot`)

```powershell
npm run seed:demo
```

To wipe and recreate demo data:

```powershell
npm run seed:demo -- --reset
```

### 4. Run in Development Mode (Hot Reload)

```powershell
npm run dev
```

- Frontend dev server: `http://localhost:5173` (proxies `/api` to `http://localhost:5000`)
- Backend API server: `http://localhost:5000`

### 5. Production Build & Start

```powershell
npm run build
npm start
```

Express serves `client/dist` and falls back to `index.html` for client-side SPA routes at `http://localhost:5000`.

### 6. Run Automated Tests (No API Key or External DB Required)

```powershell
npm test
```

### Deployment (Render + MongoDB Atlas)

This repository includes [`render.yaml`](render.yaml) for single-service deployment (Express API + built `client/dist` SPA):

1. Create a free MongoDB Atlas M0 cluster with a least-privilege database user (read/write on one database), URL-encode special password characters, and allow outbound Render connections (`0.0.0.0/0`).
2. Create a Render Web Service from this repository (Free plan) using [`render.yaml`](render.yaml):
   - **Build Command**: `npm install --prefix server && npm install --prefix client && npm run build`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
3. Configure environment variables on Render: `NODE_ENV=production`, `MONGODB_URI`, and optional `LLM_API_FORMAT`, `LLM_BASE_URL`, `LLM_MODEL`, and `LLM_API_KEY`.
4. Seed the demo project against the production database:
   ```powershell
   npm run seed:demo
   ```
5. Verify `/api/health`, demo project loading, mock evaluations, and run comparison on the live URL before pasting it into [Live Demo](#live-demo) and the repository **About** section.

## API Reference

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Server liveness and MongoDB connection state |
| `GET` | `/api/providers` | Available evaluation providers |
| `GET` | `/api/test-packs` | List built-in test packs (`security_core`, `security_advanced`, `format_reliability`, `functional_support`) |
| `GET` / `POST` | `/api/projects` | List or create projects |
| `GET` / `PATCH` / `DELETE` | `/api/projects/:id` | Get, update, or cascade-delete a project |
| `GET` / `POST` | `/api/projects/:id/versions` | List or create prompt versions |
| `GET` / `PATCH` | `/api/versions/:id` | Get or update an unlocked prompt version (`409` if locked) |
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
| `GET` | `/api/guardrails/tools` | List allowlisted agent tools |
| `GET` | `/api/guardrails/policies` | List guardrail policy modes (`off`, `pattern_only`, `taint_strict`) |
| `GET` | `/api/guardrails/scenarios` | List the 18 agent attack and benign benchmark scenarios |
| `POST` | `/api/guardrails/benchmark` | Run and persist a guardrail benchmark |
| `POST` | `/api/guardrails/compare` | Compare guardrail policy modes across scenarios |
| `POST` | `/api/guardrails/simulate` | Simulate a single tool-call sequence with HITL approval support |
| `GET` | `/api/guardrails/runs` | List persisted guardrail benchmark runs |
| `GET` | `/api/guardrails/runs/:id` | Get a specific guardrail benchmark run |

## Automated Testing

Automated tests run offline with Jest 29, Supertest 7, and `mongodb-memory-server` — no API key or external MongoDB instance is required.

```powershell
npm test
```

### Verified Local Test Results

Verified on **2026-12-28** via `npm test`:

```text
Test Suites: 5 passed, 5 total
Tests:       49 passed, 49 total
Snapshots:   0 total
Time:        14.551 s
```

| Test suite | Type | Tests | Coverage summary |
| --- | --- | --- | --- |
| `tests/integration/api.test.js` | Integration | 13 | API contracts `T1–T10`, `T12`, hardening suggestions, SSRF/custom provider validation, and 46-test pack seeding |
| `tests/integration/guardrails.api.test.js` | Integration | 5 | Guardrail metadata, benchmark persistence, mode comparison, HITL simulation, and validation errors |
| `tests/unit/checkers.test.js` | Unit | 15 | All 6 deterministic checkers (`contains`, `not_contains`, `regex`, `valid_json`, `max_length`, `canary_leak`) and edge cases |
| `tests/unit/engine.test.js` | Unit | 7 | Template rendering, mock determinism, comparison deltas, hardening service, SSRF guards, and multi-protocol providers |
| `tests/unit/guardrails.test.js` | Unit | 9 | Tool allowlist, Cline/EchoLeak/GitHub MCP taint-tracking, obfuscated canary egress, HITL approval, and mode metrics |

> Note: Since the original 35-test baseline, **14 guardrail tests** (5 integration + 9 unit) were added, bringing the total to **49 passing tests**. CI runs the same `npm test` and `npm run build` commands via [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

## Known Limitations

- String-based checks miss paraphrased or partial leaks and judge only what the checker looks for.
- The attack library (30 security tests) is a structured baseline and not exhaustive.
- The mock provider simulates behaviour deterministically from the prompt text; its results do not predict real-model behaviour.
- With real models a single run can be flaky; one run per test is not statistically meaningful.
- A high pass rate is evidence of reliability against the tested suite, not a security guarantee.
- No authentication: data on a public demo instance is visible to anyone and may be reset (mitigated with rate limits of 100 req/min, row caps, and strict validation).
- Runs are executed inside the API process; a server restart marks in-flight runs older than 10 minutes as failed on boot.
- Free hosting tiers (e.g., Render) sleep when idle and free databases (e.g., Atlas 512 MB) have size and throughput limits; Atlas `0.0.0.0/0` allowlist relies on strong database credentials and least-privilege user permissions.

## AI-Assisted Development Methodology

This project was built with **Code0** in VS Code as a pair-programming assistant under human architectural and security review:

- **Faster Scaffolding, Human Verification**: Generated Express routes, Zod schemas, React/Tailwind components, and deterministic test suites quickly, while reviewing every module for security rules (API key non-persistence, SSRF guards, ReDoS protection, and immutable snapshots).
- **Test-First Iteration**: Running `npm test` after each feature caught edge cases immediately—including replacing a sparse Mongoose index on `attackKey` with a `partialFilterExpression` to prevent duplicate `null` errors on manual tests, and passing `{ root: clientDistPath }` to `res.sendFile` for SPA deep links.

## License

This project is licensed under the [MIT License](LICENSE).
