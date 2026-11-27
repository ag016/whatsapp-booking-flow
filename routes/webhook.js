const express = require('express');
const { v4: uuid } = require('uuid');
const config = require('../config');
const db = require('../db');
const wa = require('../services/whatsapp');
const razorpayService = require('../services/razorpay');
const sheets = require('../services/google-sheets');
const scheduler = require('../services/scheduler');
const { getIndustryPreset, buildGreeting } = require('../config/industry-presets');
const { formatMoney } = require('../utils/money');
const { verifyMetaSignature } = require('../utils/signature');

const router = express.Router();

// ─── Webhook verification (GET) ──────────────────────────────
router.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === config.wa.verifyToken) {
    console.log('[Webhook] Verified successfully');
    return res.status(200).send(challenge);
  }

  console.warn('[Webhook] Verification failed');
  res.sendStatus(403);
});

// ─── Webhook receiver (POST) ─────────────────────────────────
router.post('/webhook', async (req, res) => {
  const body = req.body || {};
  const phoneNumberId = body?.entry?.[0]?.changes?.[0]?.value?.metadata?.phone_number_id;

  // Resolve the tenant first so we can use its app secret when present.
  const tenant = phoneNumberId ? db.getTenantByPhone(phoneNumberId) : null;
  const appSecret = tenant?.wa_app_secret || config.wa.appSecret;

  if (appSecret) {
    const signature = req.headers['x-hub-signature-256'];
    if (!verifyMetaSignature(req.rawBody, signature, appSecret)) {
      console.warn('[Webhook] Rejected request with invalid signature');
      return res.sendStatus(401);
    }
  } else {
    console.warn('[Webhook] No app secret configured — signature verification skipped');
  }

  // Acknowledge quickly so Meta does not retry while we work.
  res.sendStatus(200);

  try {
    if (!body?.entry?.[0]?.changes?.[0]?.value) return;

    const value = body.entry[0].changes[0].value;
    const resolvedTenant = tenant || {
      id: 'default',
      business_name: config.booking.businessName,
      industry: 'aesthetic',
      wa_token: config.wa.accessToken,
      phone_number_id: config.wa.phoneNumberId,
      flow_id: config.wa.flowId,
      booking_amount: config.booking.amount,
      booking_currency: config.booking.currency,
    };

    if (value.messages && value.messages.length > 0) {
      for (const message of value.messages) {
        await handleMessage(message, value, resolvedTenant);
      }
    }
  } catch (err) {
    console.error('[Webhook] Error:', err.message);
  }
});

// ─── Message handler ─────────────────────────────────────────
async function handleMessage(message, value, tenant) {
  const phone = message.from;
  const messageId = message.id;
  const referral = value.messages?.[0]?.referral; // click-to-WhatsApp ad referral

  await wa.markAsRead(messageId, tenant);

  // Flow completion
  if (message.type === 'interactive' && message.interactive?.type === 'nfm_reply') {
    const flowResponse = message.interactive.nfm_reply?.response_json;
    if (flowResponse) {
      await handleFlowCompletion(phone, JSON.parse(flowResponse), tenant);
      return;
    }
  }

  // Button reply
  if (message.type === 'interactive' && message.interactive?.type === 'button_reply') {
    const buttonId = message.interactive.button_reply.id;
    if (buttonId === 'btn_book') {
      await sendBookingFlow(phone, tenant);
      return;
    }
  }

  // Text message
  if (message.type === 'text') {
    const text = message.text.body.trim().toLowerCase();
    if (text === 'book' || text === 'book now' || text === 'rebook') {
      await sendBookingFlow(phone, tenant);
      return;
    }
    await sendGreeting(phone, tenant, referral);
    return;
  }

  await sendGreeting(phone, tenant, referral);
}

