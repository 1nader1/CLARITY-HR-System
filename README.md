<div align="center">

<img src="docs/images/clarity_logo_glass.gif" alt="CLARITY HR System" width="360" />

### Full-stack HR management platform with role-based access and privacy-first AI résumé screening

[![CI](https://github.com/1nader1/CLARITY-HR-System/actions/workflows/ci.yml/badge.svg)](https://github.com/1nader1/CLARITY-HR-System/actions/workflows/ci.yml)
![Angular](https://img.shields.io/badge/Angular-21-DD0031?logo=angular&logoColor=white)
![.NET](https://img.shields.io/badge/.NET-8-512BD4?logo=dotnet&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-green)

<img src="docs/images/preview.png" alt="CLARITY HR System preview" width="860" />

</div>

---

## Table of contents

- [Overview](#overview)
- [Features](#features)
- [Quick start (Docker)](#quick-start-docker)
- [Roles and permissions](#roles-and-permissions)
- [AI résumé analyser](#ai-résumé-analyser)
- [Architecture](#architecture)
- [Tech stack and why](#tech-stack-and-why)
- [Configuration](#configuration)
- [Running without Docker](#running-without-docker)
- [Testing](#testing)
- [Security](#security)
- [Project structure](#project-structure)
- [Roadmap](#roadmap)
- [License](#license)

## Overview

CLARITY is an internal HR system for small organisations. Staff sign in with role-based access, manage the employee directory, follow payroll analytics on a dashboard, export reports, and screen applicants by uploading a PDF résumé that a **locally hosted AI model** scores and summarises in Arabic. The whole interface is bilingual (Arabic RTL by default, English LTR).

It was built to demonstrate a complete, production-minded stack: an Angular SPA, a REST API with JWT authentication, a relational database with versioned migrations, a pluggable AI integration, and one-command deployment with Docker.

## Features

| Area | What it does |
|---|---|
| **Authentication** | Registration and sign-in with BCrypt-hashed passwords and signed JWTs. Login is rate-limited and answers identically for unknown e-mails and wrong passwords. |
| **Role-based access** | Three roles (Owner, Manager, User) enforced on the server for every endpoint, mirrored in the UI and route guards. |
| **Instant account control** | Freezing or deleting an account takes effect on the very next request, even for tokens that were already issued. |
| **Employee directory** | Create, edit, delete and page through employees. Duplicate e-mails are rejected on the client and (authoritatively) on the server and by a unique database index. Job titles depend on the chosen department. |
| **Salary confidentiality** | Salaries are removed from API responses for plain users, not just hidden in the UI. |
| **Dashboard** | KPIs, headcount-per-department donut chart, payroll-per-department bar chart, and a payroll alert threshold. |
| **Reports** | CSV export filtered by salary range or department, Excel-friendly for Arabic text, protected against CSV/formula injection. |
| **AI résumé analyser** | Drop a PDF, get the candidate's name, e-mail, target role, a 0-100 match score and written feedback in Arabic. |
| **Candidates board** | Ranked list of analysed candidates with a detail view. |
| **User administration** | Change roles, freeze/unfreeze, delete, and run bulk actions with protection rules (see below). |
| **Notifications** | Toasts plus a bell dropdown with unread badge, all in-browser (no data leaves your machine). |
| **Internationalisation** | Arabic and English at runtime, with automatic RTL/LTR switching. |

## Quick start (Docker)

**Requirements:** [Docker](https://docs.docker.com/get-docker/) with Compose v2. Nothing else.

```bash
git clone https://github.com/1nader1/CLARITY-HR-System.git
cd CLARITY-HR-System

./start.sh          # macOS / Linux
.\start.ps1         # Windows (PowerShell)
```

The script creates a `.env` file with **strong random secrets**, prints the administrator e-mail and password once, then builds and starts the database, API and web app. Open **http://localhost:8080** and sign in.

```bash
docker compose logs -f backend      # follow the API logs
docker compose down                 # stop (your data is kept)
docker compose down -v              # stop and delete the database
```

> Prefer to configure things yourself? Copy `.env.example` to `.env`, fill it in, and run `docker compose up -d --build`.

For the AI analyser see [AI résumé analyser](#ai-résumé-analyser). Everything else works without it.

## Roles and permissions

| Capability | User | Manager | Owner |
|---|:---:|:---:|:---:|
| View employees (without salaries) | ✅ | ✅ | ✅ |
| See salaries, add / edit / delete employees | - | ✅ | ✅ |
| Dashboard payroll figures and reports | - | ✅ | ✅ |
| AI analyser and candidates board | - | ✅ | ✅ |
| User management screen | - | ✅ | ✅ |
| Manage **Managers** (freeze, delete, change role) | - | - | ✅ |

Rules enforced by the API (not just the interface):

- The **Owner** can never be frozen, deleted, demoted or created through the API. The first Owner is created at start-up from `OWNER_EMAIL` / `OWNER_PASSWORD`.
- Nobody can modify their own account through the administration endpoints.
- A Manager can manage plain Users only; managing Managers requires the Owner.
- Bulk actions are all-or-nothing: if any selected account is protected, nothing is changed.
- Self-registration always creates a plain **User** (it can be switched off with `ALLOW_REGISTRATION=false`).

## AI résumé analyser

Résumés are personal data, so the default provider is **[Ollama](https://ollama.com) running locally**: the text of a CV never leaves your infrastructure and there is no per-request cost.

```bash
ollama pull gemma:2b        # small model, runs on a laptop CPU
```

With Docker, the API reaches Ollama on the host through `OLLAMA_URL` (default `http://host.docker.internal:11434`). To run Ollama as a container instead:

```bash
docker compose --profile ai up -d --build
docker compose exec ollama ollama pull gemma:2b
# and set OLLAMA_URL=http://ollama:11434 in .env, then: docker compose up -d
```

How it works: the PDF is validated (real `%PDF-` signature, 5 MB limit), text is extracted with PdfPig, a prompt that treats the résumé as untrusted data is sent to the model with JSON output enforced, and the reply is parsed defensively (markdown fences, odd casing, scores as strings, out-of-range numbers) into a bounded record before it is stored. The provider sits behind an `IAiService` interface; Google Gemini is available as an optional alternative (`Ai__Provider=Gemini`).

> AI scores are a *screening aid*, not a decision. A small local model is less accurate than a large hosted one, and résumé text can attempt prompt injection. Always review results.

## Architecture

```mermaid
flowchart LR
    Browser["Browser<br/>Angular SPA"] -->|"/ (static) and /api"| Nginx["nginx<br/>(frontend container)"]
    Nginx -->|"/api/*"| API["ASP.NET Core 8 API"]
    API --> DB[("MySQL 8")]
    API -->|"résumé text"| AI["Ollama (local LLM)"]
```

Every request passes through: **JWT validation → role check (`[Authorize(Roles)]`) → active-account filter → controller**. Details, data model and design rationale are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md); endpoints are listed in [docs/API.md](docs/API.md).

## Tech stack and why

| Layer | Choice | Why |
|---|---|---|
| Frontend | **Angular 21**, standalone components, RxJS | Opinionated structure, built-in DI, routing and typed HTTP; guards and interceptors keep auth logic in one place |
| UI | ApexCharts, ngx-toastr, ngx-translate | Ready-made charts and toasts; runtime language switching without separate builds |
| API | **ASP.NET Core 8** (controllers) | Fast, mature, first-class JWT, validation, rate limiting and DI |
| Data | **EF Core 8** + Pomelo, **MySQL 8** | Code-first migrations keep the schema versioned and reproducible; MySQL is free and widely hosted |
| Auth | JWT (HS256) + **BCrypt** | Stateless auth for an SPA; adaptive, salted password hashing |
| PDF | PdfPig | Pure .NET text extraction, no native dependencies |
| AI | **Ollama** (`gemma:2b`) behind `IAiService` | Privacy-first, free to run, swappable provider |
| Delivery | **Docker Compose**, nginx | Same origin for SPA and API (no CORS surprises), one command to run anywhere |

## Configuration

Docker users only edit `.env`. The API reads standard ASP.NET configuration, so every setting can also be provided as an environment variable (`Section__Key`), through `dotnet user-secrets`, or in an untracked `appsettings.*.local.json`.

| `.env` variable | API setting | Description |
|---|---|---|
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_ROOT_PASSWORD` | `ConnectionStrings:DefaultConnection` | Database credentials (letters and digits only) |
| `JWT_KEY` | `Jwt:Key` | Signing key, **at least 32 random characters**. The API refuses to start without it |
| `OWNER_NAME`, `OWNER_EMAIL`, `OWNER_PASSWORD` | `Seed:Owner*` | First administrator, created once if no Owner exists |
| `ALLOW_REGISTRATION` | `Security:AllowRegistration` | Allow public self-registration (default `true`) |
| `PUBLIC_URL` | `Cors:AllowedOrigins` | Browser origin allowed to call the API |
| `OLLAMA_URL`, `OLLAMA_MODEL` | `Ai:Ollama:*` | Where the local model runs and which one to use |
| `WEB_PORT` | - | Port the web app is published on (default `8080`) |

Other API settings (defaults in `Backend/appsettings.json`): `Jwt:ExpiryMinutes`, `Security:AuthRequestsPerMinute`, `Security:AiRequestsPerMinute`, `Ai:Provider`, `Ai:TimeoutSeconds`, `Ai:MaxResumeCharacters`, `Database:AutoMigrate`.

## Running without Docker

Requirements: .NET 8 SDK, Node.js 22, MySQL 8 (or MariaDB). Full steps, including migrations, are in **[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)**.

```bash
# API  (Backend/)
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=localhost;Database=clarity;User=...;Password=..."
dotnet user-secrets set "Jwt:Key" "$(openssl rand -base64 48)"
dotnet user-secrets set "Seed:OwnerEmail" "admin@clarity.example"
dotnet user-secrets set "Seed:OwnerPassword" "choose-a-strong-password"
dotnet run                       # http://localhost:5148  (Swagger at /swagger)

# Web app  (Frontend/)
npm ci && npm start              # http://localhost:4200
```

## Testing

```bash
# Frontend unit tests (JWT handling, route guards, HTTP interceptor, CSV export, error mapping)
cd Frontend && npm test

# End-to-end API smoke test against a running instance (auth, RBAC, salary privacy,
# freezing, validation, résumé upload rules, cleanup) - uses only the Python standard library
python3 scripts/smoke_test.py --base http://localhost:8080 --owner-email admin@clarity.example --owner-password '<your password>'
```

GitHub Actions builds the API, runs the frontend tests and production build, and builds both Docker images on every push.

## Security

Highlights (full details and a deployment checklist in [docs/SECURITY.md](docs/SECURITY.md)):

- No secrets in the repository: configuration is supplied at runtime and the API fails fast if it is missing
- BCrypt password hashing, uniform login timing, rate-limited authentication and AI endpoints
- Server-side authorisation on every endpoint; salaries removed from responses for non-managers
- DTO-based input validation (no mass assignment), unique database constraints, generic error responses (no stack traces or internal messages)
- Strict CORS, security headers, JWT sent only to the API origin, uploads verified by file signature and size
- Non-root application containers; the API is not published to the host, only nginx is

## Project structure

```
Backend/                 ASP.NET Core 8 Web API
  Controllers/           Auth, Employees, Users, Resume
  Services/              JWT, PDF extraction, AI providers, AI result parser
  Repositories/          Employee repository
  Filters/               Active-account filter
  Data/                  DbContext and start-up initialiser (migrate + seed Owner)
  Migrations/            EF Core migrations
Frontend/                Angular 21 SPA (+ nginx.conf, Dockerfile)
  src/app/               Feature components and services
  public/i18n/           Arabic and English translations
docs/                    Architecture, API, security, development guides
scripts/smoke_test.py    End-to-end API smoke test
docker-compose.yml       db + backend + frontend (+ optional ollama)
start.sh / start.ps1     One-command start
```

## Roadmap

- Leave and attendance tracking, payroll history
- Audit log of administrative actions
- Refresh tokens with httpOnly cookies
- Backend unit and integration test project
- Stronger default AI model and OCR for scanned résumés

## License

Released under the [MIT License](LICENSE).
