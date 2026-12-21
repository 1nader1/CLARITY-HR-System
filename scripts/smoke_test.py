#!/usr/bin/env python3
"""
End-to-end smoke test for a RUNNING CLARITY HR API (no third-party dependencies).

    python3 scripts/smoke_test.py --base http://localhost:8080 --owner-email you@example.com --owner-password '...'

The Owner account must already exist (it is created at start-up from Seed__OwnerEmail / Seed__OwnerPassword).
The script creates temporary users/employees with random names and cleans up after itself.
Because authentication is rate-limited, a full run takes a couple of minutes on default settings.
"""
import argparse
import json
import sys
import time
import urllib.error
import urllib.request
import uuid

args = None
passed = failed = 0


def call(method, path, body=None, token=None, raw=None, headers=None):
    """HTTP helper. The API rate-limits /api/Auth/* (10 requests/minute per IP by default),
    so a 429 answer is waited out and retried instead of being reported as a failure."""
    for attempt in range(20):
        status, payload = _call_once(method, path, body, token, raw, headers)
        if status != 429 or not path.startswith("/api/Auth/"):
            return status, payload
        time.sleep(5)
    return status, payload


def _call_once(method, path, body, token, raw, headers):
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    req = urllib.request.Request(args.base + path, data=data, method=method)
    if body is not None:
        req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    for k, v in (headers or {}).items():
        req.add_header(k, v)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            text = r.read().decode() or "null"
            return r.status, json.loads(text) if text.strip().startswith(("{", "[")) else text
    except urllib.error.HTTPError as e:
        text = e.read().decode() or "null"
        try:
            return e.code, json.loads(text)
        except ValueError:
            return e.code, text


def check(name, condition, detail=""):
    global passed, failed
    if condition:
        passed += 1
        print(f"  PASS  {name}")
    else:
        failed += 1
        print(f"  FAIL  {name}  {detail}")


def multipart(filename, content, content_type="application/pdf"):
    boundary = "----clarity" + uuid.uuid4().hex
    body = (
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{filename}\"\r\n"
        f"Content-Type: {content_type}\r\n\r\n"
    ).encode() + content + f"\r\n--{boundary}--\r\n".encode()
    return body, {"Content-Type": f"multipart/form-data; boundary={boundary}"}


