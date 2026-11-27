const express = require('express');
const config = require('../config');
const db = require('../db');
const wa = require('../services/whatsapp');
const gcal = require('../services/google-calendar');
const scheduler = require('../services/scheduler');
const { verifyRazorpaySignature } = require('../utils/signature');
const { formatMoney } = require('../utils/money');

const router = express.Router();

/**
 * Razorpay webhook — payment confirmations.
 * Configure the endpoint in Razorpay Dashboard → Webhooks and subscribe to
 * `payment_link.paid`.
 */
router.post('/razorpay-webhook', async (req, res) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const body = req.body;

    const bookingId = body?.payload?.payment_link?.entity?.reference_id;
    let tenant = null;
    let verified = false;

    if (bookingId) {
      const booking = db.getBooking(bookingId);
      if (booking) {
        tenant = db.getTenant(booking.tenant_id);
        if (tenant?.razorpay_webhook_secret) {
          verified = verifyRazorpaySignature(req.rawBody, signature, tenant.razorpay_webhook_secret);
        }
      }
    }

    if (!verified) {
      verified = verifyRazorpaySignature(req.rawBody, signature, config.razorpay.webhookSecret);
    }

    if (!verified) {
      console.warn('[Razorpay] Webhook signature verification failed');
      return res.status(400).json({ error: 'Invalid signature' });
    }

    const event = body.event;
    console.log(`[Razorpay] Event: ${event}`);

    if (event === 'payment_link.paid') {
      const paymentLink = body.payload.payment_link.entity;
      const payment = body.payload.payment.entity;
      const referenceId = paymentLink.reference_id;

      if (!referenceId) {
        console.warn('[Razorpay] Payment link has no reference_id');
        return res.json({ status: 'ok' });
      }

      const booking = db.getBooking(referenceId);
      if (!booking) {
        console.warn(`[Razorpay] Booking not found: ${referenceId}`);
        return res.json({ status: 'ok' });
      }

      db.updateBookingPayment(referenceId, {
        payment_status: 'paid',
        razorpay_payment_id: payment.id,
        booking_status: 'confirmed',
      });

      db.cancelMessagesForBooking(referenceId);

      const updatedBooking = db.getBooking(referenceId);
      const resolvedTenant = tenant || {
        id: 'default',
        business_name: config.booking.businessName,
        booking_amount: config.booking.amount,
        booking_currency: config.booking.currency,
      };
      scheduler.scheduleBookingReminders(updatedBooking, resolvedTenant);

      try {
        await gcal.createBookingEvent(updatedBooking, tenant);
        console.log(`[Razorpay] Calendar event created for booking ${referenceId}`);
      } catch (calErr) {
        console.error('[Razorpay] Failed to create calendar event:', calErr.message);
      }

      const businessName = tenant?.business_name || config.booking.businessName;
      const money = formatMoney(
        tenant?.booking_amount || config.booking.amount,
        tenant?.booking_currency || config.booking.currency
      );

      await wa.sendMessage(
        booking.customer_phone,
        `🎉 *Appointment confirmed*\n\nYour booking with ${businessName} is set.\n\n📅 Date: ${updatedBooking.selected_date}\n⏰ Time: ${updatedBooking.selected_time}\n💰 Deposit: ${money} (refunded when you check in)\n\nWe'll send reminders before your appointment. See you there! 👋`,
        tenant
      );

      console.log(`[Razorpay] Booking ${referenceId} confirmed and paid`);
    }

    res.json({ status: 'ok' });
  } catch (err) {
    console.error('[Razorpay] Webhook error:', err.message);
    res.status(500).json({ error: 'Internal error' });
  }
});

module.exports = router;
