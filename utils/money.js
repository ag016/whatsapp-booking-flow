/**
 * Currency helpers.
 *
 * Deposit amounts are stored as whole units in the tenant's currency. Razorpay
 * expects the smallest unit (paise, cents) — see services/razorpay.js.
 */

const SYMBOLS = {
  INR: '₹',
  USD: '$',
  CAD: 'CA$',
  GBP: '£',
  EUR: '€',
  AUD: 'A$',
  NZD: 'NZ$',
  SGD: 'S$',
  AED: 'AED ',
  SAR: 'SAR ',
  ZAR: 'R',
};

function currencySymbol(currency) {
  const code = String(currency || 'USD').toUpperCase();
  return SYMBOLS[code] || `${code} `;
}

/**
 * Format an amount for display in WhatsApp messages and the dashboard.
 * Whole numbers print without decimals; everything else keeps two.
 */
function formatMoney(amount, currency) {
  const value = Number(amount);
  const safe = Number.isFinite(value) ? value : 0;
  const rounded = Number.isInteger(safe) ? String(safe) : safe.toFixed(2);
  return `${currencySymbol(currency)}${rounded}`;
}

module.exports = { currencySymbol, formatMoney };
