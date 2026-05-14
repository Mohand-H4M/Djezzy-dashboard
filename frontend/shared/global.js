/* ================================================================
   DJEEZY DASHBOARD – Global JS
   Shared utilities: API calls, wilaya selector, chart defaults.
   ================================================================ */

const API_BASE = 'http://localhost:3000/api';

// ── Wilaya state ────────────────────────────────────────────────────────────
const WILAYA_KEY = 'djeezy_wilaya';

function getWilaya() {
  return localStorage.getItem(WILAYA_KEY) || 'all';
}

function setWilaya(value) {
  localStorage.setItem(WILAYA_KEY, value);
  // Notify the current page to reload its data
  window.dispatchEvent(new CustomEvent('wilaya-changed', { detail: value }));
}

// ── API helper ───────────────────────────────────────────────────────────────
async function fetchAPI(endpoint, wilaya) {
  const w   = wilaya || getWilaya();
  const url = `${API_BASE}${endpoint}?wilaya=${encodeURIComponent(w)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`API error ${res.status} – ${url}`);
  return res.json();
}

// ── Chart.js defaults ────────────────────────────────────────────────────────
function applyChartDefaults() {
  Chart.defaults.color          = '#7a7a9a';
  Chart.defaults.font.family    = "'Segoe UI', Arial, sans-serif";
  Chart.defaults.font.size      = 11;
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.plugins.legend.labels.padding       = 14;
}

const COLORS = {
  red:    '#E13131',
  green:  '#2ecc71',
  blue:   '#3498db',
  orange: '#f39c12',
  purple: '#9b59b6',
  redBg:  'rgba(225,49,49,0.15)',
};

const GRID = { color: 'rgba(255,255,255,0.05)', drawBorder: false };

// ── Sidebar active state ─────────────────────────────────────────────────────
function markActiveNavItem() {
  const path = window.location.pathname;
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', path.includes(el.dataset.page));
  });
}

// ── Wilaya selector ──────────────────────────────────────────────────────────
async function initWilayaSelector() {
  const sel = document.getElementById('wilaya-select');
  if (!sel) return;

  // Load all wilayas from API
  try {
    const wilayas = await fetch(`${API_BASE}/home/wilayas`).then(r => r.json());

    // Build <option> list
    const allOpt  = document.createElement('option');
    allOpt.value  = 'all';
    allOpt.text   = 'Toutes les wilayas';
    sel.appendChild(allOpt);

    wilayas.forEach(w => {
      const opt  = document.createElement('option');
      opt.value  = w.name;
      opt.text   = w.name;
      sel.appendChild(opt);
    });

    // Restore saved value
    sel.value = getWilaya();

    // On change → save + notify
    sel.addEventListener('change', () => setWilaya(sel.value));
  } catch {
    console.warn('[global.js] Could not load wilaya list – is the server running?');
  }

  // Keep selector in sync if another tab/page changes it
  window.addEventListener('wilaya-changed', (e) => {
    sel.value = e.detail;
  });
}

// ── Init everything on DOMContentLoaded ──────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  applyChartDefaults();
  markActiveNavItem();
  await initWilayaSelector();
});
