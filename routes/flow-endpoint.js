const express = require('express');
const crypto = require('crypto');
const config = require('../config');
const db = require('../db');
const gcal = require('../services/google-calendar');
const { getIndustryPreset } = require('../config/industry-presets');
const { formatMoney } = require('../utils/money');

const router = express.Router();

/**
 * WhatsApp Flow data endpoint.
 *
 * Meta encrypts the payload with AES-GCM using a key it encrypts to your RSA
 * public key. Responses use the same AES key with a bit-flipped IV.
 *
 * Docs: https://developers.facebook.com/docs/whatsapp/flows/guides/implementingyourflowendpoint
 */
router.post('/flow-endpoint', async (req, res) => {
  try {
    const { encrypted_aes_key, encrypted_flow_data, initial_vector } = req.body;
    const privateKey = config.wa.flowPrivateKey;
    const passphrase = config.wa.flowPassphrase;

    const decryptedAesKey = crypto.privateDecrypt(
      {
        key: privateKey,
        padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
        oaepHash: 'sha256',
        passphrase,
      },
      Buffer.from(encrypted_aes_key, 'base64')
    );

    const flowDataBuffer = Buffer.from(encrypted_flow_data, 'base64');
    const iv = Buffer.from(initial_vector, 'base64');

    const authTag = flowDataBuffer.slice(-16);
    const encryptedData = flowDataBuffer.slice(0, -16);

    const decipher = crypto.createDecipheriv('aes-128-gcm', decryptedAesKey, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encryptedData, null, 'utf8');
    decrypted += decipher.final('utf8');

    const flowData = JSON.parse(decrypted);
    const { action, screen, data, flow_token } = flowData;

    let responseData;
    if (action === 'ping') {
      responseData = { data: { status: 'active' } };
    } else if (action === 'INIT') {
      responseData = await handleInit(data, flow_token);
    } else if (action === 'data_exchange') {
      responseData = await handleDataExchange(screen, data, flow_token);
    } else if (action === 'BACK') {
      responseData = await handleBack(screen, data, flow_token);
    } else {
      responseData = { data: { error: 'Unknown action' } };
    }

    const responseJson = JSON.stringify(responseData);
    const flippedIv = Buffer.from(iv.map((b) => ~b & 0xff));

    const cipher = crypto.createCipheriv('aes-128-gcm', decryptedAesKey, flippedIv);
    let encrypted = cipher.update(responseJson, 'utf8');
    encrypted = Buffer.concat([encrypted, cipher.final(), cipher.getAuthTag()]);

    res.send(encrypted.toString('base64'));
  } catch (err) {
    console.error('[FlowEndpoint] Error:', err.message);
    res.sendStatus(500);
  }
});

// ─── INIT: Flow is opening ───────────────────────────────────
async function handleInit(data, flowToken) {
  const isReturning = data?.is_returning === true;

  if (isReturning) {
    const dates = await getAvailableDatesForFlow(flowToken);
    return {
      screen: 'SELECT_DATE',
      data: { is_returning: true, available_dates: dates },
    };
  }

  return { screen: 'WELCOME', data: {} };
}

