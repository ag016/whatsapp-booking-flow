/* ═══════════════════════════════════════════════════════════
   WhatsApp Booking Flow — dashboard logic
   ═══════════════════════════════════════════════════════════ */

const API = window.location.origin;

let currentTenantId = localStorage.getItem('bf_tenant_id') || null;
let currentStep = 1;
let industries = [];
let adminToken = sessionStorage.getItem('bf_admin_token') || '';

const CURRENCY_SYMBOLS = {
  USD: '$', CAD: 'CA$', GBP: '£', EUR: '€', INR: '₹', AUD: 'A$', AED: 'AED ',
};

// ─── Boot ────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  initHourSelects();
  initNavigation();
  initUnlockForm();
  checkGoogleCallback();

  const rzpUrl = document.getElementById('rzpWebhookUrl');
  if (rzpUrl) rzpUrl.textContent = `${API}/razorpay-webhook`;

  if (!adminToken) {
    showUnlock();
    return;
  }

  try {
    await loadIndustries();
    hideUnlock();
    if (currentTenantId) loadTenantData(currentTenantId);
  } catch (err) {
    showUnlock();
  }
});

// ─── Admin token ─────────────────────────────────────────────
function showUnlock() {
  const overlay = document.getElementById('unlockOverlay');
  overlay.hidden = false;
  document.getElementById('adminTokenInput')?.focus();
}

function hideUnlock() {
  document.getElementById('unlockOverlay').hidden = true;
}

function initUnlockForm() {
  document.getElementById('unlockForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = document.getElementById('adminTokenInput');
    const error = document.getElementById('unlockError');
    adminToken = input.value.trim();
    error.textContent = '';

    try {
      await loadIndustries();
      sessionStorage.setItem('bf_admin_token', adminToken);
      hideUnlock();
      if (currentTenantId) loadTenantData(currentTenantId);
    } catch (err) {
      adminToken = '';
      error.textContent = 'That token was not accepted.';
    }
  });
}

async function api(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      'x-admin-token': adminToken,
      ...(options.headers || {}),
    },
  });

  if (res.status === 401) {
    sessionStorage.removeItem('bf_admin_token');
    adminToken = '';
    showUnlock();
    throw new Error('unauthorized');
  }

  return res;
}

// ─── Industries ──────────────────────────────────────────────
async function loadIndustries() {
  const res = await api('/api/industries');
  if (!res.ok) throw new Error('Could not load industries');
  industries = await res.json();

  const select = document.getElementById('industry');
  select.innerHTML = industries
    .map((item) => `<option value="${item.id}">${item.emoji} ${escapeHtml(item.label)}</option>`)
    .join('');
}

function currentIndustry() {
  const id = document.getElementById('industry').value;
  return industries.find((item) => item.id === id) || industries[0];
}

function onIndustryChange() {
  const preset = currentIndustry();
  if (preset) document.getElementById('booking_amount').value = preset.defaultAmount;
}

// ─── Navigation ──────────────────────────────────────────────
function initNavigation() {
  document.querySelectorAll('.nav-item').forEach((item) => {
    item.addEventListener('click', (event) => {
      event.preventDefault();
      const section = item.dataset.section;
      switchSection(section);
      if (section === 'bookings') loadBookings();
      if (section === 'analytics') loadStats();
    });
  });
}

function switchSection(name) {
  document.querySelectorAll('.nav-item').forEach((n) => n.classList.remove('active'));
  document.querySelectorAll('.content-section').forEach((s) => s.classList.remove('active'));
  document.querySelector(`[data-section="${name}"]`)?.classList.add('active');
  document.getElementById(`section-${name}`)?.classList.add('active');
}

// ─── Setup steps ─────────────────────────────────────────────
function nextStep(step) {
  setStep(step);
  if (step === 5) {
    buildSummary();
    buildQuestionsPreview();
    buildGreetingPreview();
  }
}

