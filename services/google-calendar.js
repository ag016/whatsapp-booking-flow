const { google } = require('googleapis');
const config = require('../config');
const db = require('../db');

/**
 * Create an OAuth2 client for a tenant
 */
function createOAuth2Client(tenant = null) {
  const client = new google.auth.OAuth2(
    config.google.clientId,
    config.google.clientSecret,
    config.google.redirectUri
  );

  if (tenant?.google_tokens) {
    const tokens = typeof tenant.google_tokens === 'string'
      ? JSON.parse(tenant.google_tokens)
      : tenant.google_tokens;
    client.setCredentials(tokens);

    // Auto-refresh tokens
    client.on('tokens', (newTokens) => {
      const merged = { ...tokens, ...newTokens };
      db.updateTenantGoogleTokens(tenant.id, merged);
    });
  }

  return client;
}

/**
 * Get available dates with open slots (next N business days)
 */
async function getAvailableDates(tenant = null, count = 3) {
  const auth = createOAuth2Client(tenant);
  const calendar = google.calendar({ version: 'v3', auth });
  const calendarId = tenant?.google_calendar_id || config.google.calendarId;
  const slotDuration = tenant?.slot_duration || config.booking.slotDuration;
  const startHour = tenant?.start_hour || config.booking.startHour;
  const endHour = tenant?.end_hour || config.booking.endHour;

  const availableDates = [];
  let checkDate = new Date();
  checkDate.setDate(checkDate.getDate() + 1); // Start from tomorrow
  checkDate.setHours(0, 0, 0, 0);

  const maxDaysToCheck = 30; // Look ahead max 30 days
  let daysChecked = 0;

  while (availableDates.length < count && daysChecked < maxDaysToCheck) {
    const dayOfWeek = checkDate.getDay();
    // Skip weekends (Saturday=6, Sunday=0)
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      const dayStart = new Date(checkDate);
      dayStart.setHours(startHour, 0, 0, 0);
      const dayEnd = new Date(checkDate);
      dayEnd.setHours(endHour, 0, 0, 0);

      try {
        const freeBusy = await calendar.freebusy.query({
          requestBody: {
            timeMin: dayStart.toISOString(),
            timeMax: dayEnd.toISOString(),
            items: [{ id: calendarId }],
          },
        });

        const busySlots = freeBusy.data.calendars[calendarId]?.busy || [];
        const totalMinutes = (endHour - startHour) * 60;
        const totalSlots = Math.floor(totalMinutes / slotDuration);

        // Calculate how many slots are free
        let busyMinutes = 0;
        for (const busy of busySlots) {
          const bStart = new Date(busy.start);
          const bEnd = new Date(busy.end);
          busyMinutes += (bEnd - bStart) / (1000 * 60);
        }

        const freeSlots = totalSlots - Math.ceil(busyMinutes / slotDuration);
        if (freeSlots > 0) {
          const dateStr = checkDate.toISOString().split('T')[0];
          const dayName = checkDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
          availableDates.push({
            id: dateStr,
            title: dayName,
            description: `${freeSlots} slot${freeSlots > 1 ? 's' : ''} available`,
          });
        }
      } catch (err) {
        console.error(`Calendar error for ${checkDate.toISOString().split('T')[0]}:`, err.message);
      }
    }

    checkDate.setDate(checkDate.getDate() + 1);
    daysChecked++;
  }

  return availableDates;
}

/**
 * Get available time slots for a specific date
 */
async function getAvailableSlots(selectedDate, tenant = null) {
  const auth = createOAuth2Client(tenant);
  const calendar = google.calendar({ version: 'v3', auth });
  const calendarId = tenant?.google_calendar_id || config.google.calendarId;
  const slotDuration = tenant?.slot_duration || config.booking.slotDuration;
  const startHour = tenant?.start_hour || config.booking.startHour;
  const endHour = tenant?.end_hour || config.booking.endHour;

  const dayStart = new Date(`${selectedDate}T${String(startHour).padStart(2, '0')}:00:00`);
  const dayEnd = new Date(`${selectedDate}T${String(endHour).padStart(2, '0')}:00:00`);

  const freeBusy = await calendar.freebusy.query({
    requestBody: {
      timeMin: dayStart.toISOString(),
      timeMax: dayEnd.toISOString(),
      items: [{ id: calendarId }],
    },
  });

  const busySlots = freeBusy.data.calendars[calendarId]?.busy || [];

  // Generate all possible slots
  const allSlots = [];
  let slotStart = new Date(dayStart);
  while (slotStart < dayEnd) {
    const slotEnd = new Date(slotStart.getTime() + slotDuration * 60000);
    if (slotEnd <= dayEnd) {
      allSlots.push({ start: new Date(slotStart), end: slotEnd });
    }
    slotStart = slotEnd;
  }

  // Filter out busy ones
  const freeSlots = allSlots.filter((slot) => {
    return !busySlots.some((busy) => {
      const bStart = new Date(busy.start);
      const bEnd = new Date(busy.end);
      return slot.start < bEnd && slot.end > bStart;
    });
  });

  return freeSlots.map((slot) => {
    const timeStr = slot.start.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const hhmm = `${String(slot.start.getHours()).padStart(2, '0')}:${String(slot.start.getMinutes()).padStart(2, '0')}`;
    return {
      id: hhmm,
      title: timeStr,
    };
  });
}

/**
 * Create a calendar event for a confirmed booking
 */
async function createBookingEvent(booking, tenant = null) {
  const auth = createOAuth2Client(tenant);
  const calendar = google.calendar({ version: 'v3', auth });
  const calendarId = tenant?.google_calendar_id || config.google.calendarId;
  const slotDuration = tenant?.slot_duration || config.booking.slotDuration;
  const businessName = tenant?.business_name || config.booking.businessName;

  const startTime = new Date(`${booking.selected_date}T${booking.selected_time}:00`);
  const endTime = new Date(startTime.getTime() + slotDuration * 60000);

  const event = {
    summary: `Booking: ${booking.customer_name || booking.customer_phone}`,
    description: `Customer: ${booking.customer_name}\nPhone: ${booking.customer_phone}\nBooked online with ${businessName}`,
    start: { dateTime: startTime.toISOString() },
    end: { dateTime: endTime.toISOString() },
  };

  const res = await calendar.events.insert({
    calendarId,
    resource: event,
  });

  return res.data;
}

module.exports = {
  createOAuth2Client,
  getAvailableDates,
  getAvailableSlots,
  createBookingEvent,
};