// ─── Data exchange: screen transitions ───────────────────────
async function handleDataExchange(screen, data, flowToken) {
  const tenant = resolveTenantFromToken(flowToken);

  switch (screen) {
    case 'WELCOME': {
      const industry = tenant?.industry || 'aesthetic';
      const preset = getIndustryPreset(industry);
      return {
        screen: 'YOUR_DETAILS',
        data: {
          form_questions: preset.formQuestions,
          industry_label: preset.label,
        },
      };
    }

    case 'YOUR_DETAILS': {
      const dates = await getAvailableDatesForFlow(flowToken, tenant);
      return {
        screen: 'SELECT_DATE',
        data: {
          available_dates: dates,
          customer_name: data.customer_name || '',
        },
      };
    }

    case 'SELECT_DATE': {
      const slots = await getAvailableTimeSlotsForFlow(data.selected_date, tenant);
      return {
        screen: 'SELECT_TIME',
        data: {
          selected_date: data.selected_date,
          selected_date_label: data.selected_date_label || data.selected_date,
          available_times: slots,
        },
      };
    }

    case 'SELECT_TIME': {
      const amount = tenant?.booking_amount || config.booking.amount;
      const currency = tenant?.booking_currency || config.booking.currency;
      const money = formatMoney(amount, currency);
      return {
        screen: 'CONFIRM',
        data: {
          ...data,
          booking_amount: money,
          deposit_note: `Fully refundable deposit of ${money}. Refunded when you attend.`,
          business_name: tenant?.business_name || config.booking.businessName,
        },
      };
    }

    case 'CONFIRM': {
      return {
        screen: 'SUCCESS',
        data: {
          extension_message_response: {
            params: { flow_token: flowToken, ...data },
          },
        },
      };
    }

    default:
      return { screen: 'WELCOME', data: {} };
  }
}

// ─── BACK navigation ─────────────────────────────────────────
async function handleBack(screen, data, flowToken) {
  const order = ['WELCOME', 'YOUR_DETAILS', 'SELECT_DATE', 'SELECT_TIME', 'CONFIRM'];
  const index = order.indexOf(screen);
  const previous = index > 0 ? order[index - 1] : 'WELCOME';

  if (previous === 'SELECT_DATE') {
    const tenant = resolveTenantFromToken(flowToken);
    const dates = await getAvailableDatesForFlow(flowToken, tenant);
    return { screen: previous, data: { ...data, available_dates: dates } };
  }

  return { screen: previous, data };
}

// ─── Helpers ─────────────────────────────────────────────────

function resolveTenantFromToken(flowToken) {
  // Tokens look like "new_{phone}_{ts}" or "returning_{bookingId}_{ts}".
  if (flowToken && flowToken.startsWith('returning_')) {
    const bookingId = flowToken.split('_')[1];
    const booking = db.getBooking(bookingId);
    if (booking) return db.getTenant(booking.tenant_id);
  }
  return null;
}

async function getAvailableDatesForFlow(flowToken, tenant = null) {
  try {
    const dates = await gcal.getAvailableDates(tenant, 3);
    return dates.map((d) => ({ id: d.id, title: d.title, description: d.description }));
  } catch (err) {
    console.error('[FlowEndpoint] Calendar error:', err.message);
    const fallback = [];
    const date = new Date();
    date.setDate(date.getDate() + 1);
    while (fallback.length < 3) {
      if (date.getDay() !== 0 && date.getDay() !== 6) {
        const dateStr = date.toISOString().split('T')[0];
        const label = date.toLocaleDateString('en-US', {
          weekday: 'long', month: 'short', day: 'numeric',
        });
        fallback.push({ id: dateStr, title: label, description: 'Available' });
      }
      date.setDate(date.getDate() + 1);
    }
    return fallback;
  }
}

async function getAvailableTimeSlotsForFlow(selectedDate, tenant = null) {
  try {
    const slots = await gcal.getAvailableSlots(selectedDate, tenant);
    return slots.map((s) => ({ id: s.id, title: s.title }));
  } catch (err) {
    console.error('[FlowEndpoint] Slots error:', err.message);
    const startHour = tenant?.start_hour ?? config.booking.startHour;
    const endHour = tenant?.end_hour ?? config.booking.endHour;
    const duration = tenant?.slot_duration || config.booking.slotDuration;
    const fallback = [];
    for (let hour = startHour; hour < endHour; hour++) {
      for (let minute = 0; minute < 60; minute += duration) {
        const time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
        const label = new Date(`2000-01-01T${time}`).toLocaleTimeString('en-US', {
          hour: '2-digit', minute: '2-digit', hour12: true,
        });
        fallback.push({ id: time, title: label });
      }
    }
    return fallback;
  }
}

module.exports = router;
