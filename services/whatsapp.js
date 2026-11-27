const axios = require('axios');
const config = require('../config');
const { formatMoney } = require('../utils/money');

const API_BASE = `https://graph.facebook.com/${config.wa.apiVersion}`;

function getHeaders(tenant) {
  const token = tenant?.wa_token || config.wa.accessToken;
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

function getPhoneNumberId(tenant) {
  return tenant?.phone_number_id || config.wa.phoneNumberId;
}

/**
 * Send a simple text message.
 */
async function sendMessage(phone, text, tenant = null) {
  const url = `${API_BASE}/${getPhoneNumberId(tenant)}/messages`;
  const res = await axios.post(url, {
    messaging_product: 'whatsapp',
    to: phone,
    type: 'text',
    text: { body: text },
  }, { headers: getHeaders(tenant) });
  return res.data;
}

/**
 * Send an interactive button message (for example a "Book" call to action).
 */
async function sendButtonMessage(phone, bodyText, buttons, tenant = null) {
  const url = `${API_BASE}/${getPhoneNumberId(tenant)}/messages`;
  const payload = {
    messaging_product: 'whatsapp',
    to: phone,
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: bodyText },
      action: {
        buttons: buttons.map((btn, i) => ({
          type: 'reply',
          reply: { id: btn.id || `btn_${i}`, title: btn.title },
        })),
      },
    },
  };
  const res = await axios.post(url, payload, { headers: getHeaders(tenant) });
  return res.data;
}

/**
 * Send a WhatsApp Flow message (launches the Flow inside the chat).
 */
async function sendFlowMessage(phone, flowId, flowToken, headerText, bodyText, ctaText, tenant = null) {
  const url = `${API_BASE}/${getPhoneNumberId(tenant)}/messages`;
  const fId = flowId || tenant?.flow_id || config.wa.flowId;

  const payload = {
    messaging_product: 'whatsapp',
    to: phone,
    type: 'interactive',
    interactive: {
      type: 'flow',
      header: { type: 'text', text: headerText },
      body: { text: bodyText },
      footer: { text: config.branding.footer },
      action: {
        name: 'flow',
        parameters: {
          flow_message_version: '3',
          flow_id: fId,
          flow_token: flowToken,
          flow_cta: ctaText,
          mode: 'published',
          flow_action: 'navigate',
          flow_action_payload: {
            screen: 'WELCOME',
            data: {},
          },
        },
      },
    },
  };
  const res = await axios.post(url, payload, { headers: getHeaders(tenant) });
  return res.data;
}

/**
 * Send a Flow to a returning customer, skipping the intake questions.
 */
async function sendReturningFlowMessage(phone, flowToken, customerName, tenant = null) {
  const url = `${API_BASE}/${getPhoneNumberId(tenant)}/messages`;
  const fId = tenant?.flow_id || config.wa.flowId;

  const payload = {
    messaging_product: 'whatsapp',
    to: phone,
    type: 'interactive',
    interactive: {
      type: 'flow',
      header: { type: 'text', text: '📅 Book again' },
      body: { text: `Welcome back, ${customerName}! Pick a new date and time and you're set.` },
      footer: { text: config.branding.footer },
      action: {
        name: 'flow',
        parameters: {
          flow_message_version: '3',
          flow_id: fId,
          flow_token: flowToken,
          flow_cta: 'Select date & time',
          mode: 'published',
          flow_action: 'navigate',
          flow_action_payload: {
            screen: 'SELECT_DATE',
            data: { is_returning: true },
          },
        },
      },
    },
  };
  const res = await axios.post(url, payload, { headers: getHeaders(tenant) });
  return res.data;
}

/**
 * Send a template message (required outside the 24-hour customer service window).
 */
async function sendTemplate(phone, templateName, languageCode, components, tenant = null) {
  const url = `${API_BASE}/${getPhoneNumberId(tenant)}/messages`;
  const payload = {
    messaging_product: 'whatsapp',
    to: phone,
    type: 'template',
    template: {
      name: templateName,
      language: { code: languageCode || 'en' },
      components: components || [],
    },
  };
  const res = await axios.post(url, payload, { headers: getHeaders(tenant) });
  return res.data;
}

/**
 * Send the refundable deposit payment link.
 */
async function sendPaymentLink(phone, paymentUrl, amount, currency, tenant = null) {
  const url = `${API_BASE}/${getPhoneNumberId(tenant)}/messages`;
  const businessName = tenant?.business_name || config.booking.businessName;
  const money = formatMoney(amount, currency || tenant?.booking_currency || config.booking.currency);

  const payload = {
    messaging_product: 'whatsapp',
    to: phone,
    type: 'interactive',
    interactive: {
      type: 'cta_url',
      header: { type: 'text', text: '🔒 Confirm your appointment' },
      body: {
        text: `Your appointment with ${businessName} is almost locked in.\n\n💰 Refundable deposit: ${money}\n\n✅ Attend → deposit refunded in full\n❌ No-show → deposit forfeited\n\nTap below to secure your slot.`,
      },
      footer: { text: 'Secure payment via Razorpay' },
      action: {
        name: 'cta_url',
        parameters: {
          display_text: `Pay ${money} deposit`,
          url: paymentUrl,
        },
      },
    },
  };
  const res = await axios.post(url, payload, { headers: getHeaders(tenant) });
  return res.data;
}

/**
 * Mark an inbound message as read. Failure here is non-critical.
 */
async function markAsRead(messageId, tenant = null) {
  const url = `${API_BASE}/${getPhoneNumberId(tenant)}/messages`;
  try {
    await axios.post(url, {
      messaging_product: 'whatsapp',
      status: 'read',
      message_id: messageId,
    }, { headers: getHeaders(tenant) });
  } catch (err) {
    // Swallow: a read receipt failure should not break message handling.
  }
}

module.exports = {
  sendMessage,
  sendButtonMessage,
  sendFlowMessage,
  sendReturningFlowMessage,
  sendTemplate,
  sendPaymentLink,
  markAsRead,
};
