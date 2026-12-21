# Security

## What is implemented

| Area | Measure |
|---|---|
| Secrets | None in the repository. `.env`, user-secrets or your platform's secret store supply them; `.gitignore` excludes them; the API refuses to start without a 32+ character JWT key |
| Passwords | BCrypt; minimum 8 characters; login timing is equalised for unknown e-mails |
| Sessions | Signed JWT (issuer, audience, lifetime, signature validated), 1 minute clock skew, 8 hour default lifetime |
| Revocation | Frozen or deleted accounts are rejected on the next request by a database check |
| Authorisation | `[Authorize(Roles)]` on every endpoint; Owner protection and manager rules enforced server-side |
| Data exposure | Salaries removed from responses for plain users; candidate data limited to Manager/Owner |
| Input | DTOs with validation, unique indexes on e-mails, bounded column lengths, no mass assignment |
| Uploads | PDF signature check (not the client's Content-Type), 5 MB limit at API and proxy, page and character limits |
| AI output | Parsed defensively, clamped, truncated; never maps directly onto an entity |
| Abuse | Rate limiting on authentication and AI endpoints (per IP / per user) |
| Transport & browser | CORS limited to configured origins, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`; token sent only to the API origin |
| Errors | Unhandled exceptions return a generic message with a trace id; details stay in the server log |
| Containers | Application containers run as non-root; only nginx is published; database not exposed |
| CSV export | Cells are escaped and formula-prefixed values neutralised |

## Before you deploy publicly

1. **Terminate HTTPS** in front of the app (reverse proxy, load balancer or platform). The bundled nginx serves plain HTTP.
2. Set strong, unique values for every secret in `.env` and keep the file out of version control.
3. Change the seeded Owner password after the first sign-in, or set `ALLOW_REGISTRATION=false` if you do not want public sign-ups.
4. Back up the `db-data` volume.
5. If you scale the API to several instances, run migrations separately (`Database:AutoMigrate=false`).

## Known limitations

- The JWT is kept in `localStorage`; an XSS bug anywhere in the app could read it. Planned: httpOnly cookies with refresh tokens.
- No audit log, no multi-factor authentication, no password reset flow.
- Prompt injection through résumé text can influence the AI's score. Treat results as advisory.
- Rate limits are per instance (in memory).

## Reporting a vulnerability

Please open a private security advisory on the GitHub repository instead of a public issue.