function prevStep(step) {
  setStep(step);
}

function setStep(step) {
  currentStep = step;
  document.querySelectorAll('.setup-step').forEach((s) => s.classList.remove('active'));
  document.getElementById(`step-${step}`)?.classList.add('active');

  document.querySelectorAll('.progress-step').forEach((ps) => {
    const value = parseInt(ps.dataset.step, 10);
    ps.classList.remove('active', 'completed');
    if (value === step) ps.classList.add('active');
    if (value < step) ps.classList.add('completed');
  });
}

function initHourSelects() {
  const startSelect = document.getElementById('start_hour');
  const endSelect = document.getElementById('end_hour');

  for (let hour = 0; hour < 24; hour++) {
    const label = `${hour === 0 ? 12 : hour > 12 ? hour - 12 : hour}:00 ${hour < 12 ? 'AM' : 'PM'}`;
    startSelect.innerHTML += `<option value="${hour}" ${hour === 9 ? 'selected' : ''}>${label}</option>`;
    endSelect.innerHTML += `<option value="${hour}" ${hour === 18 ? 'selected' : ''}>${label}</option>`;
  }
}

// ─── Previews ────────────────────────────────────────────────
function buildQuestionsPreview() {
  const container = document.getElementById('industryQuestionsPreview');
  const preset = currentIndustry();
  if (!preset) {
    container.innerHTML = '<p>No industry selected.</p>';
    return;
  }

  container.innerHTML = `
    <div class="preview-industry-type">📋 ${preset.emoji} ${escapeHtml(preset.label)}</div>
    <div class="questions-list">
      ${preset.formQuestions.map((question, index) => `
        <div class="question-preview-item">
          <span class="q-num">${index + 1}</span>
          <span class="q-text">${escapeHtml(question.label)}</span>
        </div>
      `).join('')}
    </div>
    <small class="form-help" style="margin-top: 12px; display: block;">
      These questions are shown inside the WhatsApp Flow. Edit the preset in
      <code>config/industry-presets.js</code> to change them.
    </small>
  `;
}

function buildGreetingPreview() {
  const preset = currentIndustry();
  const businessName = document.getElementById('business_name').value || 'Your Business';
  const amount = document.getElementById('booking_amount').value || 0;
  const currency = document.getElementById('booking_currency').value;

  const text = (preset?.greeting || '')
    .replace(/\{\{business_name\}\}/g, businessName)
    .replace(/\{\{amount\}\}/g, formatMoney(amount, currency));

  document.getElementById('greetingPreview').innerHTML =
    `<div class="wa-bubble">${escapeHtml(text).replace(/\n/g, '<br>')}</div>`;
}

function buildSummary() {
  const grid = document.getElementById('setupSummary');
  const industry = currentIndustry();
  const amount = document.getElementById('booking_amount').value;
  const currency = document.getElementById('booking_currency').value;

  const items = [
    { label: 'Industry', value: industry ? `${industry.emoji} ${industry.label}` : '—' },
    { label: 'Business', value: document.getElementById('business_name').value || '—' },
    { label: 'City', value: document.getElementById('city').value || '—' },
    { label: 'Deposit', value: `${formatMoney(amount, currency)} (refundable)` },
    {
      label: 'WhatsApp',
      value: document.getElementById('phone_number_id').value ? '✅ Configured' : '❌ Missing',
      cls: document.getElementById('phone_number_id').value ? 'connected' : '',
    },
    {
      label: 'Google',
      value: localStorage.getItem('bf_google_connected') === 'true' ? '✅ Connected' : '❌ Not connected',
      cls: localStorage.getItem('bf_google_connected') === 'true' ? 'connected' : '',
    },
    {
      label: 'Razorpay',
      value: document.getElementById('razorpay_key_id').value ? '✅ Configured' : '❌ Missing',
      cls: document.getElementById('razorpay_key_id').value ? 'connected' : '',
    },
    { label: 'Slots', value: `${document.getElementById('slot_duration').value} min` },
    {
      label: 'Hours',
      value: `${getHourLabel('start_hour')} – ${getHourLabel('end_hour')}`,
    },
  ];

  grid.innerHTML = items.map((item) => `
    <div class="summary-item">
      <span class="label">${escapeHtml(item.label)}</span>
      <span class="value ${item.cls || ''}">${escapeHtml(String(item.value))}</span>
    </div>
  `).join('');
}

