const cron = require('node-cron');
const { v4: uuid } = require('uuid');
const db = require('../db');
const wa = require('./whatsapp');
const { formatMoney } = require('../utils/money');

/**
 * Schedule deposit reminders for a booking that is not paid yet.
 */
function schedulePaymentReminders(booking, tenant) {
  const now = new Date();
  const reminders = [
    { type: 'payment_reminder_5m', offsetMs: 5 * 60 * 1000 },
    { type: 'payment_reminder_2h', offsetMs: 2 * 60 * 60 * 1000 },
    { type: 'payment_reminder_23h', offsetMs: 23 * 60 * 60 * 1000 },
  ];

  for (const reminder of reminders) {
    db.scheduleMessage({
      id: uuid(),
      booking_id: booking.id,
      tenant_id: tenant.id || 'default',
      phone: booking.customer_phone,
      message_type: reminder.type,
      send_at: new Date(now.getTime() + reminder.offsetMs).toISOString(),
      template_data: JSON.stringify({
        customer_name: booking.customer_name,
        business_name: tenant.business_name,
        payment_url: booking.payment_link_url,
        amount: tenant.booking_amount || 50,
        currency: tenant.booking_currency || 'USD',
      }),
    });
  }
}

/**
 * Schedule reminders for a confirmed booking.
 */
function scheduleBookingReminders(booking, tenant) {
  const bookingDateTime = new Date(`${booking.selected_date}T${booking.selected_time}:00`);
  const reminders = [
    { type: 'booking_reminder_day_before', time: new Date(bookingDateTime.getTime() - 24 * 60 * 60 * 1000) },
    { type: 'booking_reminder_morning', time: new Date(`${booking.selected_date}T08:00:00`) },
    { type: 'booking_reminder_1h', time: new Date(bookingDateTime.getTime() - 60 * 60 * 1000) },
  ];

  const now = new Date();
  for (const reminder of reminders) {
    if (reminder.time > now) {
      db.scheduleMessage({
        id: uuid(),
        booking_id: booking.id,
        tenant_id: tenant.id || 'default',
        phone: booking.customer_phone,
        message_type: reminder.type,
        send_at: reminder.time.toISOString(),
        template_data: JSON.stringify({
          customer_name: booking.customer_name,
          business_name: tenant.business_name,
          selected_date: booking.selected_date,
          selected_time: booking.selected_time,
          amount: tenant.booking_amount || 50,
          currency: tenant.booking_currency || 'USD',
        }),
      });
    }
  }
}

/**
 * Schedule re-engagement messages for customers who never paid.
 */
function scheduleReengagement(booking, tenant) {
  const now = new Date();
  const intervals = [
    { type: 'reengagement_day3', offsetDays: 3 },
    { type: 'reengagement_day7', offsetDays: 7 },
    { type: 'reengagement_weekly', offsetDays: 14 },
    { type: 'reengagement_weekly', offsetDays: 21 },
    { type: 'reengagement_weekly', offsetDays: 28 },
    { type: 'reengagement_weekly', offsetDays: 35 },
    { type: 'reengagement_monthly', offsetDays: 60 },
    { type: 'reengagement_monthly', offsetDays: 90 },
    { type: 'reengagement_monthly', offsetDays: 120 },
  ];

  for (const interval of intervals) {
    const sendAt = new Date(now.getTime() + interval.offsetDays * 24 * 60 * 60 * 1000);
    sendAt.setHours(10, 0, 0, 0);

    db.scheduleMessage({
      id: uuid(),
      booking_id: booking.id,
      tenant_id: tenant.id || 'default',
      phone: booking.customer_phone,
      message_type: interval.type,
      send_at: sendAt.toISOString(),
      template_data: JSON.stringify({
        customer_name: booking.customer_name,
        business_name: tenant.business_name,
        amount: tenant.booking_amount || 50,
        currency: tenant.booking_currency || 'USD',
      }),
    });
  }
}

/**
 * Build the text for a scheduled message. Kept deliberately plain so it reads
 * like a person wrote it.
 */
