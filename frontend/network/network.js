/* ================================================================
   NETWORK PERFORMANCE PAGE – network.js
   ================================================================ */

let chartTraffic = null;
let chartTech    = null;
let chartCDR     = null;
let chartRisk    = null;

// ── KPI Cards ────────────────────────────────────────────────────────────────
async function loadKPIs() {
  const row = document.getElementById('kpi-row');
  row.innerHTML = '<div class="spinner">Chargement...</div>';
  try {
    const d = await fetchAPI('/network/kpis');
    row.innerHTML = `
      <div class="kpi-card blue">
        <span class="kpi-icon">📱</span>
        <div class="kpi-label">Trafic Moyen / Utilisateur</div>
        <div class="kpi-value blue">${d.avg_traffic_per_user} GB</div>
        <div class="kpi-sub">Consommation moyenne</div>
      </div>
      <div class="kpi-card">
        <span class="kpi-icon">📉</span>
        <div class="kpi-label">CDR – Call Drop Rate</div>
        <div class="kpi-value">${d.cdr} %</div>
        <div class="kpi-sub">Objectif &lt; 2.0 %</div>
      </div>
      <div class="kpi-card green">
        <span class="kpi-icon">✅</span>
        <div class="kpi-label">CSSR – Call Setup Success</div>
        <div class="kpi-value green">${d.cssr} %</div>
        <div class="kpi-sub">Objectif &gt; 95 %</div>
      </div>
    `;
  } catch (err) {
    row.innerHTML = `<div class="spinner">Erreur : ${err.message}</div>`;
  }
}

// ── Avg Traffic per User (line) ──────────────────────────────────────────────
async function loadTrafficChart() {
  try {
    const data = await fetchAPI('/network/traffic-monthly');
    if (chartTraffic) chartTraffic.destroy();
    chartTraffic = new Chart(document.getElementById('chart-traffic'), {
      type: 'line',
      data: {
        labels:   data.map(d => d.month),
        datasets: [{
          label: 'GB / utilisateur',
          data:  data.map(d => d.value),
          borderColor:     COLORS.blue,
          backgroundColor: 'rgba(52,152,219,0.12)',
          fill: true, tension: 0.4,
          pointRadius: 4, pointBackgroundColor: COLORS.blue,
        }],
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: GRID },
          y: { grid: GRID, ticks: { callback: v => v + ' GB' } },
        },
      },
    });
  } catch (err) { console.error(err); }
}

// ── Technology Donut ─────────────────────────────────────────────────────────
async function loadTechChart() {
  try {
    const data = await fetchAPI('/network/technology');
    const techColors = { '5G': COLORS.purple, '4G': COLORS.blue, '3G': COLORS.orange, '2G': COLORS.green };

    if (chartTech) chartTech.destroy();
    chartTech = new Chart(document.getElementById('chart-tech'), {
      type: 'doughnut',
      data: {
        labels:   data.map(d => d.tech),
        datasets: [{
          data:            data.map(d => d.count),
          backgroundColor: data.map(d => techColors[d.tech] || COLORS.muted),
          borderWidth:     2,
          borderColor:     '#1a1a2e',
          hoverOffset:     8,
        }],
      },
      options: {
        responsive: true,
        cutout: '62%',
        plugins: { legend: { position: 'bottom' } },
      },
    });
  } catch (err) { console.error(err); }
}

// ── CDR Line Chart ───────────────────────────────────────────────────────────
async function loadCDRChart() {
  try {
    const data = await fetchAPI('/network/cdr-monthly');
    if (chartCDR) chartCDR.destroy();
    chartCDR = new Chart(document.getElementById('chart-cdr'), {
      type: 'line',
      data: {
        labels:   data.map(d => d.month),
        datasets: [
          {
            label:           'CDR (%)',
            data:            data.map(d => d.value),
            borderColor:     COLORS.red,
            backgroundColor: 'rgba(225,49,49,0.1)',
            fill: true, tension: 0.4,
            pointRadius: 4, pointBackgroundColor: COLORS.red,
          },
          {
            label:       'Objectif (2.0%)',
            data:        Array(12).fill(2.0),
            borderColor: 'rgba(255,255,255,0.25)',
            borderDash:  [6, 4],
            pointRadius: 0,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: { legend: { position: 'bottom' } },
        scales: {
          x: { grid: GRID },
          y: { grid: GRID, min: 0, max: 4, ticks: { callback: v => v + '%' } },
        },
      },
    });
  } catch (err) { console.error(err); }
}

// ── Risk Probability Bar Chart ───────────────────────────────────────────────
async function loadRiskChart() {
  try {
    const data = await fetchAPI('/network/risk-probability');
    const riskColors = { Critical: COLORS.red, Warning: COLORS.orange, Normal: COLORS.green };

    if (chartRisk) chartRisk.destroy();
    chartRisk = new Chart(document.getElementById('chart-risk'), {
      type: 'bar',
      data: {
        labels:   data.map(d => d.level),
        datasets: [{
          label:           'Probabilité Moy.',
          data:            data.map(d => d.avg_probability),
          backgroundColor: data.map(d => riskColors[d.level] || COLORS.blue),
          borderRadius:    8,
        }],
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false } },
          y: { grid: GRID, min: 0, max: 1, ticks: { callback: v => (v * 100).toFixed(0) + '%' } },
        },
      },
    });
  } catch (err) { console.error(err); }
}

// ── Load all ─────────────────────────────────────────────────────────────────
async function loadAll() {
  await Promise.all([
    loadKPIs(),
    loadTrafficChart(),
    loadTechChart(),
    loadCDRChart(),
    loadRiskChart(),
  ]);
}

document.addEventListener('DOMContentLoaded', () => {
  loadAll();
  window.addEventListener('wilaya-changed', loadAll);
});
