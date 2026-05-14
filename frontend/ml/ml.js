/* ================================================================
   POS INACTIVITY PREDICTION PAGE – ml.js
   ================================================================ */

let chartInactiveWilaya = null;
let chartStatusDonut    = null;
let chartRiskRegion     = null;

// ── KPI Cards ────────────────────────────────────────────────────────────────
async function loadKPIs() {
  const row = document.getElementById('kpi-row');
  row.innerHTML = '<div class="spinner">Chargement...</div>';
  try {
    const d = await fetchAPI('/ml/kpis');
    row.innerHTML = `
      <div class="kpi-card blue">
        <span class="kpi-icon">🏪</span>
        <div class="kpi-label">Total POS</div>
        <div class="kpi-value blue">${d.total_pos.toLocaleString('fr-DZ')}</div>
        <div class="kpi-sub">Réseau national</div>
      </div>
      <div class="kpi-card">
        <span class="kpi-icon">⚠️</span>
        <div class="kpi-label">POS Inactifs Prédits</div>
        <div class="kpi-value">${d.predicted_inactive_pos.toLocaleString('fr-DZ')}</div>
        <div class="kpi-sub">${d.inactive_risk_rate.toFixed(1)} % du réseau</div>
      </div>
      <div class="kpi-card green">
        <span class="kpi-icon">✅</span>
        <div class="kpi-label">POS Actifs Prédits</div>
        <div class="kpi-value green">${d.predicted_active_pos.toLocaleString('fr-DZ')}</div>
        <div class="kpi-sub">${(100 - d.inactive_risk_rate).toFixed(1)} % du réseau</div>
      </div>
      <div class="kpi-card orange">
        <span class="kpi-icon">📊</span>
        <div class="kpi-label">Taux de Risque</div>
        <div class="kpi-value orange">${d.inactive_risk_rate.toFixed(1)} %</div>
        <div class="kpi-sub">Inactivité prédite</div>
      </div>
      <div class="kpi-card purple">
        <span class="kpi-icon">🧠</span>
        <div class="kpi-label">Prob. Moy. Inactivité</div>
        <div class="kpi-value purple">${d.avg_inactive_probability.toFixed(3)}</div>
        <div class="kpi-sub">Score ML (0 – 1)</div>
      </div>
    `;
  } catch (err) {
    row.innerHTML = `<div class="spinner">Erreur : ${err.message}</div>`;
  }
}

// ── Inactive POS by Wilaya (bar) ─────────────────────────────────────────────
async function loadInactiveWilayaChart() {
  try {
    const data   = await fetchAPI('/ml/inactive-by-wilaya');
    const colors = data.map(d => d.highlighted ? COLORS.red : 'rgba(225,49,49,0.45)');

    if (chartInactiveWilaya) chartInactiveWilaya.destroy();
    chartInactiveWilaya = new Chart(document.getElementById('chart-inactive-wilaya'), {
      type: 'bar',
      data: {
        labels:   data.map(d => d.wilaya_name),
        datasets: [{
          label:           'Predicted Inactive POS',
          data:            data.map(d => d.predicted_inactive_pos),
          backgroundColor: colors,
          borderRadius:    5,
        }],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: GRID },
          y: { grid: { display: false }, ticks: { font: { size: 11 } } },
        },
      },
    });
  } catch (err) { console.error(err); }
}

// ── Status Donut ─────────────────────────────────────────────────────────────
async function loadStatusDonut() {
  try {
    const data = await fetchAPI('/ml/status-distribution');

    if (chartStatusDonut) chartStatusDonut.destroy();
    chartStatusDonut = new Chart(document.getElementById('chart-status-donut'), {
      type: 'doughnut',
      data: {
        labels:   data.map(d => d.status),
        datasets: [{
          data:            data.map(d => d.count),
          backgroundColor: [COLORS.green, COLORS.red],
          borderWidth:     2,
          borderColor:     '#1a1a2e',
          hoverOffset:     8,
        }],
      },
      options: {
        responsive: true,
        cutout: '62%',
        plugins: {
          legend: { position: 'bottom' },
          tooltip: {
            callbacks: {
              label: ctx => {
                const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
                const pct   = ((ctx.parsed / total) * 100).toFixed(1);
                return ` ${ctx.label} : ${ctx.parsed.toLocaleString('fr-DZ')} (${pct}%)`;
              },
            },
          },
        },
      },
    });
  } catch (err) { console.error(err); }
}

// ── Risk by Region (stacked bar) ─────────────────────────────────────────────
async function loadRiskRegionChart() {
  try {
    const data = await fetchAPI('/ml/risk-by-region');
    const regions = data.map(d => d.region);

    if (chartRiskRegion) chartRiskRegion.destroy();
    chartRiskRegion = new Chart(document.getElementById('chart-risk-region'), {
      type: 'bar',
      data: {
        labels: regions,
        datasets: [
          {
            label:           'Critical',
            data:            data.map(d => d['Critical'] || 0),
            backgroundColor: COLORS.red,
            borderRadius:    4,
          },
          {
            label:           'Warning',
            data:            data.map(d => d['Warning']  || 0),
            backgroundColor: COLORS.orange,
            borderRadius:    4,
          },
          {
            label:           'Normal',
            data:            data.map(d => d['Normal']   || 0),
            backgroundColor: COLORS.green,
            borderRadius:    4,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: { legend: { position: 'bottom' } },
        scales: {
          x: { grid: { display: false }, stacked: true },
          y: { grid: GRID, stacked: true },
        },
      },
    });
  } catch (err) { console.error(err); }
}

// ── Load all ─────────────────────────────────────────────────────────────────
async function loadAll() {
  await Promise.all([
    loadKPIs(),
    loadInactiveWilayaChart(),
    loadStatusDonut(),
    loadRiskRegionChart(),
  ]);
}

document.addEventListener('DOMContentLoaded', () => {
  loadAll();
  window.addEventListener('wilaya-changed', loadAll);
});
