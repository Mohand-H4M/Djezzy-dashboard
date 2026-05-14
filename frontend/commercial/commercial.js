/* ================================================================
   COMMERCIAL PERFORMANCE PAGE – commercial.js
   ================================================================ */

let chartSalesWilaya = null;
let chartTopPOS      = null;

function fmtMarketingValue(n) {
  if (n >= 1000) return (n / 1000).toFixed(1) + 'B';
  if (n >= 10) return n.toFixed(0);
  return n.toFixed(3).replace(/\.?0+$/, '');
}

// ── KPI Cards ────────────────────────────────────────────────────────────────
async function loadKPIs() {
  const row = document.getElementById('kpi-row');
  row.innerHTML = '<div class="spinner">Chargement...</div>';
  try {
    const d = await fetchAPI('/commercial/kpis');
    row.innerHTML = `
      <div class="kpi-card green">
        <span class="kpi-icon">💵</span>
        <div class="kpi-label">Ventes Totales Marketing</div>
        <div class="kpi-value green">${fmtMarketingValue(d.total_sales)}</div>
        <div class="kpi-sub">Total marketing</div>
      </div>
      <div class="kpi-card orange">
        <span class="kpi-icon">⚡</span>
        <div class="kpi-label">Taux d'Activation J+0</div>
        <div class="kpi-value orange">${d.same_day_activation_rate.toFixed(1)} %</div>
        <div class="kpi-sub">Activation le jour même</div>
      </div>
      <div class="kpi-card blue">
        <span class="kpi-icon">🏪</span>
        <div class="kpi-label">Ventes par POS</div>
        <div class="kpi-value blue">${d.sales_per_pos.toLocaleString('fr-DZ')}</div>
        <div class="kpi-sub">Moyenne par point de vente</div>
      </div>
    `;
  } catch (err) {
    row.innerHTML = `<div class="spinner">Erreur : ${err.message}</div>`;
  }
}

// ── Sales by Wilaya (horizontal bar) ────────────────────────────────────────
async function loadSalesWilayaChart() {
  try {
    const data   = await fetchAPI('/commercial/sales-by-wilaya');
    const colors = data.map(d => d.highlighted ? COLORS.red : 'rgba(225,49,49,0.45)');

    if (chartSalesWilaya) chartSalesWilaya.destroy();
    chartSalesWilaya = new Chart(document.getElementById('chart-sales-wilaya'), {
      type: 'bar',
      data: {
        labels:   data.map(d => d.wilaya_name),
        datasets: [{
          label:           'Ventes totales',
          data:            data.map(d => d.total_sales),
          backgroundColor: colors,
          borderRadius:    5,
        }],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: GRID, ticks: { callback: v => Number(v).toFixed(v < 1 ? 2 : 0) } },
          y: { grid: { display: false }, ticks: { font: { size: 11 } } },
        },
      },
    });
  } catch (err) { console.error(err); }
}

// ── Top 10 POS (horizontal bar) ──────────────────────────────────────────────
async function loadTopPOSChart() {
  try {
    const data = await fetchAPI('/commercial/top-pos');

    if (chartTopPOS) chartTopPOS.destroy();
    chartTopPOS = new Chart(document.getElementById('chart-top-pos'), {
      type: 'bar',
      data: {
        labels:   data.map(d => d.pdv_subno),
        datasets: [{
          label:           'Ventes par POS',
          data:            data.map(d => d.sales_amount),
          backgroundColor: 'rgba(52,152,219,0.7)',
          borderColor:     COLORS.blue,
          borderWidth:     1,
          borderRadius:    5,
        }],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: GRID },
          y: { grid: { display: false }, ticks: { font: { size: 10 } } },
        },
      },
    });
  } catch (err) { console.error(err); }
}

// ── Load all ─────────────────────────────────────────────────────────────────
async function loadAll() {
  await Promise.all([loadKPIs(), loadSalesWilayaChart(), loadTopPOSChart()]);
}

document.addEventListener('DOMContentLoaded', () => {
  loadAll();
  window.addEventListener('wilaya-changed', loadAll);
});
