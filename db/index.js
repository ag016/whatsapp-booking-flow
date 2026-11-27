const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'booking.db');

// Ensure the data directory exists (skipped for in-memory databases)
if (DB_PATH !== ':memory:') {
  const dataDir = path.dirname(DB_PATH);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
}

const db = new Database(DB_PATH);

// WAL gives better concurrent read performance on a file-backed database
if (DB_PATH !== ':memory:') {
  db.pragma('journal_mode = WAL');
}
db.pragma('foreign_keys = ON');

// Run schema
const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
db.exec(schema);

// ─── Helper functions ───────────────────────────────────────

const helpers = {
  // --- Tenants ---
  getTenant(id) {
    return db.prepare('SELECT * FROM tenants WHERE id = ?').get(id);
  },

  getTenantByPhone(phoneNumberId) {
    return db.prepare('SELECT * FROM tenants WHERE phone_number_id = ?').get(phoneNumberId);
  },

  getAllTenants() {
    return db.prepare('SELECT * FROM tenants').all();
  },

  upsertTenant(tenant) {
    const stmt = db.prepare(`
      INSERT INTO tenants (id, business_name, industry, city, timezone, waba_id, phone_number_id, wa_token, wa_app_secret,
        flow_id, google_tokens, google_sheet_id, google_calendar_id,
        razorpay_key_id, razorpay_key_secret, razorpay_webhook_secret,
        booking_amount, booking_currency, slot_duration, start_hour, end_hour,
        form_questions, reminder_templates)
      VALUES (@id, @business_name, @industry, @city, @timezone, @waba_id, @phone_number_id, @wa_token, @wa_app_secret,
        @flow_id, @google_tokens, @google_sheet_id, @google_calendar_id,
        @razorpay_key_id, @razorpay_key_secret, @razorpay_webhook_secret,
        @booking_amount, @booking_currency, @slot_duration, @start_hour, @end_hour,
        @form_questions, @reminder_templates)
      ON CONFLICT(id) DO UPDATE SET
        business_name = @business_name,
        industry = @industry,
        city = @city,
        timezone = @timezone,
        waba_id = @waba_id,
        phone_number_id = @phone_number_id,
        wa_token = COALESCE(NULLIF(@wa_token, ''), wa_token),
        wa_app_secret = COALESCE(NULLIF(@wa_app_secret, ''), wa_app_secret),
        flow_id = @flow_id,
        google_tokens = COALESCE(@google_tokens, google_tokens),
        google_sheet_id = @google_sheet_id,
        google_calendar_id = @google_calendar_id,
        razorpay_key_id = @razorpay_key_id,
        razorpay_key_secret = COALESCE(NULLIF(@razorpay_key_secret, ''), razorpay_key_secret),
        razorpay_webhook_secret = COALESCE(NULLIF(@razorpay_webhook_secret, ''), razorpay_webhook_secret),
        booking_amount = @booking_amount,
        booking_currency = @booking_currency,
        slot_duration = @slot_duration,
        start_hour = @start_hour,
        end_hour = @end_hour,
        form_questions = @form_questions,
        reminder_templates = @reminder_templates,
        updated_at = CURRENT_TIMESTAMP
    `);
    return stmt.run(tenant);
  },

  updateTenantGoogleTokens(tenantId, tokens) {
    return db.prepare('UPDATE tenants SET google_tokens = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(JSON.stringify(tokens), tenantId);
  },

  // --- Bookings ---
  createBooking(booking) {
    const stmt = db.prepare(`
      INSERT INTO bookings (id, tenant_id, customer_phone, customer_name, form_data,
        selected_date, selected_time, payment_status, booking_status, is_returning)
      VALUES (@id, @tenant_id, @customer_phone, @customer_name, @form_data,
        @selected_date, @selected_time, @payment_status, @booking_status, @is_returning)
    `);
    return stmt.run(booking);
  },

  getBooking(id) {
    return db.prepare('SELECT * FROM bookings WHERE id = ?').get(id);
  },

  getBookingsByPhone(phone, tenantId) {
    return db.prepare(
      'SELECT * FROM bookings WHERE customer_phone = ? AND tenant_id = ? ORDER BY created_at DESC'
    ).all(phone, tenantId);
  },

  getBookingsByTenant(tenantId, limit = 50) {
    return db.prepare(
      'SELECT * FROM bookings WHERE tenant_id = ? ORDER BY created_at DESC LIMIT ?'
    ).all(tenantId, limit);
  },

  updateBookingPayment(bookingId, data) {
    return db.prepare(`
      UPDATE bookings SET
        payment_status = @payment_status,
        payment_link_id = COALESCE(@payment_link_id, payment_link_id),
        payment_link_url = COALESCE(@payment_link_url, payment_link_url),
        razorpay_payment_id = COALESCE(@razorpay_payment_id, razorpay_payment_id),
        booking_status = @booking_status,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = @id
    `).run({ id: bookingId, ...data });
  },

  updateBookingSlot(bookingId, date, time) {
    return db.prepare(
      'UPDATE bookings SET selected_date = ?, selected_time = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
    ).run(date, time, bookingId);
  },

  // --- Scheduled Messages ---
  scheduleMessage(msg) {
    const stmt = db.prepare(`
      INSERT INTO scheduled_messages (id, booking_id, tenant_id, phone, message_type, send_at, template_data)
      VALUES (@id, @booking_id, @tenant_id, @phone, @message_type, @send_at, @template_data)
    `);
    return stmt.run(msg);
  },

  getPendingMessages() {
    return db.prepare(`
      SELECT sm.*, b.customer_name, b.form_data, b.selected_date, b.selected_time,
             t.business_name, t.booking_currency, t.wa_token, t.phone_number_id, t.flow_id
      FROM scheduled_messages sm
      JOIN bookings b ON sm.booking_id = b.id
      JOIN tenants t ON sm.tenant_id = t.id
      WHERE sm.sent = 0
        AND sm.cancelled = 0
        AND sm.send_at <= datetime('now')
      ORDER BY sm.send_at ASC
      LIMIT 100
    `).all();
  },

  markMessageSent(id) {
    return db.prepare('UPDATE scheduled_messages SET sent = 1 WHERE id = ?').run(id);
  },

  cancelMessagesForBooking(bookingId, types) {
    if (!types || types.length === 0) {
      return db.prepare(
        'UPDATE scheduled_messages SET cancelled = 1 WHERE booking_id = ? AND sent = 0'
      ).run(bookingId);
    }
    const placeholders = types.map(() => '?').join(',');
    return db.prepare(
      `UPDATE scheduled_messages SET cancelled = 1 WHERE booking_id = ? AND sent = 0 AND message_type IN (${placeholders})`
    ).run(bookingId, ...types);
  },

  // Check if a phone number has submitted form data before
  hasExistingFormData(phone, tenantId) {
    const row = db.prepare(
      "SELECT id, customer_name, form_data FROM bookings WHERE customer_phone = ? AND tenant_id = ? AND form_data != '{}' ORDER BY created_at DESC LIMIT 1"
    ).get(phone, tenantId);
    return row || null;
  },

  close() {
    db.close();
  },
};

module.exports = { db, ...helpers };
