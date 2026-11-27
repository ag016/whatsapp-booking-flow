# Setup

This takes about 45 minutes from a fresh clone to a working booking flow. Most of
that is waiting on Meta.

You need your own accounts. Nothing in this repository connects to anyone else's.

## 0. Before you start

- **Node.js 22 or newer.**
- **A public HTTPS host.** Meta and Razorpay cannot reach `localhost`. Use a small
  VPS, a container host, or a tunnel such as `cloudflared` while you test.
- **A Meta Business account** with a WhatsApp Business number.
- **A Google account.** A normal Gmail account is fine.
- **A Razorpay account.** Test mode works and costs nothing.

## 1. Install

```bash
npm install
cp .env.example .env
```

Generate an admin token and put it in `.env` as `ADMIN_TOKEN`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Generate a webhook verify token too — any long random string — and set
`WHATSAPP_VERIFY_TOKEN`.

If you leave `ADMIN_TOKEN` blank, the server generates one at boot and prints it
once. That is convenient locally, but set a stable value anywhere shared.

## 2. WhatsApp Cloud API

1. Go to [developers.facebook.com](https://developers.facebook.com) → **My Apps** →
   **Create app** → type **Business**.
2. Add the **WhatsApp** product.
3. In **WhatsApp → API Setup**, note the **Phone number ID** and **WhatsApp
   Business Account ID**. Set `WHATSAPP_PHONE_NUMBER_ID` and `WHATSAPP_WABA_ID`.
4. Create a **System User** in Business Settings, assign the app, and generate a
   token with `whatsapp_business_messaging` and `whatsapp_business_management`.
   Set `WHATSAPP_ACCESS_TOKEN`. This is the permanent token — the temporary one in
   API Setup expires in 24 hours.
5. Copy the **App secret** from **App Settings → Basic** into
   `WHATSAPP_APP_SECRET`. Every webhook is checked against it.
6. In **WhatsApp → Configuration**, set the callback URL to
   `https://your-domain.example/webhook`, enter the same verify token, and
   subscribe to the **messages** field.

At this point, sending "hello" to your WhatsApp number should produce a log line.
If it does not, check the callback URL and the verify token first.

### The Flow

The booking form is a WhatsApp Flow. The definition lives in
[`flows/booking-flow.json`](../flows/booking-flow.json).

1. In **WhatsApp Manager → Flows**, create a flow and import that JSON (or paste
   its screens into the Flow Builder).
2. Set the Flow endpoint URL to `https://your-domain.example/flow-endpoint`.
3. Generate an RSA key pair:

   ```bash
   openssl genrsa -des3 -out flow_private.pem 2048
   openssl rsa -in flow_private.pem -pubout -out flow_public.pem
   ```

   Upload `flow_public.pem` in the Flow settings. Put the **private** key in
   `WHATSAPP_FLOW_PRIVATE_KEY` as a single line with `\n` escapes, and its
   passphrase in `WHATSAPP_FLOW_PASSPHRASE`:

   ```
   WHATSAPP_FLOW_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\nMIIE...\n-----END RSA PRIVATE KEY-----"
   ```

4. Publish the flow and copy its ID into `WHATSAPP_FLOW_ID`.

The Flow endpoint is encrypted end to end with the AES key Meta sends, so no
extra authentication is required on that route.

## 3. Google Calendar and Sheets

1. In [console.cloud.google.com](https://console.cloud.google.com), create a
   project.
2. Enable the **Google Calendar API** and the **Google Sheets API**.
3. Configure the OAuth consent screen. While it is in "Testing", add your own
   Google account as a test user.
4. Create credentials → **OAuth client ID** → **Web application**.
5. Add the redirect URI `https://your-domain.example/auth/google/callback`.
6. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `GOOGLE_REDIRECT_URI`.
7. Create a Google Sheet and copy its ID from the URL into `GOOGLE_SHEET_ID`.
   Leave `GOOGLE_CALENDAR_ID=primary` unless you use a shared calendar.

In the dashboard, complete the business details, then click **Sign in with
Google**. Tokens are stored per tenant in the database.

If Google is not connected, the app still works: it falls back to the next three
weekdays and fixed slots generated from your working hours.

## 4. Razorpay

1. In [dashboard.razorpay.com](https://dashboard.razorpay.com), go to
   **Settings → API Keys** and generate a key. Set `RAZORPAY_KEY_ID` and
   `RAZORPAY_KEY_SECRET`.
2. Go to **Settings → Webhooks → Add New**.
   - URL: `https://your-domain.example/razorpay-webhook`
   - Event: `payment_link.paid`
   - Secret: a long random string, also set as `RAZORPAY_WEBHOOK_SECRET`.

The webhook verifies the signature against the raw request body before trusting
anything in the payload.

## 5. Run it

```bash
npm start
```

Open `https://your-domain.example/dashboard/` and enter the admin token.

Fill in the setup wizard, save, then send `book` to your WhatsApp number. You
should receive the greeting button, the Flow, and — after completing it — a
Razorpay payment link.

Cancel the verification part by using a Razorpay test key; the flow is the same.

## 6. Deploy notes

- **Persistent disk.** SQLite lives at `data/booking.db` by default. Point
  `DB_PATH` at a mounted volume. Serverless platforms with ephemeral disks will
  lose data on redeploy.
- **One process.** `node-cron` runs inside the web process. Do not scale to
  several replicas without moving the scheduler to a single worker.
- **HTTPS only.** Meta will not call an HTTP endpoint, and Razorpay will not
  accept an insecure callback.
- **Backups.** Copy the database file on a schedule. It contains customer names
  and phone numbers.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| Webhook verification fails | The verify token in Meta does not match `WHATSAPP_VERIFY_TOKEN` |
| 401 on `POST /webhook` | The app secret does not match, or a proxy is rewriting the body |
| Flow opens then errors | `WHATSAPP_FLOW_PRIVATE_KEY` is malformed, or the passphrase is wrong |
| No payment link | Razorpay keys missing or invalid; check the server log |
| Payment succeeds but no confirmation | The Razorpay webhook signature secret does not match |
| Dashboard says "Unauthorized" | The token was regenerated at restart; copy the one printed in the log |
| Calendar shows no availability | Google is not connected, or the calendar is fully booked |
