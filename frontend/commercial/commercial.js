/* COMMERCIAL PERFORMANCE PAGE */
var chartSalesWilaya = null;
var chartTopPOS      = null;

function fmtSales(n) {
  if (n >= 1)     return n.toFixed(2) + ' Md';
  if (n >= 0.001) return (n * 1000).toFixed(1) + ' M';
  return (n * 1000000).toFixed(0) + ' K';
}

async function loadKPIs() {
  var row = document.getElementById('kpi-row');
  row.innerHTML = '<div class="spinner">Chargement...</div>';
  try {
    var d = await fetchAPI('/commercial/kpis');
    row.innerHTML =
      '<div class="kpi-card green">' +
        '<span class="kpi-icon">&#128181;</span>' +
        '<div class="kpi-label">Ventes Totales Marketing</div>' +
        '<div class="kpi-value green">' + fmtSales(d.total_sales) + '</div>' +
        '<div class="kpi-sub">Total marketing</div>' +
      '</div>' +
      '<div class="kpi-card orange">' +
        '<span class="kpi-icon">&#9889;</span>' +
        '<div class="kpi-label">Taux d\'Activation J+0</div>' +
        '<div class="kpi-value orange">' + d.same_day_activation_rate.toFixed(1) + ' %</div>' +
        '<div class="kpi-sub">Activation le jour meme</div>' +
      '</div>' +
      '<div class="kpi-card blue">' +
        '<span class="kpi-icon">&#127978;</span>' +
        '<div class="kpi-label">Ventes par POS</div>' +
        '<div class="kpi-value blue">' + d.sales_per_pos.toLocaleString('fr-DZ') + '</div>' +
        '<div class="kpi-sub">Moyenne par point de vente</div>' +
      '</div>';
  } catch (err) {
    row.innerHTML = '<div class="spinner">Erreur : ' + err.message + '</div>';
  }
}

async function loadSalesWilayaChart() {
  try {
    var data = await fetchAPI('/commercial/sales-by-wilaya');
    if (chartSalesWilaya) chartSalesWilaya.destroy();
    chartSalesWilaya = new Chart(document.getElementById('chart-sales-wilaya'), {
      type: 'bar',
      data: { labels: data.map(function(d){return d.wilaya_name;}), datasets: [{
        label: 'Ventes totales', data: data.map(function(d){return d.total_sales;}),
        backgroundColor: 'rgba(225,49,49,0.45)', borderRadius: 5
      }]},
      options: { indexAxis: 'y', responsive: true, plugins: { legend: { display: false } },
        scales: { x: { grid: GRID, ticks: { callback: function(v){return Number(v).toFixed(v<1?2:0);} } },
          y: { grid: { display: false }, ticks: { font: { size: 11 } } } } }
    });
  } catch (err) { console.error(err); }
}

async function loadTopPOSChart() {
  try {
    var data = await fetchAPI('/commercial/top-pos');
    if (chartTopPOS) chartTopPOS.destroy();
    chartTopPOS = new Chart(document.getElementById('chart-top-pos'), {
      type: 'bar',
      data: { labels: data.map(function(d){return d.pdv_subno;}), datasets: [{
        label: 'Ventes par POS', data: data.map(function(d){return d.sales_amount;}),
        backgroundColor: 'rgba(52,152,219,0.7)', borderColor: COLORS.blue,
        borderWidth: 1, borderRadius: 5
      }]},
      options: { indexAxis: 'y', responsive: true, plugins: { legend: { display: false } },
        scales: { x: { grid: GRID }, y: { grid: { display: false }, ticks: { font: { size: 10 } } } } }
    });
  } catch (err) { console.error(err); }
}

async function loadAll() {
  await Promise.all([loadKPIs(), loadSalesWilayaChart(), loadTopPOSChart()]);
}

document.addEventListener('DOMContentLoaded', function() {
  loadAll();
  window.addEventListener('wilaya-changed', loadAll);
});
