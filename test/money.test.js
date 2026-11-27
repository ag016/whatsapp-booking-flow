const test = require('node:test');
const assert = require('node:assert/strict');
const { formatMoney, currencySymbol } = require('../utils/money');

test('formats whole amounts without decimals', () => {
  assert.equal(formatMoney(50, 'USD'), '$50');
  assert.equal(formatMoney(500, 'INR'), '₹500');
  assert.equal(formatMoney(25, 'CAD'), 'CA$25');
});

test('keeps two decimals for fractional amounts', () => {
  assert.equal(formatMoney(49.5, 'USD'), '$49.50');
  assert.equal(formatMoney('12.345', 'EUR'), '€12.35');
});

test('falls back to the currency code for unknown currencies', () => {
  assert.equal(currencySymbol('CHF'), 'CHF ');
  assert.equal(formatMoney(10, 'CHF'), 'CHF 10');
});

test('handles invalid input without throwing', () => {
  assert.equal(formatMoney('not-a-number', 'USD'), '$0');
  assert.equal(formatMoney(undefined, 'USD'), '$0');
});
