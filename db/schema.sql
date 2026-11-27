-- ============================================================
-- WhatsApp Booking Flow — Database Schema
-- ============================================================

CREATE TABLE IF NOT EXISTS tenants (
  id            TEXT PRIMARY KEY,
  business_name TEXT NOT NULL,
  industry      TEXT DEFAULT 'aesthetic', -- see config/industry-presets.js
  city          TEXT,
  timezone      TEXT DEFAULT 'UTC',
  waba_id       TEXT,
  phone_number_id TEXT,
  wa_token      TEXT,
  wa_app_secret TEXT,
  flow_id       TEXT,
  google_tokens TEXT,              -- JSON: { access_token, refresh_token, expiry }
  google_sheet_id TEXT,
  google_calendar_id TEXT DEFAULT 'primary',
  razorpay_key_id TEXT,
  razorpay_key_secret TEXT,
  razorpay_webhook_secret TEXT,
  booking_amount INTEGER DEFAULT 50,
  booking_currency TEXT DEFAULT 'USD',
  slot_duration  INTEGER DEFAULT 30,
  start_hour     INTEGER DEFAULT 9,
  end_hour       INTEGER DEFAULT 18,
  form_questions TEXT DEFAULT '[]', -- JSON array (auto-populated from the industry preset)
  reminder_templates TEXT DEFAULT '{}', -- JSON: keyed by message_type
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS bookings (
  id              TEXT PRIMARY KEY,
  tenant_id       TEXT NOT NULL,
  customer_phone  TEXT NOT NULL,
  customer_name   TEXT,
  form_data       TEXT DEFAULT '{}',   -- JSON of form responses
  selected_date   TEXT,                 -- YYYY-MM-DD
  selected_time   TEXT,                 -- HH:MM
  payment_status  TEXT DEFAULT 'pending',  -- pending | link_sent | paid | failed
  payment_link_id TEXT,
  payment_link_url TEXT,
  razorpay_payment_id TEXT,
  booking_status  TEXT DEFAULT 'draft',    -- draft | confirmed | completed | cancelled
  is_returning    INTEGER DEFAULT 0,       -- 1 if the customer has booked before
  created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id)
);

CREATE TABLE IF NOT EXISTS scheduled_messages (
  id            TEXT PRIMARY KEY,
  booking_id    TEXT NOT NULL,
  tenant_id     TEXT NOT NULL,
  phone         TEXT NOT NULL,
  message_type  TEXT NOT NULL,    -- payment_reminder_5m, payment_reminder_2h, etc.
  send_at       DATETIME NOT NULL,
  sent          INTEGER DEFAULT 0,
  cancelled     INTEGER DEFAULT 0,
  template_data TEXT DEFAULT '{}', -- JSON with merge fields
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (booking_id) REFERENCES bookings(id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(id)
);

CREATE INDEX IF NOT EXISTS idx_scheduled_pending
  ON scheduled_messages(send_at, sent, cancelled);

CREATE INDEX IF NOT EXISTS idx_bookings_phone
  ON bookings(customer_phone, tenant_id);
