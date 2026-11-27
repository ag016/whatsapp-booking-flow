# AGENTS.md

This file tells a coding agent how this project is put together, what must not
break, and how to verify a change. Read it before editing.

## What this is

A Node.js service that runs appointment booking inside WhatsApp. A customer
messages the business, opens a WhatsApp Flow, picks a slot, and pays a refundable
deposit through Razorpay. The service writes the booking to SQLite and Google
Sheets, creates a calendar event after payment, and sends reminder messages from
a queue.

It is a working tool, not a framework. Keep changes small and keep the
customer-facing copy plain.

## Stack

- Node.js **22+** (uses `node:test`, `better-sqlite3` 13)
- Express 4, CommonJS
- SQLite via `better-sqlite3`
- `node-cron` for the in-process scheduler
- `googleapis` for Calendar and Sheets
- Razorpay SDK for payment links
- Tests: `node:test` + `supertest`

## Commands

```bash
npm install          # install
npm start            # start the server and scheduler
npm run dev          # same, with --watch
npm test             # full test suite (in-memory database)
```

There is no build step and no linter configured. Run `npm test` before and after
any change, and start the server to check the dashboard if you touched the UI.

## Repository map

| Path | What it owns |
| --- | --- |
| `app.js` | Express app: middleware, route mounting, health route, success page. Exported for tests. |
| `server.js` | Listen + scheduler + graceful shutdown. Do not put logic here. |
| `config/index.js` | Env parsing and defaults. Single source of truth for config shape. |
| `config/industry-presets.js` | Intake questions and opening messages per industry. Safe to extend. |
| `routes/webhook.js` | Inbound WhatsApp messages, Flow completion, deposit creation. |
| `routes/flow-endpoint.js` | Encrypted Flow data exchange (AES-GCM). Cryptography lives here. |
| `routes/razorpay-webhook.js` | Payment confirmation side effects. |
| `routes/dashboard.js` | Token-protected JSON API. Every `/api` route needs `requireAdmin`. |
| `routes/google-auth.js` | OAuth start and callback. |
| `services/*` | External calls: WhatsApp, Google, Razorpay, scheduler. |
| `db/schema.sql` | Tables and indexes. Edit only with a matching change to `db/index.js`. |
| `db/index.js` | Query helpers and the schema-on-boot call. |
| `public/dashboard/` | Static operator UI. No framework, no build step. |
| `test/` | Behavioural tests. |

## Environment

See `.env.example` for the full annotated list. Never commit `.env`.

| Variable | Required | Notes |
| --- | --- | --- |
| `BASE_URL` | production | Public HTTPS origin; used in OAuth redirect and payment callback |
| `ADMIN_TOKEN` | production | Dashboard access. Generated and printed at boot if unset |
| `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN` | yes | Cloud API credentials |
| `WHATSAPP_APP_SECRET` | strongly recommended | Enables webhook signature checks |
| `WHATSAPP_VERIFY_TOKEN` | yes | Must match Meta's webhook config |
| `WHATSAPP_FLOW_ID` | yes | Published Flow |
| `WHATSAPP_FLOW_PRIVATE_KEY`, `_PASSPHRASE` | yes | Flow endpoint encryption |
| `GOOGLE_CLIENT_ID`, `_SECRET`, `_REDIRECT_URI` | for calendar/sheets | OAuth client |
| `GOOGLE_SHEET_ID`, `GOOGLE_CALENDAR_ID` | optional | Falls back gracefully |
| `RAZORPAY_KEY_ID`, `_SECRET` | yes for payments | |
| `RAZORPAY_WEBHOOK_SECRET` | yes for payments | |
| `DB_PATH` | optional | Defaults to `./data/booking.db`; set `:memory:` in tests |

## First-run order

1. `npm install`
2. `cp .env.example .env`
3. Fill WhatsApp credentials and a verify token.
4. Set `ADMIN_TOKEN`.
5. `npm start`
6. Open `/dashboard/`, enter the token, complete the wizard.
7. Connect Google through the dashboard.
8. Add Razorpay keys and the webhook.
9. Message the number and complete a booking in Razorpay test mode.

The failure modes people hit first: no public HTTPS, the temporary 24-hour
WhatsApp token instead of a System User token, a malformed PEM in
`WHATSAPP_FLOW_PRIVATE_KEY`, and a webhook secret that does not match.

