/* NETWORK PERFORMANCE PAGE */
var chartTraffic = null;
var chartTech    = null;
var chartCDR     = null;
var chartRisk    = null;

async function loadKPIs() {
  var row = document.getElementById('kpi-row');
  row.innerHTML = '<div class="spinner">Chargement...</div>';
  try {
    var d = await fetchAPI('/network/kpis');
    var cdrColor  = d.cdr  <  2.0 ? 'green' : 'red';
    var cssrColor = d.cssr >= 95   ? 'green' : 'orange';
    row.innerHTML =
      '<div class="kpi-card blue">' +
        '<span class="kpi-icon">&#128241;</span>' +
        '<div class="kpi-label">Trafic Moyen / Utilisateur</div>' +
        '<div class="kpi-value blue">' + d.avg_traffic_per_user + ' GB</div>' +
        '<div class="kpi-sub">Consommation moyenne</div>' +
      '</div>' +
      '<div class="kpi-card ' + cdrColor + '">' +
        '<span class="kpi-icon">&#128201;</span>' +
        '<div class="kpi-label">CDR - Call Drop Rate</div>' +
        '<div class="kpi-value ' + cdrColor + '">' + d.cdr + ' %</div>' +
        '<div class="kpi-sub">Objectif &lt; 2.0 %</div>' +
      '</div>' +
      '<div class="kpi-card ' + cssrColor + '">' +
        '<span class="kpi-icon">&#9989;</span>' +
        '<div class="kpi-label">CSSR - Call Setup Success</div>' +
        '<div class="kpi-value ' + cssrColor + '">' + d.cssr + ' %</div>' +
        '<div class="kpi-sub">Objectif &gt; 95 %</div>' +
      '</div>';
  } catch (err) {
    row.innerHTML = '<div class="spinner">Erreur : ' + err.message + '</div>';
  }
}

async function loadTrafficChart() {
  try {
    var data = await fetchAPI('/network/traffic-monthly');
    if (chartTraffic) chartTraffic.destroy();
    chartTraffic = new Chart(document.getElementById('chart-traffic'), {
      type: 'line',
      data: { labels: data.map(function(d){return d.month;}), datasets: [{
        label: 'GB / utilisateur', data: data.map(function(d){return d.value;}),
        borderColor: COLORS.blue, backgroundColor: 'rgba(52,152,219,0.12)',
        fill: true, tension: 0.4, pointRadius: 4, pointBackgroundColor: COLORS.blue
      }]},
      options: { responsive: true, plugins: { legend: { display: false } },
        scales: { x: { grid: GRID }, y: { grid: GRID, ticks: { callback: function(v){return v+' GB';} } } } }
    });
  } catch (err) { console.error(err); }
}

async function loadTechChart() {
  try {
    var data = await fetchAPI('/network/technology');
    var techColors = { '5G': COLORS.purple, '4G': COLORS.blue, '3G': COLORS.orange, '2G': COLORS.green };
    if (chartTech) chartTech.destroy();
    chartTech = new Chart(document.getElementById('chart-tech'), {
      type: 'doughnut',
      data: { labels: data.map(function(d){return d.tech;}), datasets: [{
        data: data.map(function(d){return d.count;}),
        backgroundColor: data.map(function(d){return techColors[d.tech]||COLORS.muted;}),
        borderWidth: 2, borderColor: '#1a1a2e', hoverOffset: 8
      }]},
      options: { responsive: true, cutout: '62%', plugins: { legend: { position: 'bottom' } } }
    });
  } catch (err) { console.error(err); }
}

async function loadCDRChart() {
  try {
    var data = await fetchAPI('/network/cdr-monthly');
    if (chartCDR) chartCDR.destroy();
    chartCDR = new Chart(document.getElementById('chart-cdr'), {
      type: 'line',
      data: { labels: data.map(function(d){return d.month;}), datasets: [
        { label: 'CDR (%)', data: data.map(function(d){return d.value;}),
          borderColor: COLORS.red, backgroundColor: 'rgba(225,49,49,0.1)',
          fill: true, tension: 0.4, pointRadius: 4, pointBackgroundColor: COLORS.red },
        { label: 'Objectif (2.0%)', data: Array(data.length).fill(2.0),
          borderColor: 'rgba(255,255,255,0.25)', borderDash: [6,4], pointRadius: 0 }
      ]},
      options: { responsive: true, plugins: { legend: { position: 'bottom' } },
        scales: { x: { grid: GRID }, y: { grid: GRID, min: 0, max: 4,
          ticks: { callback: function(v){return v+'%';} } } } }
    });
  } catch (err) { console.error(err); }
}

async function loadRiskChart() {
  try {
    var data = await fetchAPI('/network/risk-probability');
    var riskColors = { Critical: COLORS.red, Warning: COLORS.orange, Normal: COLORS.green };
    if (chartRisk) chartRisk.destroy();
    chartRisk = new Chart(document.getElementById('chart-risk'), {
      type: 'bar',
      data: { labels: data.map(function(d){return d.level;}), datasets: [{
        label: 'Probabilite Moy.', data: data.map(function(d){return d.avg_probability;}),
        backgroundColor: data.map(function(d){return riskColors[d.level]||COLORS.blue;}),
        borderRadius: 8
      }]},
      options: { responsive: true, plugins: { legend: { display: false } },
        scales: { x: { grid: { display: false } }, y: { grid: GRID, min: 0, max: 1,
          ticks: { callback: function(v){return (v*100).toFixed(0)+'%';} } } } }
    });
  } catch (err) { console.error(err); }
}

async function loadAll() {
  await Promise.all([loadKPIs(), loadTrafficChart(), loadTechChart(), loadCDRChart(), loadRiskChart()]);
}

document.addEventListener('DOMContentLoaded', function() {
  loadAll();
  window.addEventListener('wilaya-changed', loadAll);
});
