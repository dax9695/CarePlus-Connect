# Security Policy

CarePlus Connect takes the security of patient workflows, clinical portals, and hospital operations seriously.

## Reporting a Vulnerability

If you discover a security vulnerability, please **do not** open a public GitHub issue with exploit details.

- **Security contact:** See [`/.well-known/security.txt`](frontend/public/.well-known/security.txt) (`security@careplus.local`)
- **Preferred languages:** English (`en`), Gujarati (`gu`), Hindi (`hi`)
- Please include steps to reproduce, affected URL or endpoint, and potential impact. We aim to acknowledge reports within 48 hours.

## Implemented Defense-in-Depth Controls

### Authentication & Session Security
- **Password hashing:** `bcrypt` (cost factor 12) with per-user random salts.
- **Sessions:** Opaque CSPRNG tokens (`secrets.token_urlsafe(32)`) stored SHA-256 hashed in the database and verified using `hmac.compare_digest`.
- **Cookies:** `HttpOnly`, `Secure` (in production), `SameSite=None` across separate frontend/backend origins (in production), 12-hour TTL, revocable on logout and admin role/status changes.
- **Brute-force protection:** Per-IP login throttling (`30 / 5 min`), per-IP+email throttling (`10 / 5 min`), and per-account lockout (`5` consecutive failures lock for `15 min`).
- **Password reset:** CSPRNG 6-digit codes stored hashed in DB with expiration; never returned in API responses in production.

### Authorization & Data Protection
- **RBAC:** Server-side role checks via `require_roles(...)` on protected endpoints; self-demotion and self-deactivation blocked for admins.
- **Object-level access:** Ownership checks on patient records and strict doctor–patient appointment relationship checks on clinical views.
- **Audit logging:** Logins, failed logins, record views, prescriptions, and admin mutations are audit-logged.
- **PII minimization:** Masked mobile numbers (`******3210`) returned from alert endpoints.

### HTTP, Input & API Hardening
- **Security headers:** Strict CSP (no `'unsafe-eval'`, `frame-ancestors 'none'`, `object-src 'none'`), HSTS (`max-age=63072000; includeSubDomains; preload`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `COOP`, `CORP`, `X-Permitted-Cross-Domain-Policies: none`, `Permissions-Policy`.
- **CSRF guard:** `Origin` validation on cookie-authenticated state-changing requests.
- **CORS:** Explicit allowlist only (no wildcard origins with credentials).
- **Rate limiting:** Global API limit (`150 req / 60s` per IP) plus strict per-route limits on auth, forgot-password, alert lookup/subscribe, and queue lookup with bounded memory eviction.
- **Input & upload safety:** Parameterized SQLAlchemy queries (no raw string SQL interpolation), regex validation on token numbers, CSV formula-injection neutralization (CWE-1236) with 500-row cap, `%PDF-` magic-byte verification, and 12 MB global request body limit.
- **Error hygiene:** Production API docs (`/docs`, `/redoc`, `/openapi.json`) disabled; global exception handler prevents stack-trace leaks; `server` / `x-powered-by` headers stripped.

### Automated CI & Supply Chain
- Weekly **Dependabot** updates for `npm` (`/frontend`), `pip` (`/backend`), and `github-actions` (`/`).
- **GitHub Actions Security CI** (`.github/workflows/security.yml`) runs secret/file leak scanning, Python syntax compilation, `pip-audit`, TypeScript checking, and `npm audit`.

## Before Serving Real Patient Data (Operator Checklist)

This repository includes demo seed accounts for preview and testing. Before connecting real patients or clinical records:
1. Remove or disable seeded demo accounts and UI auto-fill hints, and rotate all passwords to unique strong credentials.
2. Enable **GitHub Secret Scanning & Push Protection** in repository settings.
3. Configure managed SMTP (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`) for password reset emails and use a persistent managed database with automated encrypted backups.
4. Put a WAF/CDN (such as Cloudflare Free plan) in front of custom domains for L3/L4/L7 DDoS filtering and bot mitigation.
5. Move in-memory rate-limit counters to Redis if scaling to multiple backend workers/instances.
6. Set a real monitored email address in `frontend/public/.well-known/security.txt` and complete applicable regulatory/hospital privacy reviews.
