process.env.DB_PATH = ':memory:';
process.env.ADMIN_TOKEN = 'test-admin-token';
process.env.WHATSAPP_VERIFY_TOKEN = 'test-verify-token';
process.env.WHATSAPP_APP_SECRET = 'test-app-secret';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const request = require('supertest');
const app = require('../app');

const ADMIN = 'test-admin-token';

test('health check reports the service is running', async () => {
  const res = await request(app).get('/');
  assert.equal(res.status, 200);
  assert.equal(res.body.name, 'WhatsApp Booking Flow');
  assert.equal(res.body.status, 'running');
});

test('webhook verification echoes the challenge for the right token', async () => {
  const res = await request(app)
    .get('/webhook')
    .query({ 'hub.mode': 'subscribe', 'hub.verify_token': 'test-verify-token', 'hub.challenge': 'abc123' });

  assert.equal(res.status, 200);
  assert.equal(res.text, 'abc123');
});

test('webhook verification rejects a wrong token', async () => {
  const res = await request(app)
    .get('/webhook')
    .query({ 'hub.mode': 'subscribe', 'hub.verify_token': 'nope', 'hub.challenge': 'abc123' });

  assert.equal(res.status, 403);
});

test('dashboard API rejects requests without the admin token', async () => {
  const res = await request(app).get('/api/industries');
  assert.equal(res.status, 401);
});

test('dashboard API rejects a wrong admin token', async () => {
  const res = await request(app).get('/api/industries').set('x-admin-token', 'wrong');
  assert.equal(res.status, 401);
});

test('dashboard API returns industry presets with the admin token', async () => {
  const res = await request(app).get('/api/industries').set('x-admin-token', ADMIN);
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body));
  assert.ok(res.body.length >= 5);
  assert.ok(res.body.every((preset) => preset.id && preset.label && Array.isArray(preset.formQuestions)));
});

test('a tenant can be saved and read back through the API', async () => {
  const payload = {
    business_name: 'Harbour Studio',
    industry: 'salon',
    city: 'Halifax',
    booking_amount: 30,
    booking_currency: 'CAD',
  };

  const created = await request(app)
    .post('/api/tenant')
    .set('x-admin-token', ADMIN)
    .send(payload);

  assert.equal(created.status, 200);
  assert.equal(created.body.success, true);
  assert.ok(created.body.id);

  const fetched = await request(app)
    .get(`/api/tenant/${created.body.id}`)
    .set('x-admin-token', ADMIN);

  assert.equal(fetched.status, 200);
  assert.equal(fetched.body.business_name, 'Harbour Studio');
  assert.equal(fetched.body.industry, 'salon');
  assert.equal(fetched.body.booking_currency, 'CAD');
});

test('Meta webhook rejects an unsigned payload when an app secret is configured', async () => {
  const res = await request(app)
    .post('/webhook')
    .send({ entry: [{ changes: [{ value: {} }] }] });

  assert.equal(res.status, 401);
});

test('Meta webhook accepts a correctly signed payload', async () => {
  const body = JSON.stringify({ entry: [{ changes: [{ value: {} }] }] });
  const signature = crypto
    .createHmac('sha256', 'test-app-secret')
    .update(body)
    .digest('hex');

  const res = await request(app)
    .post('/webhook')
    .set('content-type', 'application/json')
    .set('x-hub-signature-256', `sha256=${signature}`)
    .send(body);

  assert.equal(res.status, 200);
});

test('Razorpay webhook rejects an invalid signature', async () => {
  const res = await request(app)
    .post('/razorpay-webhook')
    .set('content-type', 'application/json')
    .set('x-razorpay-signature', 'deadbeef')
    .send({ event: 'payment_link.paid', payload: {} });

  assert.equal(res.status, 400);
});
