const express = require('express');
const { google } = require('googleapis');
const config = require('../config');
const db = require('../db');

const router = express.Router();

/**
 * Initiate Google OAuth — redirects user to Google consent screen
 * Query params: tenant_id (required for SaaS mode)
 */
router.get('/auth/google', (req, res) => {
  const tenantId = req.query.tenant_id || 'default';

  const oauth2Client = new google.auth.OAuth2(
    config.google.clientId,
    config.google.clientSecret,
    config.google.redirectUri
  );

  const scopes = [
    'https://www.googleapis.com/auth/calendar.readonly',
    'https://www.googleapis.com/auth/calendar.events',
    'https://www.googleapis.com/auth/spreadsheets',
  ];

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: scopes,
    prompt: 'consent',
    state: tenantId, // Pass tenant ID through OAuth state
  });

  res.redirect(authUrl);
});

/**
 * Google OAuth Callback — exchanges code for tokens and saves to tenant
 */
router.get('/auth/google/callback', async (req, res) => {
  try {
    const { code, state: tenantId } = req.query;

    if (!code) {
      return res.status(400).send('Missing authorization code');
    }

    const oauth2Client = new google.auth.OAuth2(
      config.google.clientId,
      config.google.clientSecret,
      config.google.redirectUri
    );

    const { tokens } = await oauth2Client.getToken(code);

    // Save tokens to tenant
    db.updateTenantGoogleTokens(tenantId || 'default', tokens);

    console.log(`[GoogleAuth] Tokens saved for tenant: ${tenantId}`);

    // Redirect back to dashboard with success
    res.redirect(`/dashboard/?google=connected&tenant=${tenantId}`);

  } catch (err) {
    console.error('[GoogleAuth] Error:', err.message);
    res.redirect(`/dashboard/?google=error&message=${encodeURIComponent(err.message)}`);
  }
});

module.exports = router;
