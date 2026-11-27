const Razorpay = require('razorpay');
const config = require('../config');

/**
 * Create a Razorpay instance for a tenant (or use env-level keys)
 */
function createRazorpayInstance(tenant = null) {
  return new Razorpay({
    key_id: tenant?.razorpay_key_id || config.razorpay.keyId,
    key_secret: tenant?.razorpay_key_secret || config.razorpay.keySecret,
  });
}

/**
 * Create a Razorpay Payment Link
 * Returns { id, short_url }
 */
async function createPaymentLink(bookingId, amount, customerPhone, customerName, description, tenant = null) {
  const rz = createRazorpayInstance(tenant);
  const currency = tenant?.booking_currency || config.booking.currency;
  const businessName = tenant?.business_name || config.booking.businessName;

  const payload = {
    amount: Math.round(amount * 100), // Razorpay expects the smallest currency unit
    currency,
    description: description || `Booking with ${businessName}`,
    reference_id: bookingId,
    customer: {
      contact: `+${customerPhone}`,
      name: customerName || 'Customer',
    },
    notify: {
      sms: false,
      email: false,
      whatsapp: false, // We send our own WhatsApp message
    },
    reminder_enable: false,
    callback_url: `${config.baseUrl}/payment-success`,
    callback_method: 'get',
    notes: {
      booking_id: bookingId,
      tenant_id: tenant?.id || 'default',
    },
  };

  const link = await rz.paymentLink.create(payload);

  return {
    id: link.id,
    short_url: link.short_url,
    amount: link.amount / 100,
    status: link.status,
  };
}

module.exports = {
  createPaymentLink,
};
