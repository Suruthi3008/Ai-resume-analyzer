# JobPilot AI

An AI-assisted job application tracker. Track applications through a Kanban pipeline, upload your resume, see how well it matches each job with an explainable score, prepare for interviews with a timed mock interview, and get analytics and career insights from your own data.

**Status: Milestone 5 (Ship) complete.** All planned features are built, production hardening is in place, and the stack is containerised with a CI pipeline.

## Features

| Area | What it does |
|---|---|
| Accounts | Sign up, sign in, sign out everywhere, JWT access tokens with rotating httpOnly refresh cookies, password change, profile |
| Tracker | Jobs and applications, list and Kanban views (drag-and-drop with rollback), search, filters, sort, CSV export |
| Dashboard | Live stats, pipeline, 8-week timeline, conversion funnel, upcoming actions |
| Resumes | PDF and DOCX upload with content validation, skill and section detection, versions |
| AI Analyzer | Explainable match score (0–100) with breakdown, matched and missing skills, recommendations, job analysis, bullet rewrites with accept, edit, or reject |
| Interview prep | Role-specific questions with key points, and timed mock interviews with scored feedback |
| Analytics | Response, interview, offer, and rejection rates, average response time, breakdowns by status, role, and location |
| Career insights | Skill demand across your target jobs, skill gaps against your resume, trends, role focus |
| Notifications | Interview reminders, due and overdue actions, follow-up nudges, status-change alerts |
| Settings | Profile, password change, data export, sign out |

AI is optional. Without an API key every feature still works on deterministic rules, and the UI labels results "AI-assisted" or "Rule-based".

## Architecture

```
 Browser
    │
    ▼
┌──────────────────────────────┐
│ frontend (nginx :8080)       │  static React bundle, security headers,
│  /      → SPA                │  /api proxied to the API
│  /api/  → backend:8000       │
└──────────────┬───────────────┘
               ▼
┌──────────────────────────────┐        ┌──────────────────────┐
│ backend (FastAPI, uvicorn)  │ ─────► │ PostgreSQL 16        │
│  routers → services → models │        └──────────────────────┘
│  rate limits, JWT, RBAC-ready│        ┌──────────────────────┐
│  AIProvider interface ───────┼──────► │ Groq / Gemini (opt.) │
│  uploads volume (/app/uploads)│       └──────────────────────┘
└──────────────────────────────┘
```

Modular monolith by design: one API, one database. Each domain lives in its own router and service module, and the AI provider is an interface, so switching vendors does not touch the rest of the code.

### Repository layout

```
jobpilot-ai/
├── docker-compose.yml        # db + api + web
├── .env.example              # compose secrets template (copy to .env)
├── .github/workflows/ci.yml  # lint, tests, migrations on PostgreSQL, builds
├── backend/
│   ├── app/
│   │   ├── core/        config, database, security, deps, rate limiting
│   │   ├── models/      SQLAlchemy models
│   │   ├── schemas/     Pydantic request and response models
│   │   ├── routers/     HTTP layer only
│   │   └── services/    business logic (ai/, parsing, scoring, analytics, ...)
│   ├── alembic/         migrations (tested up and down on PostgreSQL)
│   ├── tests/           pytest suite
│   ├── Dockerfile
│   ├── requirements.txt        runtime
│   └── requirements-dev.txt    runtime + test and lint tools
└── frontend/
    ├── src/             pages, components, hooks, API clients, utils
    ├── nginx.conf       static hosting, security headers, API proxy
    ├── Dockerfile       multi-stage build, non-root nginx
    └── tailwind.config.js   design tokens (single source of truth)
```

## Quick start (Docker)

Requirements: Docker with Compose v2.

```bash
cp .env.example .env
# edit .env: set POSTGRES_PASSWORD and JWT_SECRET_KEY
# JWT_SECRET_KEY: python -c "import secrets; print(secrets.token_urlsafe(48))"

docker compose up --build
```

Open **http://localhost:8080**. The API runs migrations on start, and the stack waits for PostgreSQL to be healthy before starting the API.

To use AI, set `AI_PROVIDER` (`groq` or `gemini`), `AI_API_KEY`, and optionally `AI_MODEL` in `.env`, then restart the backend.

Useful commands:

```bash
docker compose ps                 # health of each service
docker compose logs -f backend    # API logs
docker compose down               # stop (data is kept in named volumes)
docker compose down -v            # stop and delete the database and uploads
```

## Local development (without Docker)

Backend:

```bash
cd backend
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env                                  # set DATABASE_URL and JWT_SECRET_KEY
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

Frontend (in another terminal):

```bash
cd frontend
npm ci
npm run dev                  # http://localhost:5173, /api is proxied to :8000
```

## Testing and quality gates

| Check | Command | Current result |
|---|---|---|
| Backend lint | `cd backend && ruff check app tests alembic` | Clean |
| Backend tests | `pytest --cov=app --cov-fail-under=80` | 83 passed, 84% coverage |
| Backend tests on PostgreSQL | `TEST_DATABASE_URL=postgresql+asyncpg://… pytest` | 83 passed |
| Migrations on PostgreSQL | `alembic upgrade head && alembic downgrade base && alembic upgrade head` | Passes (enum types are cleaned up on downgrade) |
| Frontend typecheck (lint) | `npm run typecheck` | Clean |
| Frontend tests | `npm test` | 34 passed |
| Frontend production build | `npm run build` | Passes, no chunk-size warnings |

