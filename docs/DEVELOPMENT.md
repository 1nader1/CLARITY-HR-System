# Development guide

## Prerequisites

.NET 8 SDK, Node.js 22 (npm 11), MySQL 8 or MariaDB 10.6+, and optionally [Ollama](https://ollama.com) for the résumé analyser.

## 1. Database

```sql
CREATE DATABASE clarity CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'clarity'@'localhost' IDENTIFIED BY 'choose-a-password';
GRANT ALL ON clarity.* TO 'clarity'@'localhost';
```

## 2. API (`Backend/`)

Secrets go in user-secrets, which are stored outside the repository:

```bash
cd Backend
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=localhost;Port=3306;Database=clarity;User=clarity;Password=choose-a-password"
dotnet user-secrets set "Jwt:Key" "$(openssl rand -base64 48)"
dotnet user-secrets set "Seed:OwnerEmail" "admin@clarity.example"
dotnet user-secrets set "Seed:OwnerPassword" "choose-a-strong-password"
dotnet run
```

The `Development` profile enables `Database:AutoMigrate`, so tables are created on first start and the Owner is seeded. The API listens on http://localhost:5148 with Swagger at `/swagger`. Using MariaDB? Also set `Database:ServerVersion` to e.g. `10.11.0-mariadb`.

Migrations (needs `dotnet tool install --global dotnet-ef`):

```bash
dotnet ef migrations add <Name>
dotnet ef database update
```

## 3. Web app (`Frontend/`)

```bash
cd Frontend
npm ci
npm start        # http://localhost:4200 - talks to http://localhost:5148/api (src/environments/environment.development.ts)
npm test
npm run build
```

## 4. Smoke test

With the API running:

```bash
python3 scripts/smoke_test.py --base http://localhost:5148 --owner-email admin@clarity.example --owner-password '<password>'
```

## Conventions

- Roles are constants in `Backend/Common/Roles.cs`; never repeat role strings.
- Every API write goes through a DTO with validation attributes.
- UI strings live in `Frontend/public/i18n/{ar,en}.json`; add every key to both files.
- Never commit `.env`, secrets or build output (`bin/`, `obj/`, `dist/`, `node_modules/`).