// ─── Greeting ────────────────────────────────────────────────
async function sendGreeting(phone, tenant, referral = null) {
  let greeting = buildGreeting(tenant);

  if (referral) {
    const preset = getIndustryPreset(tenant.industry);
    const businessName = tenant.business_name || config.booking.businessName;
    const money = formatMoney(
      tenant.booking_amount || preset.defaultAmount,
      tenant.booking_currency || config.booking.currency
    );
    greeting = `Hey there! 🎯 Thanks for clicking!\n\nWelcome to ${businessName} ${preset.emoji}\n\nReady to book? It takes just a minute — tap below.\n\n💰 Your ${money} deposit is fully refundable when you show up.`;
  }

  await wa.sendButtonMessage(phone, greeting, [
    { id: 'btn_book', title: '📅 Book your slot' },
  ], tenant);
}

// ─── Booking Flow ────────────────────────────────────────────
async function sendBookingFlow(phone, tenant) {
  const existingData = db.hasExistingFormData(phone, tenant.id || 'default');

  if (existingData) {
    const flowToken = `returning_${existingData.id}_${Date.now()}`;
    await wa.sendReturningFlowMessage(phone, flowToken, existingData.customer_name || 'there', tenant);
  } else {
    const flowToken = `new_${phone}_${Date.now()}`;
    await wa.sendFlowMessage(
      phone,
      tenant.flow_id || config.wa.flowId,
      flowToken,
      '📅 Book your appointment',
      "Let's get you booked. Fill in a few details, pick a date and time, and you're set.",
      'Start booking',
      tenant
    );
  }
}

// ─── Flow completion ─────────────────────────────────────────
async function handleFlowCompletion(phone, flowData, tenant) {
  console.log('[Flow] Completed by', phone);

  const tenantId = tenant.id || 'default';
  const isReturning = flowData.is_returning === true || flowData.is_returning === 'true';

  let customerName = flowData.customer_name || flowData.name || '';
  let formData = {};

  if (isReturning) {
    const existing = db.hasExistingFormData(phone, tenantId);
    if (existing) {
      customerName = existing.customer_name || customerName;
      formData = JSON.parse(existing.form_data || '{}');
    }
  } else {
    formData = { ...flowData };
    delete formData.selected_date;
    delete formData.selected_time;
    delete formData.is_returning;
    delete formData.flow_token;
  }

  const bookingId = uuid();
  const booking = {
    id: bookingId,
    tenant_id: tenantId,
    customer_phone: phone,
    customer_name: customerName,
    form_data: JSON.stringify(formData),
    selected_date: flowData.selected_date || null,
    selected_time: flowData.selected_time || null,
    payment_status: 'pending',
    booking_status: 'draft',
    is_returning: isReturning ? 1 : 0,
  };

  db.createBooking(booking);

  if (!isReturning) {
    try {
      await sheets.appendRow({
        timestamp: new Date().toISOString(),
        phone,
        name: customerName,
        ...formData,
        selected_date: flowData.selected_date,
        selected_time: flowData.selected_time,
      }, tenant);
    } catch (err) {
      console.error('[Sheets] Error:', err.message);
    }
  }

  try {
    const amount = tenant.booking_amount || config.booking.amount;
    const businessName = tenant.business_name || config.booking.businessName;
    const paymentLink = await razorpayService.createPaymentLink(
      bookingId,
      amount,
      phone,
      customerName,
      `Refundable deposit — ${businessName}`,
      tenant
    );

    db.updateBookingPayment(bookingId, {
      payment_status: 'link_sent',
      payment_link_id: paymentLink.id,
      payment_link_url: paymentLink.short_url,
      booking_status: 'draft',
    });

    await wa.sendPaymentLink(
      phone,
      paymentLink.short_url,
      amount,
      tenant.booking_currency || config.booking.currency,
      tenant
    );

    booking.payment_link_url = paymentLink.short_url;
    scheduler.schedulePaymentReminders(booking, tenant);
    scheduler.scheduleReengagement(booking, tenant);
  } catch (err) {
    console.error('[Payment] Error creating link:', err.message);
    await wa.sendMessage(
      phone,
      `Your details are saved. We'll send the deposit link shortly — it's fully refundable when you attend. Reply here if you need anything.`,
      tenant
    );
  }
}

module.exports = router;
