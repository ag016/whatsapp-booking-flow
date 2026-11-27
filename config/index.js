require('dotenv').config();

const crypto = require('crypto');

const port = process.env.PORT || 3000;

const config = {
  port,
  baseUrl: process.env.BASE_URL || `http://localhost:${port}`,

  // WhatsApp Cloud API
  wa: {
    verifyToken: process.env.WHATSAPP_VERIFY_TOKEN || 'change-me-verify-token',
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
    wabaId: process.env.WHATSAPP_WABA_ID,
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN,
    appSecret: process.env.WHATSAPP_APP_SECRET,
    apiVersion: process.env.WHATSAPP_API_VERSION || 'v21.0',
    flowId: process.env.WHATSAPP_FLOW_ID,
    flowPrivateKey: process.env.WHATSAPP_FLOW_PRIVATE_KEY,
    flowPassphrase: process.env.WHATSAPP_FLOW_PASSPHRASE || '',
  },

  // Google Calendar and Sheets
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    redirectUri: process.env.GOOGLE_REDIRECT_URI,
    sheetId: process.env.GOOGLE_SHEET_ID,
    calendarId: process.env.GOOGLE_CALENDAR_ID || 'primary',
  },

  // Razorpay
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID,
    keySecret: process.env.RAZORPAY_KEY_SECRET,
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET,
  },

  // Booking defaults — every value is per-tenant overridable in the dashboard
  booking: {
    amount: parseInt(process.env.BOOKING_AMOUNT || '50', 10),
    currency: process.env.BOOKING_CURRENCY || 'USD',
    businessName: process.env.BUSINESS_NAME || 'Your Business',
    businessPhone: process.env.BUSINESS_PHONE || '',
    slotDuration: parseInt(process.env.SLOT_DURATION_MINUTES || '30', 10),
    startHour: parseInt(process.env.BUSINESS_START_HOUR || '9', 10),
    endHour: parseInt(process.env.BUSINESS_END_HOUR || '18', 10),
  },

  branding: {
    footer: process.env.BRANDING_FOOTER || 'Powered by WhatsApp Booking Flow',
  },

  /*
   * The dashboard can read customer phone numbers and write tenant credentials,
   * so it is protected by a token. Set ADMIN_TOKEN to a long random value in any
   * shared deployment. When it is unset, a random token is generated at boot and
   * printed once to the console — convenient locally, still not open to the world.
   */
  adminToken: process.env.ADMIN_TOKEN || crypto.randomBytes(24).toString('hex'),
  adminTokenGenerated: !process.env.ADMIN_TOKEN,
};

module.exports = config;
