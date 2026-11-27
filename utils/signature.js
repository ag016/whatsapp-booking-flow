const crypto = require('crypto');

/**
 * Compare two signature strings without leaking length or content through
 * timing. Returns false on any malformed input.
 */
function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verify a Meta (WhatsApp) webhook signature.
 *
 * Meta sends `X-Hub-Signature-256: sha256=<hex>` computed over the raw request
 * body using the app secret.
 */
function verifyMetaSignature(rawBody, signatureHeader, appSecret) {
  if (!appSecret || !rawBody || !signatureHeader) return false;
  const [scheme, provided] = String(signatureHeader).split('=');
  if (scheme !== 'sha256' || !provided) return false;
  const expected = crypto
    .createHmac('sha256', appSecret)
    .update(rawBody)
    .digest('hex');
  return safeEqual(expected, provided);
}

/**
 * Verify a Razorpay webhook signature (hex HMAC-SHA256 of the raw body).
 */
function verifyRazorpaySignature(rawBody, signatureHeader, webhookSecret) {
  if (!webhookSecret || !rawBody || !signatureHeader) return false;
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');
  return safeEqual(expected, String(signatureHeader));
}

module.exports = { safeEqual, verifyMetaSignature, verifyRazorpaySignature };
