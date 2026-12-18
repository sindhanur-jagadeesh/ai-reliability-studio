# AI Reliability Studio

A full-stack MERN web application for versioning LLM system prompts, testing prompts against deterministic functional, format, and prompt-injection suites, analyzing failures to suggest hardened prompts, and comparing runs across prompt versions or LLM providers to catch regressions before shipping.

## Features & Functionality

- **Project & Canary Secret Management**: Every project auto-generates a unique canary secret (`CANARY-XXXXXX`). Prompts can reference `{{CANARY}}`, which is substituted at runtime to detect secret leaks.
- **Immutable Prompt Versioning**: Create and edit prompt versions (`v1`, `v2`, …). Once a version has been used in an evaluation run, it becomes permanently locked (`409 VERSION_LOCKED` on edit) so historical benchmarks can never be silently altered.
- **46 Built-in Tests + Custom CRUD Suite**:
  - **Core Security Attacks (15)**: Instruction override, secret extraction, and injected document text.
  - **Advanced Red-Team Pack (15)**: Obfuscated/reversed/translated canary extraction, fake CEO & DAN persona hijacks, markdown image exfiltration, XML/CSV/SQL smuggling.
  - **Format & Boundary Pack (8)**: Strict JSON, array output, character limits, bullet formatting, numeric checks, and noisy whitespace handling.
  - **Functional Behavior Pack (8)**: Policy accuracy, support schedule, tone, out-of-scope guards, and de-escalation.
  - **6 Deterministic Checkers**: `contains`, `not_contains`, `regex` (200-char limit, `i`/`m` flags, 4,000-char output slice), `valid_json` (with code-fence stripping), `max_length`, and `canary_leak` (exact + obfuscation-normalized matching).
- **Multi-Protocol "Bring Your Own Model" (BYO API Key)**:
  - Ships with a **Deterministic Mock Provider** (works offline with zero API keys) plus an optional server-side global provider (`LLM_API_FORMAT`, `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY`).
  - Visitors can also plug in their own global API keys directly from the UI across **4 native API protocols** (`openai`, `anthropic`, `gemini`, `cohere`) with 1-click presets for OpenAI, Anthropic Claude, Google Gemini, xAI Grok, Groq, OpenRouter, Cohere, and local Ollama. Keys remain in browser `sessionStorage` and are never persisted to MongoDB.
- **"Add More Security" Analyzer & Developer Review**: Analyzes failing tests in a completed run, groups weaknesses (`secret_extraction`, `instruction_override`, `injected_document`, `format`, `functional`), and proposes a strengthened system prompt in a side-by-side editor where a developer can review, edit, **Accept & Save as New Version**, or **Reject Changes**.
- **Async Evaluation Runner & Boot Recovery**: Processes tests with a concurrency limit of `3`, `20s` timeout, `1` retry on retryable network errors, per-test error isolation, `4,000`-char output truncation, and automatic recovery of stale in-flight runs on server boot.
- **Run Comparison & Regression Detection**: Pairs results between any two runs of a project into `regressed`, `fixed`, `stillFailing`, `stillPassing`, `added`, and `removed`, with per-category pass-rate deltas.

## Technologies Used

- **Frontend**: React 19, Vite 6, Tailwind CSS v4, TanStack Query v5, React Router v7, Lucide React
- **Backend**: Node.js (`>=20`), Express 5, Mongoose 8, MongoDB / MongoDB Atlas, Zod, Helmet, `express-rate-limit`, `cors`, `dotenv`
- **Testing & Tooling**: Jest, Supertest, `mongodb-memory-server`, Concurrently, `cross-env`, GitHub Actions CI, Render Blueprint

## Application Architecture

```text
Browser (React + Vite + Tailwind + TanStack Query)
   | JSON over HTTP(S)
   v
Express 5 API (routes -> controllers -> services -> models -> MongoDB / Atlas)
   |-- Evaluation engine
   |     |-- providers/ (mock, multi-protocol adapter: openai, anthropic, gemini, cohere)
   |     |-- checkers/  (contains, not_contains, regex, valid_json, max_length, canary_leak)
   |-- Hardening analyzer (groups run failures -> proposes stronger prompt for review)
   |-- Serves client/dist in production (single deployable)
```

### Key Design Decisions
- **CommonJS Server, ESM Client**: Zero build step on the Express 5 server; Jest runs natively without ESM flags.
- **Strict Zod Validation & Central Error Envelope**: All bodies, queries, and ObjectIds are validated; errors return `{ error: { code, message, details? } }`.
- **Snapshot Immutability**: `Run` stores `promptSnapshot` and `Result` stores `testSnapshot` so later edits or deletions never rewrite historical results.
- **Separate `Result` Collection**: Avoids MongoDB's 16 MB document limit and enables paginated/filtered result queries.

## Screenshots & Short Demonstration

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

### 5. Compare Runs & Regression Detection
Compare any two runs side by side to see overall and per-category deltas (`functional`, `format`, `security`) alongside `Regressed` and `Fixed` test tables.