def main():
    global args
    p = argparse.ArgumentParser()
    p.add_argument("--base", default="http://localhost:8080")
    p.add_argument("--owner-email", required=True)
    p.add_argument("--owner-password", required=True)
    args = p.parse_args()
    run = uuid.uuid4().hex[:8]

    print("Health")
    s, b = call("GET", "/health")
    check("health is 200", s == 200 and b.get("status") == "healthy", (s, b))

    print("Authentication")
    s, b = call("POST", "/api/Auth/login", {"email": args.owner_email, "password": "definitely-wrong"})
    check("wrong password -> 401", s == 401, (s, b))
    s, b = call("POST", "/api/Auth/login", {"email": f"nobody-{run}@example.com", "password": "whatever123"})
    check("unknown email -> same 401 message", s == 401 and b.get("message") == "Incorrect email or password.", (s, b))
    s, b = call("POST", "/api/Auth/login", {"email": args.owner_email, "password": args.owner_password})
    check("owner login ok", s == 200 and b.get("role") == "Owner" and b.get("token"), (s, b))
    owner = b.get("token")
    check("no token -> 401", call("GET", "/api/Employees")[0] == 401)
    check("garbage token -> 401", call("GET", "/api/Employees", token="not.a.jwt")[0] == 401)

    print("Registration")
    u_email = f"user-{run}@example.com"
    s, b = call("POST", "/api/Auth/register", {"name": "Smoke User", "email": u_email, "password": "short"})
    check("short password -> 400 with message", s == 400 and "message" in b, (s, b))
    s, b = call("POST", "/api/Auth/register", {"name": "Smoke User", "email": "not-an-email", "password": "longenough1"})
    check("invalid email -> 400", s == 400, (s, b))
    s, b = call("POST", "/api/Auth/register", {"name": "Smoke User", "email": u_email, "password": "longenough1", "role": "Owner"})
    check("register ok (role field ignored)", s == 200, (s, b))
    s, b = call("POST", "/api/Auth/register", {"name": "Smoke User", "email": u_email.upper(), "password": "longenough1"})
    check("duplicate email (other case) -> 409", s == 409, (s, b))
    s, b = call("POST", "/api/Auth/login", {"email": u_email, "password": "longenough1"})
    check("new account is a plain User", s == 200 and b.get("role") == "User", (s, b))
    user, user_id = b.get("token"), b.get("userId")

    print("Employees and salary confidentiality")
    emp_email = f"emp-{run}@example.com"
    payload = {"name": "Smoke Employee", "email": emp_email, "department": "IT", "position": "Developer", "salary": 1234.5}
    check("user cannot create employee -> 403", call("POST", "/api/Employees", payload, user)[0] == 403)
    s, b = call("POST", "/api/Employees", payload, owner)
    check("owner creates employee -> 201", s == 201 and b.get("salary") == 1234.5, (s, b))
    emp_id = b.get("id")
    check("duplicate (other case) -> 409", call("POST", "/api/Employees", {**payload, "email": emp_email.upper()}, owner)[0] == 409)
    check("negative salary -> 400", call("POST", "/api/Employees", {**payload, "email": "x@example.com", "salary": -1}, owner)[0] == 400)
    check("invalid email -> 400", call("POST", "/api/Employees", {**payload, "email": "nope"}, owner)[0] == 400)
    s, b = call("GET", "/api/Employees", token=user)
    mine = [e for e in b if e["id"] == emp_id] if s == 200 else []
    check("user sees the employee but NOT the salary", s == 200 and mine and "salary" not in mine[0], (s, mine))
    s, b = call("GET", f"/api/Employees/{emp_id}", token=owner)
    check("owner sees the salary", s == 200 and b.get("salary") == 1234.5, (s, b))
    check("update -> 204", call("PUT", f"/api/Employees/{emp_id}", {**payload, "position": "Lead"}, owner)[0] == 204)
    check("update missing -> 404", call("PUT", "/api/Employees/99999999", payload, owner)[0] == 404)
    check("user cannot delete -> 403", call("DELETE", f"/api/Employees/{emp_id}", token=user)[0] == 403)

    print("User administration rules")
    check("user cannot list users -> 403", call("GET", "/api/Users/all", token=user)[0] == 403)
    s, b = call("GET", "/api/Users/all", token=owner)
    check("owner lists users", s == 200 and any(u["email"] == u_email for u in b), (s, b))
    owner_id = next((u["id"] for u in b if u["role"] == "Owner"), None)
    check("invalid role -> 400", call("PUT", f"/api/Users/change-role/{user_id}", {"newRole": "Admin"}, owner)[0] == 400)
    check("cannot assign Owner -> 400", call("PUT", f"/api/Users/change-role/{user_id}", {"newRole": "Owner"}, owner)[0] == 400)
    check("owner cannot be modified -> 400", call("PUT", f"/api/Users/toggle-status/{owner_id}", token=owner)[0] == 400)
    check("promote user to Manager", call("PUT", f"/api/Users/change-role/{user_id}", {"newRole": "Manager"}, owner)[0] == 200)

    m2 = f"mgr2-{run}@example.com"
    call("POST", "/api/Auth/register", {"name": "Second Manager", "email": m2, "password": "longenough1"})
    s, b = call("POST", "/api/Auth/login", {"email": m2, "password": "longenough1"})
    m2_id = b.get("userId")
    call("PUT", f"/api/Users/change-role/{m2_id}", {"newRole": "Manager"}, owner)
    s, b = call("POST", "/api/Auth/login", {"email": u_email, "password": "longenough1"})
    manager = b.get("token")  # fresh token carrying the Manager role
    check("manager sees salaries", call("GET", f"/api/Employees/{emp_id}", token=manager)[1].get("salary") == 1234.5)
    check("manager cannot freeze another manager -> 400", call("PUT", f"/api/Users/toggle-status/{m2_id}", token=manager)[0] == 400)
    check("manager cannot modify own account -> 400", call("PUT", f"/api/Users/toggle-status/{user_id}", token=manager)[0] == 400)
    check("bulk with a protected account is rejected -> 400", call("POST", "/api/Users/bulk-action", {"userIds": [m2_id], "action": "freeze"}, manager)[0] == 400)
    check("bulk with unknown action -> 400", call("POST", "/api/Users/bulk-action", {"userIds": [m2_id], "action": "explode"}, owner)[0] == 400)

    print("Account freezing takes effect immediately")
    s, b = call("PUT", f"/api/Users/toggle-status/{m2_id}", token=owner)
    check("owner freezes the second manager", s == 200, (s, b))
    s, b = call("POST", "/api/Auth/login", {"email": m2, "password": "longenough1"})
    check("frozen account cannot sign in -> 403", s == 403, (s, b))

    print("Resume analyser (Manager/Owner only)")
    plain = call("POST", "/api/Auth/register", {"name": "Plain", "email": f"plain-{run}@example.com", "password": "longenough1"})
    s, b = call("POST", "/api/Auth/login", {"email": f"plain-{run}@example.com", "password": "longenough1"})
    plain_token, plain_id = b.get("token"), b.get("userId")
    body, h = multipart("cv.pdf", b"%PDF-1.4 fake")
    check("plain user cannot upload -> 403", call("POST", "/api/Resume/upload", raw=body, token=plain_token, headers=h)[0] == 403)
    check("plain user cannot list candidates -> 403", call("GET", "/api/Resume/all", token=plain_token)[0] == 403)
    body, h = multipart("evil.pdf", b"MZ\x90\x00 this is not a pdf")
    s, b = call("POST", "/api/Resume/upload", raw=body, token=owner, headers=h)
    check("non-PDF content with .pdf name -> 400", s == 400, (s, b))
    body, h = multipart("broken.pdf", b"%PDF-1.4\nthis is garbage")
    s, b = call("POST", "/api/Resume/upload", raw=body, token=owner, headers=h)
    check("corrupt PDF -> 400", s == 400, (s, b))
    s, b = call("GET", "/api/Resume/all", token=owner)
    check("owner lists candidates", s == 200 and isinstance(b, list), (s, b))

    print("Cleanup")
    check("owner deletes employee", call("DELETE", f"/api/Employees/{emp_id}", token=owner)[0] == 204)
    s, b = call("POST", "/api/Users/bulk-action", {"userIds": [user_id, m2_id, plain_id], "action": "delete"}, owner)
    check("owner bulk-deletes the temporary users", s == 200, (s, b))
    check("deleted user's old token stops working -> 401", call("GET", "/api/Employees", token=plain_token)[0] == 401)

    print(f"\n{passed} passed, {failed} failed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
