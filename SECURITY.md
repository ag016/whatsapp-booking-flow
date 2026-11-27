# Security Policy

## Reporting a vulnerability

Please email **info@bifro.ca** with the subject line `Security — <project name>`.

Do not open a public issue, pull request, or discussion for a vulnerability.

Include, as far as you can:

- the affected version or commit
- what the issue allows an attacker to do
- reproduction steps or a proof of concept
- any suggested fix

We will acknowledge your report within three business days and keep you
informed until it is resolved. Please give us a reasonable window to ship a fix
before disclosing publicly.

## Scope

In scope:

- authentication and authorization bypasses
- injection flaws, including SQL and command injection
- secret or credential exposure
- cross-tenant data access
- payment or webhook signature bypass
- server-side request forgery and unsafe file handling

Out of scope:

- findings that require a compromised host or browser
- missing security headers with no demonstrated impact
- rate limiting on endpoints with no sensitive data
- reports generated only by an automated scanner, without a demonstrated impact

## Baseline expectations for deployments

This project is a starting point, not a managed service. If you deploy it,
you are responsible for:

- putting it behind HTTPS
- setting long, random values for every secret
- restricting the admin surface to trusted networks or an identity-aware proxy
- keeping dependencies patched
- never committing a real `.env` file

## Supported versions

The `main` branch receives fixes. Tagged releases are supported for 90 days
after the next release.

## Application-specific notes

### Credentials at rest

Tenant rows in SQLite store the WhatsApp access token, app secret, Razorpay key
secret, webhook secret and Google refresh token in plaintext. That is a
deliberate simplification for a single-operator deployment, and it means the
database file is as sensitive as your `.env`.

If you run this for multiple businesses:

- restrict filesystem access to the database file and its backups
- encrypt the volume, or move credentials to a secret manager and store only a
  reference in the database
- rotate a tenant's credentials if the file is ever copied off the host

### Dashboard access

The dashboard exposes customer phone numbers and accepts tenant credentials. It
is protected by a single shared `ADMIN_TOKEN`, not individual accounts. Put it
behind HTTPS, and consider an identity-aware proxy if it is reachable from the
public internet.

### Webhooks

`POST /webhook` verifies `X-Hub-Signature-256` against the raw body using the
tenant app secret or `WHATSAPP_APP_SECRET`. If neither is configured, the request
is accepted with a warning — do not run in production without a secret.

`POST /razorpay-webhook` verifies the Razorpay HMAC before trusting any payload.

### Known limitations

- No rate limiting on inbound webhooks. Meta retries on failure, so a persistent
  error can produce repeated work.
- No CSRF protection on the dashboard API because it uses a custom header and no
  cookies.
- Payment amounts use two-decimal assumptions; zero-decimal currencies are not
  handled specially.
