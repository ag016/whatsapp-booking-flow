# WhatsApp Booking Flow

**Deposit-secured appointments inside WhatsApp.** Customers pick a slot in a native
WhatsApp Flow, pay a small refundable deposit through Razorpay, and get automatic
reminders. You get a calendar event, a row in a Google Sheet, and far fewer
no-shows.

Built and maintained by [Bifro Tech Inc.](https://bifro.ca)

---

## What it does

- **A booking form that lives in the chat.** No app, no redirect, no website. The
  Flow collects intake answers, then shows real availability.
- **A refundable deposit.** A Razorpay payment link is sent after the form. Show
  up and it is refunded; no-show and it is kept. That single mechanic is what
  makes the reminder sequence work.
- **Reminders that adapt.** Three deposit nudges before payment, three
  appointment reminders after, and a re-engagement sequence for people who never
  paid. Everything stops the moment someone pays.
- **Returning customers skip the form.** A repeat customer goes straight to date
  selection, with their details already saved.
- **Your calendar is the source of truth.** Availability comes from Google
  Calendar free/busy, and confirmed bookings become calendar events.
- **Every booking lands in Google Sheets.** One row per new customer, ready for
  whatever else you use.
- **Industry presets.** Intake questions and opening copy for clinics, salons,
  fitness, tutoring, wellness and more. Adding your own is one object in a file.
- **A small operator dashboard.** Configure a business, watch bookings arrive, see
  deposit conversion.

## Quick start

You need Node.js 22+, a public HTTPS host, and your own Meta, Google and Razorpay
accounts.

```bash
npm install
cp .env.example .env
# fill in .env, then:
npm start
```

The full walk-through — Meta app, WhatsApp Flow, Google OAuth, Razorpay webhook —
is in [docs/SETUP.md](docs/SETUP.md). It takes about 45 minutes the first time.

The dashboard is at `/dashboard/`. It asks for the `ADMIN_TOKEN` from your `.env`
(or the one printed in the server log on first run).

## Configuration

Everything lives in `.env`; see [.env.example](.env.example) for the annotated
list. The values you are most likely to touch:

| Variable | Purpose |
| --- | --- |
| `BASE_URL` | Public HTTPS origin used in OAuth redirects and payment callbacks |
| `ADMIN_TOKEN` | Dashboard password. Generate a long random value |
| `WHATSAPP_VERIFY_TOKEN` | Shared secret with Meta's webhook configuration |
| `WHATSAPP_FLOW_ID` | The published Flow that renders the booking form |
| `GOOGLE_SHEET_ID` | Where new bookings are appended |
| `RAZORPAY_KEY_ID` / `_SECRET` | Payment link creation |
| `RAZORPAY_WEBHOOK_SECRET` | Verifies `payment_link.paid` |
| `BOOKING_AMOUNT` / `BOOKING_CURRENCY` | Defaults; each tenant can override |

Per-tenant settings, including working hours, deposit and currency, are edited in
the dashboard and stored in SQLite.

## How it works

```
WhatsApp → Meta webhook → booking stored → Razorpay link → payment webhook
                              ↓                                   ↓
                       Google Sheet                        calendar event
                              ↓                                   ↓
                        reminder queue ────────────────► scheduled messages
```

More detail, including the data model and the multi-tenant routing, is in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Deployment

Any host that runs Node 22 and gives you a persistent disk will do: a small VPS, a
container, Railway, Fly.io, Render with a volume. The scheduler runs inside the web
process, so run **one** instance.

- Set `DB_PATH` to a mounted volume. Ephemeral disks lose the database.
- Terminate TLS in front of the app and set `BASE_URL` to the HTTPS origin.
- Set every secret in the environment, not in the image.

## Theme and palette

The operator dashboard ships in a stone-and-green palette — `#eef2ef` paper,
`#101b16` ink, `#0f766e` accent — but none of it is fixed. Every visual token is
declared at the top of [`public/dashboard/style.css`](public/dashboard/style.css)
in `:root`:

| Token | Default | What it controls |
| --- | --- | --- |
| `--paper` | `#eef2ef` | dashboard background and dot grid |
| `--ink` | `#101b16` | sidebar, headings, buttons and rules |
| `--accent` | `#0f766e` | highlights, badges and chart bars |
| `--line` | `#d3ddd6` | hairlines, table borders and dividers |
| `--font` | system sans stack | body text and controls |
| `--serif` | Georgia stack | section headings |
| `--mono` | system monospace | nav numbers, labels and figures |

Change the tokens and the sidebar, cards, tables, setup wizard, login screen and
print styles all follow. The dashboard is plain HTML, CSS and JS with no build
step: edit `public/dashboard/style.css`, refresh the page. Brand text and the
sidebar wordmark live in
[`public/dashboard/index.html`](public/dashboard/index.html); the customer-facing
WhatsApp copy is separate, in `config/industry-presets.js` and `services/`.

Everything visual — palette, typography, spacing, radii and shadows — is
customizable; nothing about the design is locked. The same CSS applies to every tenant, so a
single edit rebrands the whole dashboard.

## Security and data

- Webhooks are verified with HMAC signatures before any payload is trusted.
- The dashboard is protected by `ADMIN_TOKEN`.
- Customer data stays in your database and your Google Sheet. Nothing is sent to
  a third party except the messages you configure.
- Meta, Google and Razorpay each have their own terms and data policies. You are
  the data controller for bookings, contact details and payment metadata; add a
  privacy policy and a lawful basis before operating this for real customers.
- Tenant credentials are stored in plaintext in SQLite. See
  [SECURITY.md](SECURITY.md) before running this for multiple businesses.

## Limitations

- SQLite and a single process. It is not a horizontally scaled SaaS.
- No refund automation; refunds happen in the Razorpay dashboard.
- One WhatsApp number per tenant.
- Two-decimal currency assumption.

## Need this deployed or customised?

This project is MIT licensed and free to use, including commercially.

If you would rather not assemble the Meta, Google and Razorpay pieces yourself,
Bifro Tech Inc. deploys and customises this system for businesses — extra
verticals, CRM sync, multi-location routing, reporting, or a white-labelled
version. We built it, so we can usually get you live in days rather than weeks.

- **Email:** info@bifro.ca
- **Website:** [bifro.ca](https://bifro.ca)

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md)
first — commits need a DCO sign-off, and nothing containing customer data or
credentials can be merged.

## Licence

MIT © [Bifro Tech Inc.](https://bifro.ca). See [LICENSE](LICENSE) and
[NOTICE.md](NOTICE.md). The Bifro name and logo are trademarks and are not
licensed by MIT.
