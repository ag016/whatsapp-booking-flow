const express = require('express');
const { v4: uuid } = require('uuid');
const config = require('../config');
const db = require('../db');
const { getAllIndustries, getIndustryPreset } = require('../config/industry-presets');

const router = express.Router();

/**
 * The dashboard exposes customer phone numbers and accepts tenant credentials,
 * so every route here requires the admin token. The browser sends it in the
 * `x-admin-token` header; see public/dashboard/app.js.
 */
function requireAdmin(req, res, next) {
  const provided = req.headers['x-admin-token'] || req.query.token;
  if (!provided || provided !== config.adminToken) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

router.use('/api', requireAdmin);

// ─── Industry presets ───────────────────────────────────────
router.get('/api/industries', (req, res) => {
  res.json(getAllIndustries());
});

// ─── Tenants ────────────────────────────────────────────────
router.get('/api/tenants', (req, res) => {
  const tenants = db.getAllTenants().map((tenant) => ({
    ...tenant,
    wa_token: tenant.wa_token ? `••••${tenant.wa_token.slice(-8)}` : null,
    wa_app_secret: tenant.wa_app_secret ? '••••' : null,
    razorpay_key_secret: tenant.razorpay_key_secret ? '••••' : null,
    google_tokens: tenant.google_tokens ? 'connected' : null,
  }));
  res.json(tenants);
});

router.get('/api/tenant/:id', (req, res) => {
  const tenant = db.getTenant(req.params.id);
  if (!tenant) return res.status(404).json({ error: 'Tenant not found' });

  res.json({
    ...tenant,
    wa_token: tenant.wa_token ? `••••${tenant.wa_token.slice(-8)}` : null,
    wa_app_secret: tenant.wa_app_secret ? '••••' : null,
    razorpay_key_secret: tenant.razorpay_key_secret ? '••••' : null,
    google_tokens: tenant.google_tokens ? 'connected' : null,
  });
});

router.post('/api/tenant', (req, res) => {
  try {
    const data = req.body;
    const id = data.id || uuid();
    const industry = data.industry || 'aesthetic';

    db.upsertTenant({
      id,
      business_name: data.business_name || 'My Business',
      industry,
      city: data.city || null,
      timezone: data.timezone || 'UTC',
      waba_id: data.waba_id || null,
      phone_number_id: data.phone_number_id || null,
      wa_token: data.wa_token || null,
      wa_app_secret: data.wa_app_secret || null,
      flow_id: data.flow_id || null,
      google_tokens: null, // set through the OAuth flow
      google_sheet_id: data.google_sheet_id || null,
      google_calendar_id: data.google_calendar_id || 'primary',
      razorpay_key_id: data.razorpay_key_id || null,
      razorpay_key_secret: data.razorpay_key_secret || null,
      razorpay_webhook_secret: data.razorpay_webhook_secret || null,
      booking_amount: parseInt(data.booking_amount || '50', 10),
      booking_currency: data.booking_currency || 'USD',
      slot_duration: parseInt(data.slot_duration || '30', 10),
      start_hour: parseInt(data.start_hour || '9', 10),
      end_hour: parseInt(data.end_hour || '18', 10),
      form_questions: JSON.stringify(data.form_questions || getIndustryPreset(industry).formQuestions),
      reminder_templates: JSON.stringify(data.reminder_templates || {}),
    });

    res.json({ success: true, id });
  } catch (err) {
    console.error('[Dashboard] Error saving tenant:', err.message);
    res.status(500).json({ error: 'Could not save the tenant' });
  }
});

// ─── Bookings and stats ─────────────────────────────────────
router.get('/api/bookings/:tenantId', (req, res) => {
  res.json(db.getBookingsByTenant(req.params.tenantId, 100));
});

router.get('/api/stats/:tenantId', (req, res) => {
  const bookings = db.getBookingsByTenant(req.params.tenantId, 10000);
  const total = bookings.length;
  const paid = bookings.filter((b) => b.payment_status === 'paid').length;
  const pending = bookings.filter(
    (b) => b.payment_status === 'pending' || b.payment_status === 'link_sent'
  ).length;
  const conversionRate = total > 0 ? ((paid / total) * 100).toFixed(1) : 0;

  res.json({
    total_bookings: total,
    confirmed: paid,
    pending,
    conversion_rate: `${conversionRate}%`,
  });
});

module.exports = router;