function getHourLabel(id) {
  const hour = parseInt(document.getElementById(id).value, 10);
  return `${hour === 0 ? 12 : hour > 12 ? hour - 12 : hour} ${hour < 12 ? 'AM' : 'PM'}`;
}

// ─── Google OAuth ────────────────────────────────────────────
function connectGoogle() {
  const tenantId = currentTenantId || 'default';
  window.location.href = `${API}/auth/google?tenant_id=${encodeURIComponent(tenantId)}`;
}

function checkGoogleCallback() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('google') === 'connected') {
    localStorage.setItem('bf_google_connected', 'true');
    updateGoogleStatus(true);
    showToast('✅ Google account connected', 'success');
    window.history.replaceState({}, '', '/dashboard/');
  } else if (params.get('google') === 'error') {
    showToast(`❌ Google connection failed: ${params.get('message')}`, 'error');
    window.history.replaceState({}, '', '/dashboard/');
  }

  if (localStorage.getItem('bf_google_connected') === 'true') {
    updateGoogleStatus(true);
  }
}

function updateGoogleStatus(connected) {
  const status = document.getElementById('googleStatus');
  if (!connected) return;
  status.className = 'integration-status connected';
  status.innerHTML = `
    <div class="integration-icon">🟢</div>
    <div class="integration-info">
      <strong>Connected</strong>
      <p>Google Calendar and Sheets access granted</p>
    </div>
  `;
}

// ─── Save tenant ─────────────────────────────────────────────
async function saveTenant() {
  const button = document.getElementById('btnSave');
  button.disabled = true;
  button.textContent = 'Saving…';

  const data = {
    id: currentTenantId || undefined,
    industry: document.getElementById('industry').value,
    business_name: document.getElementById('business_name').value,
    city: document.getElementById('city').value,
    waba_id: document.getElementById('waba_id').value,
    phone_number_id: document.getElementById('phone_number_id').value,
    wa_token: document.getElementById('wa_token').value,
    wa_app_secret: document.getElementById('wa_app_secret').value,
    flow_id: document.getElementById('flow_id').value,
    google_sheet_id: document.getElementById('google_sheet_id').value,
    google_calendar_id: document.getElementById('google_calendar_id').value,
    razorpay_key_id: document.getElementById('razorpay_key_id').value,
    razorpay_key_secret: document.getElementById('razorpay_key_secret').value,
    razorpay_webhook_secret: document.getElementById('razorpay_webhook_secret').value,
    booking_amount: document.getElementById('booking_amount').value,
    booking_currency: document.getElementById('booking_currency').value,
    slot_duration: document.getElementById('slot_duration').value,
    start_hour: document.getElementById('start_hour').value,
    end_hour: document.getElementById('end_hour').value,
  };

  try {
    const res = await api('/api/tenant', { method: 'POST', body: JSON.stringify(data) });
    const result = await res.json();

    if (!res.ok || !result.success) throw new Error(result.error || 'Save failed');

    currentTenantId = result.id;
    localStorage.setItem('bf_tenant_id', result.id);
    showToast('🚀 Configuration saved', 'success');
  } catch (err) {
    showToast(`❌ ${err.message}`, 'error');
  } finally {
    button.disabled = false;
    button.textContent = '🚀 Save & launch';
  }
}