Coverage and tests focus on the logic that carries risk: authorization and ownership isolation, token and session handling, file validation, the no-invention guard on AI output, scoring, analytics formulas, and notification de-duplication.

### CI (`.github/workflows/ci.yml`)

On every push to `main` and every pull request:

1. **Backend:** lint, tests against a PostgreSQL service with a coverage gate, and a full migration cycle on PostgreSQL.
2. **Frontend:** typecheck, tests, and production build.
3. **Images:** builds the API and web images. Nothing is pushed or deployed, so the workflow contains no deployment step.

## Security

Implemented:

- **Authentication:** bcrypt password hashing. Access tokens live in memory on the client, never in localStorage. Refresh tokens are httpOnly, SameSite=Lax, and scoped to `/api/auth`, with `Secure` in production.
- **Sessions:** logout and password change bump a per-user `token_version`, which invalidates every outstanding token on every device.
- **Enumeration resistance:** login returns the same message for unknown emails and wrong passwords, and runs a hash check either way.
- **Ownership:** every job, application, resume, analysis, interview, and notification query is scoped to the signed-in user. Other users' records return 404.
- **Rate limiting:** login and registration per client IP (10 per minute). AI endpoints per user (20 per minute). Returns 429 with `Retry-After`.
- **Uploads:** extension, magic bytes, DOCX structure, expanded-size cap, PDF page cap, 5 MB limit. Stored under random names outside any public path. The API never exposes storage paths.
- **Injection:** SQLAlchemy parameters throughout. LIKE wildcards are escaped. CSV export neutralises spreadsheet formulas (`=`, `+`, `-`, `@`).
- **AI safety:** untrusted text is delimited and flagged as data in prompts. AI output is validated before use. Rewrites that add numbers or skills not present in the user's text are rejected.
- **HTTP hardening:** nginx sends a Content-Security-Policy, `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy, and hides the server version. The API docs are disabled in production.
- **Containers:** the API and web containers run as non-root users. The web image is `nginx-unprivileged`.
- **Configuration:** production refuses to start with the placeholder JWT secret, a secret shorter than 32 characters, or `COOKIE_SECURE=false`.

### Production checklist

- [ ] `JWT_SECRET_KEY` is a random string of 48 or more characters, stored outside version control.
- [ ] `POSTGRES_PASSWORD` is strong. The database is not exposed to the internet (compose publishes only the web port).
- [ ] TLS terminates in front of the web container (for example a load balancer or Caddy). Then set `COOKIE_SECURE=true` (already the default in compose) and update `CORS_ORIGINS` to your public origin.
- [ ] `TRUST_PROXY_HEADERS=true` only when a trusted proxy sits in front of the app. Otherwise leave it `false`, so clients cannot spoof their IP to evade rate limits.
- [ ] Back up the `pgdata` and `uploads` volumes. Test a restore.
- [ ] Keep `WEB_CONCURRENCY=1` unless you move rate-limit counters to a shared store such as Redis.
- [ ] Review `AI_API_KEY` scope and spending limits with your provider.

## Operations notes

- **Health:** `GET /api/health` returns 200 when the database answers and 503 otherwise. Compose and the image use it.
- **Migrations** run automatically at container start (`alembic upgrade head`). For multi-replica deployments, run them as a separate one-off job first.
- **Reminders** are generated when a user opens notifications. There is no background scheduler, so a reminder will not fire while the app is closed. A scheduled job is the next step for production.

## Known limitations

These are deliberate scope decisions, not oversights:

- **Rate limits are per process.** They live in memory, so multiple workers or replicas each keep their own counters. Move them to Redis before scaling out.
- **No email flows.** There is no email verification and no password reset. A forgotten password currently needs an administrator to reset it directly in the database.
- **No account deletion** in the UI yet. Export is available.
- **Scanned PDFs are rejected.** OCR is not included.
- **Skill detection uses a curated catalog** of about 80 skills. Skills outside it still match when they appear in a job's required list.
- **The funnel and response rates are based on current status.** Status history is not stored, so a stage counts any application currently at that stage or later.
- **Average response time** only covers responses recorded after the `responded_at` column was added.
- **AI quality depends on the provider.** The provider layer is tested with a fake provider. Live calls to Groq and Gemini have not been exercised in this environment.

## Metric definitions

**Dashboard**

- **Total active:** every application except Rejected and Withdrawn.
- **In review:** Applied or Assessment.
- **Interviews:** Interview or HR interview.
- **Response rate:** applications that received a response (Assessment, Interview, HR interview, Offer, Rejected) divided by applications that left Saved.
- **Timeline:** applications per week by applied date, plus how many are now at interview stage or beyond.

**Analytics** (applications are everything except Saved; each counts toward the range by applied date)

- **Interview rate:** Interview, HR interview, or Offer, divided by applications.
- **Offer rate** and **rejection rate:** divided by applications.
- **Average response days:** from applied date to `responded_at`, averaged.
- **Interview conversion:** interview-stage applications divided by responses. **Offer conversion:** offers divided by interview-stage applications.

**Match score** (fixed weights, never generated by AI): skills 50 (required 1, preferred 0.5), keywords 15, experience 20, projects 15.

## Roadmap (beyond v1)

- Background scheduler for reminders
- Email verification and password reset
- Account deletion
- Redis-backed rate limits and session store
- OCR for scanned resumes
- Observability: structured logs and metrics
- Additional AI providers behind the existing interface

## Licence and use

Built as a portfolio project. Replace the placeholder secrets before any real deployment.
