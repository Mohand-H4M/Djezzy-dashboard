/*
   commercial.js  –  Page Commercial Performance
   ----------------------------------------------------------------
   Ce fichier gère :
     - Les 3 cartes KPI commerciales (ventes, activation J+0, ventes/POS)
     - Le graphique barres horizontales : Ventes par Wilaya (top 15)
     - Le graphique barres horizontales : Top 10 Points de Vente (POS)

   Dépendances : global.js (fetchAPI, COLORS, GRID), Chart.js
 */

// Références aux graphiques — stockées pour les détruire avant recréation
var chartSalesWilaya = null;
var chartTopPOS      = null;

// Formatage des ventes
// Les ventes sont stockées en milliards (Md) dans le CSV.
// Cette fonction les formate de façon lisible selon la magnitude :
//   >= 1 Md   -> "1.23 Md"
//   >= 0.001  -> "123.4 M"  (millions)
//   < 0.001   -> "12 K"     (milliers)
function fmtSales(n) {
  if (n >= 1)     return n.toFixed(2) + ' Md';
  if (n >= 0.001) return (n * 1000).toFixed(1) + ' M';
  return (n * 1000000).toFixed(0) + ' K';
}

//KPI Cards
// Affiche les 3 indicateurs commerciaux en haut de page :
//   - Ventes Totales Marketing  : montant total des ventes
//   - Taux d'Activation J+0     : % de SIM activées le jour même de la vente
//   - Ventes par POS            : montant moyen par point de vente
async function loadKPIs() {
  var row = document.getElementById('kpi-row');
  row.innerHTML = '<div class="spinner">Chargement...</div>';
  try {
    var d = await fetchAPI('/commercial/kpis');
    row.innerHTML =
      '<div class="kpi-card green">' +
        '<div class="kpi-label">Ventes Totales Marketing</div>' +
        '<div class="kpi-value green">' + fmtSales(d.total_sales) + '</div>' +
        '<div class="kpi-sub">Total marketing</div>' +
      '</div>' +
      '<div class="kpi-card orange">' +
        '<div class="kpi-label">Taux d\'Activation J+0</div>' +
        '<div class="kpi-value orange">' + d.same_day_activation_rate.toFixed(1) + ' %</div>' +
        '<div class="kpi-sub">Activation le jour meme</div>' +
      '</div>' +
      '<div class="kpi-card blue">' +
        '<div class="kpi-label">Ventes par POS</div>' +
        '<div class="kpi-value blue">' + d.sales_per_pos.toLocaleString('fr-DZ') + '</div>' +
        '<div class="kpi-sub">Moyenne par point de vente</div>' +
      '</div>';
  } catch (err) {
    row.innerHTML = '<div class="spinner">Erreur : ' + err.message + '</div>';
  }
}

//Graphique barres horizontales : Ventes par Wilaya
// Affiche les wilayas triées par montant de ventes décroissant.
// Les barres sont horizontales (indexAxis: 'y') pour que les noms de wilayas
// soient lisibles sur l'axe Y.
// L'axe X affiche les valeurs avec 2 décimales si < 1, 0 sinon.
async function loadSalesWilayaChart() {
  try {
    var data = await fetchAPI('/commercial/sales-by-wilaya');
    if (chartSalesWilaya) chartSalesWilaya.destroy();
    chartSalesWilaya = new Chart(document.getElementById('chart-sales-wilaya'), {
      type: 'bar',
      data: {
        labels: data.map(function(d) { return d.wilaya_name; }),
        datasets: [{
          label: 'Ventes totales',
          data:  data.map(function(d) { return d.total_sales; }),
          backgroundColor: 'rgba(225,49,49,0.45)',
          borderRadius: 5,
        }]
      },
      options: {
        indexAxis: 'y', // barres horizontales pour lire les noms de wilayas
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: {
            grid: GRID,
            ticks: {
              // Format adaptatif : 2 décimales pour les petites valeurs
              callback: function(v) { return Number(v).toFixed(v < 1 ? 2 : 0); }
            }
          },
          y: {
            grid: { display: false },
            ticks: { font: { size: 11 } }
          }
        }
      }
    });
  } catch (err) { console.error(err); }
}

//Graphique barres horizontales : Top 10 Points de Vente
// Affiche les 10 meilleurs POS (Points de Vente) par montant de ventes.
// pdv_subno est l'identifiant du point de vente (ex: numéro de compte distributeur).
// Les barres sont également horizontales pour la lisibilité des identifiants.
async function loadTopPOSChart() {
  try {
    var data = await fetchAPI('/commercial/top-pos');
    if (chartTopPOS) chartTopPOS.destroy();

    // Couleur de barre : orange si la wilaya est mise en valeur, bleu sinon
    var bgColors = data.map(function(d) {
      return d.highlighted ? 'rgba(243,156,18,0.85)' : 'rgba(52,152,219,0.7)';
    });
    var borderColors = data.map(function(d) {
      return d.highlighted ? COLORS.orange : COLORS.blue;
    });

    chartTopPOS = new Chart(document.getElementById('chart-top-pos'), {
      type: 'bar',
      data: {
        labels: data.map(function(d) { return d.pdv_subno; }),
        datasets: [{
          label: 'Ventes par POS',
          data:  data.map(function(d) { return d.sales_amount; }),
          backgroundColor: bgColors,
          borderColor:     borderColors,
          borderWidth: 1,
          borderRadius: 5,
        }]
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { size: 10 }, maxRotation: 45, minRotation: 30 },
          },
          y: { grid: GRID },
        }
      }
    });
  } catch (err) { console.error(err); }
}

// Chargement simultané de tous les éléments 
async function loadAll() {
  await Promise.all([loadKPIs(), loadSalesWilayaChart(), loadTopPOSChart()]);
}

//Initialisation au chargement de la page 
document.addEventListener('DOMContentLoaded', function() {
  loadAll(); // premier chargement

  // Recharge tout quand l'utilisateur change de wilaya dans le sélecteur
  window.addEventListener('wilaya-changed', loadAll);
});
