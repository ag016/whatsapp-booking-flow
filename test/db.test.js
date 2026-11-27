process.env.DB_PATH = ':memory:';

const test = require('node:test');
const assert = require('node:assert/strict');
const db = require('../db');

const baseTenant = {
  id: 'tenant-1',
  business_name: 'Northside Studio',
  industry: 'salon',
  city: 'Toronto',
  timezone: 'America/Toronto',
  waba_id: 'waba-1',
  phone_number_id: 'phone-1',
  wa_token: 'token-abc',
  wa_app_secret: 'app-secret',
  flow_id: 'flow-1',
  google_tokens: null,
  google_sheet_id: 'sheet-1',
  google_calendar_id: 'primary',
  razorpay_key_id: 'rzp_test_123',
  razorpay_key_secret: 'rzp-secret',
  razorpay_webhook_secret: 'webhook-secret',
  booking_amount: 40,
  booking_currency: 'CAD',
  slot_duration: 30,
  start_hour: 9,
  end_hour: 18,
  form_questions: '[]',
  reminder_templates: '{}',
};

test('creates and reads a tenant', () => {
  db.upsertTenant(baseTenant);
  const tenant = db.getTenant('tenant-1');
  assert.equal(tenant.business_name, 'Northside Studio');
  assert.equal(tenant.industry, 'salon');
  assert.equal(db.getTenantByPhone('phone-1').id, 'tenant-1');
});

test('re-saving with blank secrets keeps the stored credentials', () => {
  db.upsertTenant({ ...baseTenant, business_name: 'Renamed', wa_token: '', razorpay_key_secret: '' });
  const tenant = db.getTenant('tenant-1');
  assert.equal(tenant.business_name, 'Renamed');
  assert.equal(tenant.wa_token, 'token-abc');
  assert.equal(tenant.razorpay_key_secret, 'rzp-secret');
});

test('creates a booking and updates payment state', () => {
  db.createBooking({
    id: 'booking-1',
    tenant_id: 'tenant-1',
    customer_phone: '15550001111',
    customer_name: 'Sample Customer',
    form_data: '{"concern_area":"cut"}',
    selected_date: '2026-11-02',
    selected_time: '10:00',
    payment_status: 'pending',
    booking_status: 'draft',
    is_returning: 0,
  });

  db.updateBookingPayment('booking-1', {
    payment_status: 'paid',
    payment_link_id: 'plink_1',
    payment_link_url: 'https://rzp.example/1',
    razorpay_payment_id: 'pay_1',
    booking_status: 'confirmed',
  });

  const booking = db.getBooking('booking-1');
  assert.equal(booking.payment_status, 'paid');
  assert.equal(booking.booking_status, 'confirmed');
  assert.equal(db.getBookingsByTenant('tenant-1').length, 1);
});

test('detects returning customers with saved form data', () => {
  const existing = db.hasExistingFormData('15550001111', 'tenant-1');
  assert.ok(existing);
  assert.equal(existing.customer_name, 'Sample Customer');
  assert.equal(db.hasExistingFormData('15559999999', 'tenant-1'), null);
});

test('scheduled messages are returned when due and markable as sent', () => {
  db.scheduleMessage({
    id: 'msg-1',
    booking_id: 'booking-1',
    tenant_id: 'tenant-1',
    phone: '15550001111',
    message_type: 'payment_reminder_5m',
    send_at: '2000-01-01T00:00:00.000Z',
    template_data: '{}',
  });

  const pending = db.getPendingMessages();
  assert.ok(pending.some((message) => message.id === 'msg-1'));

  db.markMessageSent('msg-1');
  const after = db.getPendingMessages();
  assert.ok(!after.some((message) => message.id === 'msg-1'));
});

test('booking confirmation cancels remaining reminders', () => {
  db.scheduleMessage({
    id: 'msg-2',
    booking_id: 'booking-1',
    tenant_id: 'tenant-1',
    phone: '15550001111',
    message_type: 'reengagement_day3',
    send_at: '2000-01-01T00:00:00.000Z',
    template_data: '{}',
  });

  db.cancelMessagesForBooking('booking-1');
  const pending = db.getPendingMessages();
  assert.ok(!pending.some((message) => message.id === 'msg-2'));
});
