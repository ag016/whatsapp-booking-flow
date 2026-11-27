const test = require('node:test');
const assert = require('node:assert/strict');
const {
  INDUSTRIES,
  getIndustryPreset,
  getAllIndustries,
  buildGreeting,
} = require('../config/industry-presets');

test('every preset has the fields the Flow endpoint relies on', () => {
  for (const preset of Object.values(INDUSTRIES)) {
    assert.ok(preset.id, 'id');
    assert.ok(preset.label, 'label');
    assert.ok(Number.isFinite(preset.defaultAmount), 'defaultAmount');
    assert.ok(Array.isArray(preset.formQuestions) && preset.formQuestions.length > 0, 'formQuestions');
    for (const question of preset.formQuestions) {
      assert.ok(question.id, `${preset.id}: question id`);
      assert.ok(question.label, `${preset.id}: question label`);
      assert.ok(question.type, `${preset.id}: question type`);
    }
  }
});

test('unknown industries fall back rather than throwing', () => {
  assert.equal(getIndustryPreset('does-not-exist').id, 'aesthetic');
  assert.equal(getIndustryPreset(undefined).id, 'aesthetic');
});

test('the dashboard listing exposes questions but no secrets', () => {
  const list = getAllIndustries();
  const keys = Object.keys(list[0]).sort();
  assert.deepEqual(keys, ['defaultAmount', 'emoji', 'formQuestions', 'greeting', 'id', 'label']);
});

test('greetings interpolate business name and a formatted amount', () => {
  const greeting = buildGreeting({
    industry: 'dental',
    business_name: 'Northside Dental',
    booking_amount: 75,
    booking_currency: 'CAD',
  });

  assert.match(greeting, /Northside Dental/);
  assert.match(greeting, /CA\$75/);
  assert.doesNotMatch(greeting, /\{\{/);
});

test('greetings never leak an unconverted rupee symbol', () => {
  for (const preset of Object.values(INDUSTRIES)) {
    assert.doesNotMatch(preset.greeting, /₹/);
  }
});
