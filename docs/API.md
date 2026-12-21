# API reference

Base URL: `/api` (through nginx) or `http://localhost:5148/api` (development). Interactive docs are available at `/swagger` when running in the `Development` environment.

All requests and responses are JSON, except the résumé upload (`multipart/form-data`). Authenticated endpoints need `Authorization: Bearer <token>`.

**Errors** always have the shape `{ "message": "…" }` (validation errors add an `errors` map). Status codes: `400` validation / rule violation, `401` not signed in or account frozen, `403` role not allowed, `404` not found, `409` duplicate, `429` rate limited, `502/503` AI problem, `500` unexpected.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/health` (outside `/api`) | Anonymous | Liveness + database check |
| POST | `/api/Auth/register` | Anonymous (rate limited) | Create a **User** account `{ name, email, password (≥ 8) }` |
| POST | `/api/Auth/login` | Anonymous (rate limited) | `{ email, password }` → `{ token, expiresAt, userId, userName, role }` |
| GET | `/api/Employees` | Any signed-in role | List employees (`salary` only for Manager/Owner) |
| GET | `/api/Employees/{id}` | Any signed-in role | One employee |
| POST | `/api/Employees` | Manager, Owner | Create `{ name, email, department, position, salary }` → `201` |
| PUT | `/api/Employees/{id}` | Manager, Owner | Update → `204` |
| DELETE | `/api/Employees/{id}` | Manager, Owner | Delete → `204` |
| GET | `/api/Users/all` | Manager, Owner | List users |
| PUT | `/api/Users/toggle-status/{id}` | Manager, Owner | Freeze / activate |
| PUT | `/api/Users/change-role/{id}` | Manager, Owner | `{ newRole: "User" \| "Manager" }` |
| DELETE | `/api/Users/{id}` | Manager, Owner | Delete user |
| POST | `/api/Users/bulk-action` | Manager, Owner | `{ userIds: [..], action: "delete" \| "freeze" \| "activate" }` (all-or-nothing) |
| POST | `/api/Resume/upload` | Manager, Owner (rate limited) | PDF ≤ 5 MB, form field `file` → analysed candidate |
| GET | `/api/Resume/all` | Manager, Owner | Candidates ordered by match score |
| DELETE | `/api/Resume/{id}` | Manager, Owner | Delete candidate |

Administration rules: the Owner cannot be modified, nobody can modify their own account, and only the Owner can manage Managers.

## Example

```bash
TOKEN=$(curl -s -X POST http://localhost:8080/api/Auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@clarity.example","password":"…"}' | jq -r .token)

curl -s http://localhost:8080/api/Employees -H "Authorization: Bearer $TOKEN"
```
