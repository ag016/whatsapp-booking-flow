# Architecture

## Shape

```
WhatsApp user
    │  message / Flow submission
    ▼
Meta Cloud API ──► POST /webhook ──► signature check ──► message handler
                                                          │
                                    ┌─────────────────────┼─────────────────────┐
                                    ▼                     ▼                     ▼
                             WhatsApp Flow          Google Sheet         Razorpay link
                             (encrypted)            (append row)          (deposit)
                                    │                                           │
                                    ▼                                           ▼
                          POST /flow-endpoint                          POST /razorpay-webhook
                          (AES-GCM in/out)                              (signature check)
                                    │                                           │
                                    └──────────────► SQLite ◄───────────────────┘
                                                       │
                                              node-cron scheduler
                                              (reminders, re-engagement)
```

The operator dashboard is a static page served from `/dashboard` that talks to a
small JSON API on the same origin.

## Components

| Path | Responsibility |
| --- | --- |
| `app.js` | Express wiring; mounts routes; keeps the raw body for signature checks |
| `server.js` | Process entry point; starts the listener and the scheduler |
| `config/index.js` | Environment configuration and defaults |
| `config/industry-presets.js` | Intake questions and opening messages per industry |
| `routes/webhook.js` | Inbound WhatsApp messages, Flow completions, deposit creation |
| `routes/flow-endpoint.js` | Encrypted Flow data exchange (screens, dates, slots) |
| `routes/razorpay-webhook.js` | Payment confirmation, calendar event, booking reminders |
| `routes/dashboard.js` | Token-protected API for the operator UI |
| `routes/google-auth.js` | Google OAuth start and callback |
| `services/whatsapp.js` | Meta Cloud API calls |
| `services/google-calendar.js` | Availability lookup and event creation |
| `services/google-sheets.js` | Appends one row per new booking |
| `services/razorpay.js` | Payment link creation |
| `services/scheduler.js` | Queues and sends timed messages |
| `db/` | Schema and query helpers |
| `utils/money.js` | Currency formatting for every customer-facing amount |
| `utils/signature.js` | Timing-safe HMAC verification |

## Data model

Three tables:

- **tenants** — one row per business. Holds WhatsApp identifiers, Google tokens,
  Razorpay credentials, working hours, deposit amount and currency.
- **bookings** — one row per Flow submission. `payment_status` moves
  `pending → link_sent → paid`; `booking_status` moves `draft → confirmed`.
- **scheduled_messages** — the reminder queue. Rows are created when a booking is
  made and cancelled or marked sent as things change. The scheduler polls every
  minute for rows where `send_at <= now`, `sent = 0`, `cancelled = 0`.

Customers are identified by phone number per tenant. A returning customer is
detected by looking for an earlier booking with non-empty `form_data`.

## Request flows

**First contact.** Any inbound text that is not a booking keyword triggers the
greeting with a Book button. The button (or `book`) opens the Flow. If the
customer has booked before, the Flow skips the intake screen and starts at date
selection.

**Flow completion.** Meta posts an `nfm_reply` to `/webhook`. The handler stores
the booking, appends a row to the configured Google Sheet, creates a Razorpay
payment link, sends it over WhatsApp, and schedules three deposit reminders plus
the re-engagement sequence.

**Payment.** Razorpay calls `/razorpay-webhook`. After signature verification the
booking is marked paid, pending reminders are cancelled, a calendar event is
created, booking-day reminders are scheduled, and a confirmation is sent.

**Reminders.** The scheduler joins each due message with its booking and tenant,
skips anything whose booking is already paid, formats the amount in the tenant's
currency, and sends it. Re-engagement messages also attach a fresh Flow token so
the customer can rebook without retyping their details.

## Multi-tenancy

Messages are routed by `phone_number_id`: each tenant owns one WhatsApp number.
A tenant can also keep its own app secret, access token, Flow ID and Razorpay
credentials, so one deployment can serve several businesses.

If no tenant matches, the process falls back to the values in `.env`, which is
the single-business setup.

## Deliberate limits

- SQLite, single process. Fine for one operator and a handful of businesses; not
  a horizontally scaled SaaS.
- The scheduler assumes the server's local time zone for "10 AM" re-engagement
  messages. Set `TZ` on the host if that matters.
- No refund automation. Refunds are handled in the Razorpay dashboard.
