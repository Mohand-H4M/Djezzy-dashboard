/* ================================================================
   HOME PAGE – home.js
   Fetches data from the backend and renders KPIs + charts.
   All charts are destroyed and rebuilt when the wilaya changes.
   ================================================================ */

let chartActivation = null;
let chartTraffic    = null;

// ── Helpers ──────────────────────────────────────────────────────────────────
function fmt(n) {
  return Number(n || 0).toLocaleString('fr-DZ');
}

// ── KPI Cards ────────────────────────────────────────────────────────────────
async function loadKPIs() {
  const kpiRow = document.getElementById('kpi-row');
  kpiRow.innerHTML = '<div class="spinner">Chargement...</div>';

  try {
    const d = await fetchAPI('/home/kpis');

    kpiRow.innerHTML = `
      <div class="kpi-card">
        <span class="kpi-icon">📡</span>
        <div class="kpi-label">Nombre de BTS</div>
        <div class="kpi-value">${fmt(d.number_of_bts)}</div>
        <div class="kpi-sub">Stations actives</div>
      </div>
      <div class="kpi-card green">
        <span class="kpi-icon">💵</span>
        <div class="kpi-label">Activation Amount</div>
        <div class="kpi-value green">${fmt(d.activation_amount)}</div>
        <div class="kpi-sub">Activation Amount</div>
      </div>
      <div class="kpi-card blue">
        <span class="kpi-icon">⚡</span>
        <div class="kpi-label">Transactions Activation</div>
        <div class="kpi-value blue">${fmt(d.activation_transactions)}</div>
        <div class="kpi-sub">Activations réalisées</div>
      </div>
      <div class="kpi-card orange">
        <span class="kpi-icon">📶</span>
        <div class="kpi-label">Trafic Total (GB)</div>
        <div class="kpi-value orange">${fmt(d.total_traffic_gb)}</div>
        <div class="kpi-sub">Données consommées</div>
      </div>
      <div class="kpi-card purple">
        <span class="kpi-icon">💰</span>
        <div class="kpi-label">Total Refill Amount</div>
        <div class="kpi-value purple">${fmt(d.total_refill_amount)}</div>
        <div class="kpi-sub">Montant total</div>
      </div>
      <div class="kpi-card ${d.availability_rate >= 97.5 ? 'green' : 'orange'}">
        <span class="kpi-icon">✅</span>
        <div class="kpi-label">Taux de Disponibilité</div>
        <div class="kpi-value ${d.availability_rate >= 97.5 ? 'green' : 'orange'}">${d.availability_rate.toFixed(1)} %</div>
        <div class="kpi-sub">Disponibilité réseau</div>
      </div>
    `;

  } catch (err) {
    kpiRow.innerHTML = `<div class="spinner">Erreur : ${err.message}</div>`;
  }
}

// ── Activation Bar Chart ─────────────────────────────────────────────────────
async function loadActivationChart() {
  try {
    const data = await fetchAPI('/home/activation-monthly');
    const labels = data.map(d => d.month);
    const values = data.map(d => d.value);

    if (chartActivation) chartActivation.destroy();
    chartActivation = new Chart(document.getElementById('chart-activation'), {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Activation Amount',
          data: values,
          backgroundColor: 'rgba(225,49,49,0.7)',
          borderColor:     COLORS.red,
          borderWidth:     1,
          borderRadius:    6,
        }],
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: GRID },
          y: { grid: GRID, ticks: { callback: v => Number(v).toLocaleString('fr-DZ') } },
        },
      },
    });
  } catch (err) {
    console.error('Activation chart error:', err);
  }
}

// ── Traffic Line Chart ───────────────────────────────────────────────────────
async function loadTrafficChart() {
  try {
    const data = await fetchAPI('/home/traffic-monthly');
    const labels = data.map(d => d.month);
    const values = data.map(d => d.value);

    if (chartTraffic) chartTraffic.destroy();
    chartTraffic = new Chart(document.getElementById('chart-traffic'), {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: 'Total Traffic GB',
          data: values,
          borderColor:     COLORS.orange,
          backgroundColor: 'rgba(243,156,18,0.12)',
          fill: true, tension: 0.4,
          pointRadius: 4, pointBackgroundColor: COLORS.orange,
        }],
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: GRID },
          y: { grid: GRID, ticks: { callback: v => Number(v).toLocaleString('fr-DZ') + ' GB' } },
        },
      },
    });
  } catch (err) {
    console.error('Traffic chart error:', err);
  }
}

// ── Map dots (decorative) ────────────────────────────────────────────────────
function renderMapDots() {
  const positions = [
    [40,20],[18,32],[52,15],[65,22],[30,38],[72,18],
    [45,35],[58,28],[25,45],[82,14],[35,55],[60,48],
  ];
  const container = document.getElementById('map-dots');
  container.innerHTML = positions.map(([l, t], i) => `
    <div class="map-dot" style="
      width:${8 + (i % 3) * 4}px;
      height:${8 + (i % 3) * 4}px;
      left:${l}%;top:${t}%;
      animation-delay:${(i * 0.2).toFixed(1)}s">
    </div>`).join('');
}

// ── Load all ─────────────────────────────────────────────────────────────────
async function loadAll() {
  await Promise.all([
    loadKPIs(),
    loadActivationChart(),
    loadTrafficChart(),
  ]);
}

// ── Init ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  renderMapDots();
  loadAll();

  // Re-fetch when wilaya changes
  window.addEventListener('wilaya-changed', loadAll);
});