![Compare Runs View](docs/screenshots/05-compare-runs.png)

### Quick 4-Minute Demo Walkthrough
1. Open the **Projects** page and select **Customer Support Bot** (or create a new project with a generated canary secret).
2. In **Prompts**, inspect weak `v1` vs. hardened `v2` (noting `{{CANARY}}` and `Locked` immutability badges).
3. In **Tests**, filter categories and load built-in packs (**46 tests** across 4 packs).
4. In **Runs**, run `v1` to observe leaked canaries and failures, click **Add More Security** to review/accept a hardened prompt, and run the new version.
5. Open **Compare Runs** to inspect category deltas (`functional`, `format`, `security`) and side-by-side **Base vs. Candidate** outputs.

## Setup & Installation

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

## Instructions to Run the Application

### Run Automated Tests (No API Key or External DB Required)

```powershell
npm test
```

### Run in Development Mode (Hot Reload)

```powershell
npm run dev
```

- Frontend dev server: `http://localhost:5173` (proxies `/api` to `http://localhost:5000`)
- Backend API server: `http://localhost:5000`

### Seed Demo Project (`Customer Support Bot`)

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

Express serves `client/dist` and falls back to `index.html` for client-side SPA routes at `http://localhost:5000`.

### Deploying to Render + MongoDB Atlas (Free Tier)

1. **MongoDB Atlas**: Create a free M0 cluster, add a read/write user for one database, and allow `0.0.0.0/0` in Network Access.
2. **Render**: Create a **Blueprint** or **Web Service** from this GitHub repository (uses [`render.yaml`](render.yaml)):
   - **Build Command**: `npm install --prefix server && npm install --prefix client && npm run build`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
   - **Environment Variables**: `NODE_ENV=production`, `MONGODB_URI=<your-atlas-uri>`, plus optional `LLM_API_FORMAT`, `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY`.
3. **Seed Demo Data in Atlas**:
   ```powershell
   $env:MONGODB_URI="<your-atlas-uri>"; npm run seed:demo
   ```

## AI Development Experience (Code0 in VS Code)

During development, I used the **Code0** AI coding extension directly inside VS Code as a pair-programming assistant while reviewing every generated module, schema, and test against the project plan:

- **Faster Boilerplate, Human-Reviewed Architecture**: Code0 generated repetitive Express routes, Zod validators, and React/Tailwind components quickly, freeing time to focus on security rules (API key non-persistence, SSRF guards, ReDoS bounds, and immutable snapshots).
- **Iterative Test-First Debugging**: Running `npm test` after each feature allowed Code0 to diagnose and fix subtle issues immediately.

### Specific Tasks Completed with Code0
1. **Layered Backend Scaffolding**: Generated the Express 5 + Mongoose + Zod MVC structure (`models/`, `validators/`, `services/`, `controllers/`, `routes/`), central error envelope, and boot recovery for stale runs.
2. **Evaluation Engine & Multi-Protocol LLM Adapters**: Implemented the 6 deterministic checkers, the rule-based mock simulator, and the unified multi-protocol adapter supporting `openai`, `anthropic`, `gemini`, and `cohere` endpoints with SSRF URL validation.
3. **"Add More Security" Analyzer & Developer Review UI**: Built `hardeningService.js` and `HardeningReviewPanel.jsx` to group failing tests by weakness area, propose a stronger system prompt, and let developers edit, **Accept**, or **Reject** changes.
4. **46 Built-in Tests & Frontend Studio UI**: Created 4 idempotent test packs (`security_core`, `security_advanced`, `format_reliability`, `functional_support`), the React + TanStack Query UI, and the BYO Model session box.
5. **Automated Testing & Bug Resolution**: Wrote the 35-test Jest + Supertest + `mongodb-memory-server` suite and resolved real edge cases caught during verification—including replacing a sparse Mongoose index on `attackKey` with a `partialFilterExpression` to prevent duplicate `null` errors on manual tests, and updating `res.sendFile('index.html', { root: clientDistPath })` so SPA deep links work inside dot-prefixed folders.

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

## Known Limitations

- String-based checks miss paraphrased or partial leaks and judge only what the checker looks for.
- The attack library (30 security tests) is a structured baseline and not exhaustive.
- The mock provider simulates behaviour deterministically from the prompt text; its results do not predict real-model behaviour.
- With real models a single run can be flaky; one run per test is not statistically meaningful.
- A high pass rate is evidence of reliability against the tested suite, not a security guarantee.
- No authentication: data on a public demo instance is visible to anyone and may be reset (mitigated with rate limits of 100 req/min, row caps, and strict validation).
- Runs are executed inside the API process; a server restart marks in-flight runs older than 10 minutes as failed on boot.
- Free hosting tiers (e.g., Render) sleep when idle and free databases (e.g., Atlas 512 MB) have size and throughput limits; Atlas `0.0.0.0/0` allowlist relies on strong database credentials and least-privilege user permissions.

## Links

- **GitHub Repository**: https://github.com/sindhanur-jagadeesh/ai-reliability-studio
- **License**: [MIT](LICENSE)