function buildMessageText(msg) {
  const data = JSON.parse(msg.template_data || '{}');
  const name = msg.customer_name || data.customer_name || 'there';
  const business = msg.business_name || data.business_name || 'us';
  const currency = data.currency || msg.booking_currency || 'USD';
  const money = formatMoney(data.amount || msg.booking_amount || 50, currency);

  const messages = {
    payment_reminder_5m:
      `Hey ${name}! 👋\n\nYou were just about to confirm your appointment with ${business}.\n\n💰 A ${money} refundable deposit holds your slot — you get it back when you show up.\n\n🔒 Confirm here: ${data.payment_url}\n\n⏳ Your preferred time won't last long.`,

    payment_reminder_2h:
      `Hi ${name}, just a heads up — your appointment slot with ${business} is still reserved but unconfirmed.\n\n💰 Pay the ${money} refundable deposit to lock it in. It's refunded when you attend.\n\n🔒 Confirm now: ${data.payment_url}\n\nQuestions? Just reply here.`,

    payment_reminder_23h:
      `${name}, last chance! ⚡\n\nYour slot with ${business} will be released soon.\n\n💰 It's a ${money} deposit, refunded in full when you attend.\n\n🔒 Secure your slot: ${data.payment_url}\n\nReply here if you need help.`,

    booking_reminder_day_before:
      `Hi ${name}! 📅\n\nA reminder — your appointment with ${business} is tomorrow at ${data.selected_time}.\n\n✅ Your ${money} deposit is refunded when you check in.\n\nSee you there! 🎉`,

    booking_reminder_morning:
      `Good morning, ${name}! ☀️\n\nYour appointment with ${business} is today at ${data.selected_time}.\n\n✅ Your deposit is refunded on arrival. See you soon!`,

    booking_reminder_1h:
      `${name}, your appointment with ${business} is in one hour! ⏰\n\nTime: ${data.selected_time}\n\n✅ Deposit refunded at check-in. See you shortly! 👋`,

    reengagement_day3:
      `Hi ${name} 👋\n\nWe noticed you started booking with ${business} but didn't confirm.\n\nNo worries — your slot is a ${money} refundable deposit away. You get it back when you show up.\n\nTap below to pick a new time. No form needed. 🎯`,

    reengagement_day7:
      `Hey ${name}! It's been a week since you looked at ${business}.\n\nNew slots have opened up this week. Book in under a minute: pick a time, pay a small refundable deposit, done.\n\nReply "BOOK" to get started! 📅`,

    reengagement_weekly:
      `${name}, ${business} has fresh availability! 🌟\n\nSecure your spot with a fully refundable deposit — attend and it's returned to you.\n\nReply "BOOK" to schedule! 🚀`,

    reengagement_monthly:
      `Hi ${name}! It's been a while. 😊\n\n${business} has new appointment slots available. Your details are saved — just pick a date and confirm.\n\n💰 Your deposit is always refunded if you attend.\n\nReply "BOOK" to schedule! 📆`,
  };

  return messages[msg.message_type] || `Hi ${name}, don't forget to book your appointment with ${business}.`;
}

/**
 * Send every scheduled message that is due.
 */
async function processScheduledMessages() {
  const pending = db.getPendingMessages();
  if (pending.length === 0) return;

  console.log(`[Scheduler] Processing ${pending.length} pending message(s)...`);

  for (const msg of pending) {
    try {
      const booking = db.getBooking(msg.booking_id);
      const isPaymentReminder = msg.message_type.startsWith('payment_reminder');
      const isReengagement = msg.message_type.startsWith('reengagement');

      if ((isPaymentReminder || isReengagement) && booking?.payment_status === 'paid') {
        db.markMessageSent(msg.id);
        continue;
      }

      const tenant = {
        wa_token: msg.wa_token,
        phone_number_id: msg.phone_number_id,
        flow_id: msg.flow_id,
        business_name: msg.business_name,
        booking_currency: msg.booking_currency,
      };

      const text = buildMessageText(msg);
      await wa.sendMessage(msg.phone, text, tenant);

      if (isReengagement) {
        const flowToken = `reengagement_${msg.booking_id}_${Date.now()}`;
        await wa.sendReturningFlowMessage(msg.phone, flowToken, msg.customer_name || 'there', tenant);
      }

      db.markMessageSent(msg.id);
      console.log(`[Scheduler] Sent ${msg.message_type} to ${msg.phone}`);
    } catch (err) {
      console.error(`[Scheduler] Failed to send ${msg.message_type} to ${msg.phone}:`, err.message);
    }
  }
}

function startScheduler() {
  console.log('[Scheduler] Started — checking every 60 seconds');
  cron.schedule('* * * * *', processScheduledMessages);
}

module.exports = {
  schedulePaymentReminders,
  scheduleBookingReminders,
  scheduleReengagement,
  processScheduledMessages,
  startScheduler,
};
