# Architecture and design decisions

## Overview

```
Browser (Angular SPA)
   │  same origin: static files + /api
   ▼
nginx  ──────────────►  ASP.NET Core 8 API  ──►  MySQL 8
                              │
                              └──► Ollama (local LLM, résumé analysis)
```

In Docker the SPA and the API share one origin: nginx serves the compiled Angular files and proxies `/api/*` to the API container, which is not published to the host. This removes CORS from the production path and keeps the API off the public network.

## Request lifecycle (API)

1. **Forwarded headers** (only when `Security:TrustForwardedHeaders` is on) so rate limiting sees the real client IP behind nginx.
2. **Exception handler**: unhandled errors are logged and answered with a generic `{ "message": ... }`.
3. **CORS**, **rate limiter**, **authentication** (JWT bearer: signature, issuer, audience, lifetime), **authorisation** (`[Authorize(Roles = ...)]`).
4. **`CheckUserActiveFilter`** (global action filter) re-reads `IsActive` from the database. A deleted or frozen account gets `401` immediately.
5. Controller → repository / DbContext → DTO response.

## Data model

| Table | Columns |
|---|---|
| **Users** | Id, Name (100), Email (255, unique), PasswordHash (BCrypt), Role (`User`/`Manager`/`Owner`), IsActive |
| **Employees** | Id, Name (150), Email (255, unique), Department (100), Position (100), Salary `decimal(18,2)` |
| **Candidates** | Id, FullName, Email, AppliedPosition, MatchScore (indexed), AiFeedback, AppliedDate (UTC) |

Migrations (EF Core, code-first): `InitMySqlDb` → `AddEmployeeRole` → `AddRoleToUser` → `AddCandidatesTable` → `AddIsActiveToUsers` → `HardenSchema` (bounded column lengths, unique e-mail indexes, `decimal(18,2)` salaries, `Password` renamed to `PasswordHash`, unused `Employees.Role` dropped). The project started on SQL Server LocalDB and moved to MySQL at the first migration.

## Design decisions

**JWT instead of server sessions.** The SPA and API are separate deployables, so a stateless bearer token is the simplest fit. The usual weakness (tokens cannot be revoked) is closed by the active-account filter: one indexed primary-key lookup per request buys immediate revocation without a token blacklist. Tokens last 8 hours by default and the UI reads the role from the signed token rather than from editable local storage.

**BCrypt.** Adaptive, salted, and the accepted default for password storage. Login verifies against a dummy hash when the e-mail is unknown, so response time does not reveal which e-mails exist.

**Server-side RBAC, client-side convenience.** Every rule (salary visibility, Owner protection, "managers cannot manage managers") lives in the API. The Angular guards and hidden buttons only improve usability. Salaries are omitted from the JSON for plain users instead of being hidden by CSS.

**DTOs for every write.** Clients can only set the fields the DTO declares, so over-posting (e.g. sending `role`) is impossible. Validation attributes produce a uniform `{ "message", "errors" }` response.

**Repository for employees, DbContext elsewhere.** Employees are the core aggregate and benefit from an interface (testability, swapping the store). Users and candidates are simple CRUD, so a repository there would only add ceremony.

**AI behind `IAiService`.**
- *Local model by default:* résumés are personal data; keeping inference on your own machine removes a third-party processor and any per-request cost.
- *JSON output mode + defensive parser:* small models still produce sloppy JSON. `AiResultParser` strips markdown, matches keys case-insensitively, accepts scores as strings, clamps to 0-100, validates the e-mail and truncates every field. The entity is built from validated values, so model output can never set an ID or other fields.
- *Untrusted input:* the prompt fences the résumé and tells the model to ignore instructions inside it. This reduces, but does not eliminate, prompt injection, which is why results are advisory.
- *Swappable provider:* Gemini is implemented as an alternative; selection is configuration, not code.

**Configuration, not constants.** Connection string, JWT key, CORS origins, rate limits, AI endpoint and model are all configuration. The API refuses to start if the JWT key or connection string is missing.

**Migrations on start (optional).** `Database:AutoMigrate` applies migrations with retries, which makes `docker compose up` work from an empty machine. For multi-instance production deployments run migrations as a separate step instead.

**Client-side aggregation on the dashboard.** The dataset is small, so totals and chart series are computed in the browser from the employee list, avoiding extra endpoints. A larger dataset would move this to SQL.

**Bilingual UI.** ngx-translate loads JSON dictionaries at runtime and the root `dir` attribute flips between RTL and LTR. API errors are shown translated for Arabic users and verbatim for English users.

## Known trade-offs

- The JWT is stored in `localStorage` (simple, but readable by injected scripts). Moving to httpOnly cookies with refresh tokens is on the roadmap.
- There is no audit log yet.
- Dashboard "sign-ins" is a per-browser counter, not analytics.
- The default 2B-parameter model is fast but modest; scores are indicative.
