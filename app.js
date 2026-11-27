const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');

// Initialise the database (creates the schema on first run)
require('./db');

const app = express();

// ─── Middleware ──────────────────────────────────────────────
// Keep the raw body: Meta and Razorpay both sign the bytes they sent.
app.use(bodyParser.json({
  verify: (req, res, buf) => { req.rawBody = buf; },
}));
app.use(bodyParser.urlencoded({ extended: true }));

// CORS is only needed when the dashboard is hosted on another origin.
app.use(cors({ origin: process.env.CORS_ORIGIN || false }));

// ─── Static dashboard ────────────────────────────────────────
app.use('/dashboard', express.static(path.join(__dirname, 'public', 'dashboard')));

// ─── Routes ──────────────────────────────────────────────────
app.use('/', require('./routes/webhook'));
app.use('/', require('./routes/flow-endpoint'));
app.use('/', require('./routes/razorpay-webhook'));
app.use('/', require('./routes/google-auth'));
app.use('/', require('./routes/dashboard'));

// ─── Health check ────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    name: 'WhatsApp Booking Flow',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      webhook: '/webhook',
      flowEndpoint: '/flow-endpoint',
      razorpayWebhook: '/razorpay-webhook',
      googleAuth: '/auth/google',
      dashboard: '/dashboard/',
    },
  });
});

// ─── Payment success page ────────────────────────────────────
app.get('/payment-success', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Payment successful</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: linear-gradient(135deg, #0a0f1c 0%, #1a1f3c 100%);
      min-height: 100vh; display: flex; align-items: center; justify-content: center; color: #fff;
    }
    .card {
      background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1);
      border-radius: 24px; padding: 48px; text-align: center; max-width: 420px;
    }
    .icon { font-size: 64px; margin-bottom: 20px; }
    h1 { font-size: 28px; margin-bottom: 12px; }
    p { color: rgba(255,255,255,0.7); line-height: 1.6; margin-bottom: 24px; }
    a {
      display: inline-block; padding: 14px 32px; background: #25D366; color: #fff;
      text-decoration: none; border-radius: 12px; font-weight: 600;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">🎉</div>
    <h1>Payment successful</h1>
    <p>Your appointment is confirmed. You'll receive the details on WhatsApp shortly.</p>
    <a href="https://wa.me">Back to WhatsApp</a>
  </div>
</body>
</html>`);
});

module.exports = app;
