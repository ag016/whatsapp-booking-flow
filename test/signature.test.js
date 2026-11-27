const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const {
  verifyMetaSignature,
  verifyRazorpaySignature,
  safeEqual,
} = require('../utils/signature');

const SECRET = 'test-secret';
const BODY = Buffer.from(JSON.stringify({ hello: 'world' }));

function sign(secret, body) {
  return crypto.createHmac('sha256', secret).update(body).digest('hex');
}

test('accepts a correctly signed Meta payload', () => {
  const header = `sha256=${sign(SECRET, BODY)}`;
  assert.equal(verifyMetaSignature(BODY, header, SECRET), true);
});

test('rejects a Meta payload signed with another secret', () => {
  const header = `sha256=${sign('wrong', BODY)}`;
  assert.equal(verifyMetaSignature(BODY, header, SECRET), false);
});

test('rejects malformed or missing Meta headers', () => {
  assert.equal(verifyMetaSignature(BODY, undefined, SECRET), false);
  assert.equal(verifyMetaSignature(BODY, 'sha1=abc', SECRET), false);
  assert.equal(verifyMetaSignature(BODY, 'sha256=', SECRET), false);
  assert.equal(verifyMetaSignature(BODY, `sha256=${sign(SECRET, BODY)}`, ''), false);
});

test('accepts a correctly signed Razorpay payload', () => {
  assert.equal(verifyRazorpaySignature(BODY, sign(SECRET, BODY), SECRET), true);
  assert.equal(verifyRazorpaySignature(BODY, sign(SECRET, BODY), 'other'), false);
});

test('safeEqual never throws on odd input', () => {
  assert.equal(safeEqual('a', 'a'), true);
  assert.equal(safeEqual('a', 'b'), false);
  assert.equal(safeEqual('a', null), false);
  assert.equal(safeEqual('longer', 'short'), false);
});
