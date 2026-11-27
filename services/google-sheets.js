const { google } = require('googleapis');
const config = require('../config');
const { createOAuth2Client } = require('./google-calendar');

/**
 * Append a row of form data to the tenant's Google Sheet
 */
async function appendRow(rowData, tenant = null) {
  const auth = createOAuth2Client(tenant);
  const sheets = google.sheets({ version: 'v4', auth });
  const sheetId = tenant?.google_sheet_id || config.google.sheetId;

  if (!sheetId) {
    console.warn('No Google Sheet ID configured, skipping sheet append');
    return null;
  }

  // rowData is an object like { name: 'John', phone: '91...', question1: 'answer1', ... }
  const headers = Object.keys(rowData);
  const values = Object.values(rowData);

  // First, check if headers exist; if sheet is empty, write headers
  try {
    const existing = await sheets.spreadsheets.values.get({
      spreadsheetId: sheetId,
      range: 'Sheet1!1:1',
    });

    if (!existing.data.values || existing.data.values.length === 0) {
      // Write headers first
      await sheets.spreadsheets.values.append({
        spreadsheetId: sheetId,
        range: 'Sheet1!A1',
        valueInputOption: 'RAW',
        resource: { values: [headers] },
      });
    }
  } catch (err) {
    // Sheet might not exist or be empty — write headers
    try {
      await sheets.spreadsheets.values.append({
        spreadsheetId: sheetId,
        range: 'Sheet1!A1',
        valueInputOption: 'RAW',
        resource: { values: [headers] },
      });
    } catch (headerErr) {
      console.error('Failed to write sheet headers:', headerErr.message);
    }
  }

  // Append the data row
  const res = await sheets.spreadsheets.values.append({
    spreadsheetId: sheetId,
    range: 'Sheet1!A1',
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    resource: { values: [values] },
  });

  return res.data;
}

module.exports = { appendRow };
