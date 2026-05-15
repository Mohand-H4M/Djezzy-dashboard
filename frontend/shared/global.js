/* ================================================================
   DJEEZY DASHBOARD – Global JS
   Shared utilities: API calls, wilaya selector, chart defaults.
   ================================================================ */

// URL relative → bon port peu importe ou le serveur ecoute
const API_BASE = '/api';

// ── Wilaya state ────────────────────────────────────────────────────────────
const WILAYA_KEY = 'djeezy_wilaya';

function getWilaya() {
  return localStorage.getItem(WILAYA_KEY) || 'all';
}

function setWilaya(value) {
  localStorage.setItem(WILAYA_KEY, value);
  window.dispatchEvent(new CustomEvent('wilaya-changed', { detail: value }));
}

// ── API helper ───────────────────────────────────────────────────────────────
async function fetchAPI(endpoint, wilaya) {
  var w   = wilaya || getWilaya();
  var url = API_BASE + endpoint + '?wilaya=' + encodeURIComponent(w);
  var res = await fetch(url);
  if (!res.ok) throw new Error('API error ' + res.status + ' - ' + url);
  return res.json();
}

// ── Chart.js defaults ────────────────────────────────────────────────────────
function applyChartDefaults() {
  Chart.defaults.color       = '#7a7a9a';
  Chart.defaults.font.family = "'Segoe UI', Arial, sans-serif";
  Chart.defaults.font.size   = 11;
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.plugins.legend.labels.padding       = 14;
}

var COLORS = {
  red:    '#E13131',
  green:  '#2ecc71',
  blue:   '#3498db',
  orange: '#f39c12',
  purple: '#9b59b6',
  muted:  '#7a7a9a',
  redBg:  'rgba(225,49,49,0.15)',
};

var GRID = { color: 'rgba(255,255,255,0.05)', drawBorder: false };

// ── Sidebar active state ─────────────────────────────────────────────────────
function markActiveNavItem() {
  var pg = window.location.pathname;
  document.querySelectorAll('.nav-item').forEach(function(el) {
    el.classList.toggle('active', pg.includes(el.dataset.page));
  });
}

// ── Wilaya selector ──────────────────────────────────────────────────────────
async function initWilayaSelector() {
  var sel = document.getElementById('wilaya-select');
  if (!sel) return;

  try {
    var wilayas = await fetch(API_BASE + '/home/wilayas').then(function(r) { return r.json(); });

    var allOpt   = document.createElement('option');
    allOpt.value = 'all';
    allOpt.text  = 'Toutes les wilayas';
    sel.appendChild(allOpt);

    wilayas.forEach(function(w) {
      var opt  = document.createElement('option');
      opt.value = w.name;
      opt.text  = w.name;
      sel.appendChild(opt);
    });

    sel.value = getWilaya();
    sel.addEventListener('change', function() { setWilaya(sel.value); });
  } catch (e) {
    console.warn('[global.js] Impossible de charger les wilayas :', e.message);
  }

  window.addEventListener('wilaya-changed', function(e) { sel.value = e.detail; });
}

// ── Init on DOMContentLoaded ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async function() {
  applyChartDefaults();
  markActiveNavItem();
  await initWilayaSelector();
});