// ─── Load tenant ─────────────────────────────────────────────
async function loadTenantData(id) {
  try {
    const res = await api(`/api/tenant/${encodeURIComponent(id)}`);
    if (!res.ok) return;
    const tenant = await res.json();

    document.getElementById('industry').value = tenant.industry || 'aesthetic';
    document.getElementById('business_name').value = tenant.business_name || '';
    document.getElementById('city').value = tenant.city || '';
    document.getElementById('waba_id').value = tenant.waba_id || '';
    document.getElementById('phone_number_id').value = tenant.phone_number_id || '';
    document.getElementById('flow_id').value = tenant.flow_id || '';
    document.getElementById('google_sheet_id').value = tenant.google_sheet_id || '';
    document.getElementById('google_calendar_id').value = tenant.google_calendar_id || 'primary';
    document.getElementById('razorpay_key_id').value = tenant.razorpay_key_id || '';
    document.getElementById('booking_amount').value = tenant.booking_amount || 50;
    document.getElementById('booking_currency').value = tenant.booking_currency || 'USD';
    document.getElementById('slot_duration').value = tenant.slot_duration || 30;
    document.getElementById('start_hour').value = tenant.start_hour || 9;
    document.getElementById('end_hour').value = tenant.end_hour || 18;

    if (tenant.google_tokens === 'connected') {
      localStorage.setItem('bf_google_connected', 'true');
      updateGoogleStatus(true);
    }
  } catch (err) {
    console.error('Failed to load tenant:', err.message);
  }
}

// ─── Bookings ────────────────────────────────────────────────
async function loadBookings() {
  const tenantId = currentTenantId || 'default';
  try {
    const res = await api(`/api/bookings/${encodeURIComponent(tenantId)}`);
    const bookings = await res.json();
    const body = document.getElementById('bookingsTable');

    if (!bookings.length) {
      body.innerHTML = '<tr><td colspan="7" class="empty-state">No bookings yet.</td></tr>';
      return;
    }

    body.innerHTML = bookings.map((booking) => {
      const payment = booking.payment_status === 'paid'
        ? '<span class="badge badge-paid">Deposit paid</span>'
        : '<span class="badge badge-pending">Pending</span>';
      const status = booking.booking_status === 'confirmed'
        ? '<span class="badge badge-confirmed">Confirmed</span>'
        : '<span class="badge badge-draft">Draft</span>';
      const created = booking.created_at
        ? new Date(booking.created_at.replace(' ', 'T') + 'Z').toLocaleString()
        : '—';

      return `<tr>
        <td>${escapeHtml(booking.customer_name || '—')}</td>
        <td>${escapeHtml(booking.customer_phone || '—')}</td>
        <td>${escapeHtml(booking.selected_date || '—')}</td>
        <td>${escapeHtml(booking.selected_time || '—')}</td>
        <td>${payment}</td>
        <td>${status}</td>
        <td>${escapeHtml(created)}</td>
      </tr>`;
    }).join('');
  } catch (err) {
    showToast('Could not load bookings', 'error');
  }
}

// ─── Stats ───────────────────────────────────────────────────
async function loadStats() {
  const tenantId = currentTenantId || 'default';
  try {
    const res = await api(`/api/stats/${encodeURIComponent(tenantId)}`);
    const stats = await res.json();
    document.getElementById('statTotal').textContent = stats.total_bookings;
    document.getElementById('statConfirmed').textContent = stats.confirmed;
    document.getElementById('statPending').textContent = stats.pending;
    document.getElementById('statConversion').textContent = stats.conversion_rate;
  } catch (err) {
    console.error('Failed to load stats:', err.message);
  }
}

// ─── Helpers ─────────────────────────────────────────────────
function formatMoney(amount, currency) {
  const symbol = CURRENCY_SYMBOLS[currency] || `${currency} `;
  const value = Number(amount);
  const safe = Number.isFinite(value) ? value : 0;
  return `${symbol}${Number.isInteger(safe) ? safe : safe.toFixed(2)}`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(message, type = 'success') {
  document.querySelector('.toast')?.remove();
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}