## Invariants — do not break these

1. **Never put a provider key in browser code.** The dashboard talks to `/api`;
   it never holds Razorpay, WhatsApp or Google secrets.
2. **Verify before trusting a webhook.** Meta's `X-Hub-Signature-256` and
   Razorpay's HMAC must be checked against the **raw** body. Do not re-serialise
   JSON to compute a signature.
3. **Every `/api` route goes through `requireAdmin`.** Adding a route above that
   middleware leaks customer data.
4. **Escape before inserting into the DOM.** `public/dashboard/app.js` uses
   `escapeHtml` for every value that comes from the database.
5. **Amounts are formatted, never hardcoded.** Use `utils/money.js` on the server
   and `formatMoney` in the dashboard. No currency symbols in strings.
6. **Deposit reminders stop when a booking is paid.** `services/scheduler.js`
   checks payment state before every send; keep that check.
7. **Blank secret fields must not wipe stored credentials.** `db.upsertTenant`
   uses `COALESCE(NULLIF(...))` for secret columns. Preserve that.
8. **The `db` module is a singleton.** Tests set `DB_PATH=:memory:` before
   requiring it; do not open a second connection.
9. **No client or customer data in the repository.** Sample names must be
   obviously fake.

## Design tokens

The dashboard look is driven by CSS custom properties at the top of
`public/dashboard/style.css` (`:root`). It ships in its own stone/green palette,
documented in `README.md` as a public customization point.

- Use `var(--paper)`, `var(--ink)`, `var(--accent)`, `var(--line)`, `var(--font)`,
  `var(--serif)` and `var(--mono)`. Do not hardcode colours in component rules.
- For ink transparency, use
  `color-mix(in srgb, var(--ink) N%, transparent)` so the tint follows the
  palette.
- Keep the `theme-color` meta in `public/dashboard/index.html` equal to
  `--paper`.
- The dashboard loads no external fonts or scripts; keep it that way and style
  with the token stacks instead.
- Restyling is presentation-only. Do not change `escapeHtml`, the `/api`
  authentication rules or the webhook verification while editing CSS.

## Common tasks

**Add an industry.** Append an object to `INDUSTRIES` in
`config/industry-presets.js` with `id`, `label`, `emoji`, `defaultAmount`,
`greeting` (using `{{business_name}}` and `{{amount}}`) and `formQuestions`. It
appears in the dashboard automatically. Add a test only if it has unusual logic.

**Change the deposit flow copy.** Edit `services/scheduler.js` for reminders and
`services/whatsapp.js` for the payment-link message. Keep `{name}`, `{business}`
style placeholders understandable; do not add new templating.

**Change the booking form.** Screens come from `flows/booking-flow.json` (the
Meta-side definition) and the questions come from the preset. Both must agree on
field ids. The endpoint transitions live in `routes/flow-endpoint.js`.

**Add a dashboard field.** Add it to the form in `public/dashboard/index.html`,
read it in `saveTenant()`, accept it in `routes/dashboard.js`, persist it in
`db.upsertTenant`, and add the column to `db/schema.sql`.

**Swap the payment provider.** `services/razorpay.js` is the only file that talks
to Razorpay, but `routes/webhook.js` and `routes/razorpay-webhook.js` encode its
link and webhook shapes. Replace all three together.

## Testing

`npm test` runs every file under `test/` with `node:test`. The suite covers:

- currency formatting
- industry preset completeness and greeting interpolation
- HMAC verification for both providers
- database create/read/update, secret preservation, reminder queue behaviour
- HTTP routes: health, webhook verification, admin auth, tenant create/read,
  unsigned webhook rejection

Anything that changes a route, a query or a signature check needs a test. UI
changes are verified by starting the server and using the dashboard; there is no
browser test harness.

## Gotchas

- `better-sqlite3` needs a compiler on first install if no prebuilt binary exists
  for your Node version. Node 22 LTS is the safest choice.
- The scheduler runs in the web process. Two replicas will send duplicate
  messages.
- `node --test` runs each file in its own process, which is why setting
  `DB_PATH=:memory:` at the top of a test file works.
- `dotenv` does not override variables already set in the environment, so tests
  can set values before requiring `config`.

## Where to get help

Bifro Tech Inc. built this and offers deployment and customisation:
info@bifro.ca · [bifro.ca](https://bifro.ca)
