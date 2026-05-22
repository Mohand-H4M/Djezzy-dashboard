/* 
   network.js  –  Page Network Performance

   Ce fichier gère :
     - Les 3 cartes KPI réseau (Trafic/user, CDR, CSSR)
     - Le graphique ligne  : Trafic moyen par utilisateur (GB)
     - Le graphique anneau : Répartition des BTS par technologie (2G/3G/4G/5G)
     - Le graphique ligne  : Evolution du CDR avec ligne objectif
     - Le graphique barres : Probabilité d'inactivité par niveau de risque

   Indicateurs réseau clés :
     CDR  (Call Drop Rate)          : % d'appels qui se coupent (objectif < 2%)
     CSSR (Call Setup Success Rate) : % d'appels établis avec succès (objectif > 95%)

   Dépendances : global.js (fetchAPI, COLORS, GRID), Chart.js
*/

// Références aux graphiques — stockées pour les détruire avant recréation
var chartTraffic = null;
var chartTech = null;
var chartCDR = null;
var chartRisk = null;

// KPI Cards 
// Affiche les 3 indicateurs réseau en haut de page.
// La couleur des cartes change dynamiquement selon les seuils :
//   CDR  : vert si < 2.0%, rouge sinon (un CDR élevé = problème)
//   CSSR : vert si >= 95%, orange sinon (un CSSR bas = problème)
async function loadKPIs() {
  var row = document.getElementById('kpi-row');
  row.innerHTML = '<div class="spinner">Chargement...</div>';
  try {
    var d = await fetchAPI('/network/kpis');
    var cdrColor = d.cdr  <  2.0 ? 'green' : 'red';    // bon si coupures < 2%
    var cssrColor = d.cssr >= 95   ? 'green' : 'orange'; // bon si succès >= 95%
    row.innerHTML =
      '<div class="kpi-card blue">' +
        '<div class="kpi-label">Trafic Moyen / Utilisateur</div>' +
        '<div class="kpi-value blue">' + d.avg_traffic_per_user + ' GB</div>' +
        '<div class="kpi-sub">Consommation moyenne</div>' +
      '</div>' +
      '<div class="kpi-card ' + cdrColor + '">' +
        '<div class="kpi-label">CDR - Call Drop Rate</div>' +
        '<div class="kpi-value ' + cdrColor + '">' + d.cdr + ' %</div>' +
        '<div class="kpi-sub">Objectif &lt; 2.0 %</div>' +
      '</div>' +
      '<div class="kpi-card ' + cssrColor + '">' +
        '<div class="kpi-label">CSSR - Call Setup Success</div>' +
        '<div class="kpi-value ' + cssrColor + '">' + d.cssr + ' %</div>' +
        '<div class="kpi-sub">Objectif &gt; 95 %</div>' +
      '</div>';
  } catch (err) {
    row.innerHTML = '<div class="spinner">Erreur : ' + err.message + '</div>';
  }
}

// Graphique ligne : Trafic moyen par utilisateur 
// Montre l'évolution du volume de données consommé par abonné au fil du temps.
// Une hausse indique une croissance de l'usage data des clients.
async function loadTrafficChart() {
  try {
    var data = await fetchAPI('/network/traffic-monthly');
    if (chartTraffic) chartTraffic.destroy();
    chartTraffic = new Chart(document.getElementById('chart-traffic'), {
      type: 'line',
      data: {
        labels: data.map(function(d) { return d.month; }),
        datasets: [{
          label:'GB / utilisateur',
          data: data.map(function(d) { return d.value; }),
          borderColor: COLORS.blue,
          backgroundColor: 'rgba(52,152,219,0.12)',
          fill: true,
          tension: 0.4,  // courbe lissée
          pointRadius: 4,
          pointBackgroundColor: COLORS.blue,
        }]
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: GRID },
          y: {
            grid: GRID,
            ticks: { callback: function(v) { return v + ' GB'; } }
          }
        }
      }
    });
  } catch (err) { console.error(err); }
}

// Graphique anneau : Répartition BTS par technologie 
// Montre la proportion de chaque génération réseau (2G/3G/4G/5G).
// Chaque technologie a une couleur distincte définie dans techColors.
// cutout: '62%' donne la forme d'anneau (donut) plutôt que camembert plein.
async function loadTechChart() {
  try {
    var data = await fetchAPI('/network/technology');
    // Couleur par génération réseau
    var techColors = { '5G': COLORS.purple, '4G': COLORS.blue, '3G': COLORS.orange, '2G': COLORS.green };
    if (chartTech) chartTech.destroy();
    chartTech = new Chart(document.getElementById('chart-tech'), {
      type: 'doughnut',
      data: {
        labels: data.map(function(d) { return d.tech; }),
        datasets: [{
          data: data.map(function(d) { return d.count; }),
          backgroundColor: data.map(function(d) { return techColors[d.tech] || COLORS.muted; }),
          borderWidth: 2,
          borderColor: '#1a1a2e', // séparation entre les secteurs
          hoverOffset: 8,
        }]
      },
      options: {
        responsive: true,
        cutout: '62%', // trou central = forme anneau
        plugins: { legend: { position: 'bottom' } }
      }
    });
  } catch (err) { console.error(err); }
}

// Graphique ligne : Evolution du CDR 
// Affiche le taux de coupure d'appels (CDR) par date.
// Une ligne en pointillés représente l'objectif à ne pas dépasser (2.0%).
// L'axe Y est fixé entre 0 et 4% pour faciliter la lecture.
async function loadCDRChart() {
  try {
    var data = await fetchAPI('/network/cdr-monthly');
    if (chartCDR) chartCDR.destroy();
    chartCDR = new Chart(document.getElementById('chart-cdr'), {
      type: 'line',
      data: {
        labels: data.map(function(d) { return d.month; }),
        datasets: [
          // Courbe principale : valeurs réelles du CDR
          {
            label: 'CDR (%)',
            data:  data.map(function(d) { return d.value; }),
            borderColor:          COLORS.red,
            backgroundColor:      'rgba(225,49,49,0.1)',
            fill: true, tension: 0.4, pointRadius: 4,
            pointBackgroundColor: COLORS.red,
          },
          // Ligne horizontale de référence (objectif)
          {
            label: 'Objectif (2.0%)',
            data: Array(data.length).fill(2.0), // même valeur sur toute la longueur
            borderColor: 'rgba(255,255,255,0.25)',
            borderDash: [6, 4], // pointillés
            pointRadius: 0,      // pas de points sur cette ligne
          }
        ]
      },
      options: {
        responsive: true,
        plugins: { legend: { position: 'bottom' } },
        scales: {
          x: { grid: GRID },
          y: {
            grid: GRID,
            min: 0, max: 4, // fixe l'axe pour que la ligne objectif soit bien visible
            ticks: { callback: function(v) { return v + '%'; } }
          }
        }
      }
    });
  } catch (err) { console.error(err); }
}

// Graphique barres : Probabilité d'inactivité par niveau de risque 
// Affiche la probabilité ML moyenne pour chaque niveau (Critical/Warning/Normal).
// Les barres sont colorées selon le niveau : rouge, orange, vert.
// L'axe Y va de 0 à 1 (score de probabilité), affiché en pourcentage.
async function loadRiskChart() {
  try {
    var data = await fetchAPI('/network/risk-probability');
    var riskColors = { Critical: COLORS.red, Warning: COLORS.orange, Normal: COLORS.green };
    if (chartRisk) chartRisk.destroy();
    chartRisk = new Chart(document.getElementById('chart-risk'), {
      type: 'bar',
      data: {
        labels: data.map(function(d) { return d.level; }),
        datasets: [{
          label:'Probabilite Moy.',
          data: data.map(function(d) { return d.avg_probability; }),
          backgroundColor: data.map(function(d) { return riskColors[d.level] || COLORS.blue; }),
          borderRadius: 8,
        }]
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false } },
          y: {
            grid: GRID,
            min: 0, max: 1,
            // Convertit la probabilité (0-1) en pourcentage pour l'affichage
            ticks: { callback: function(v) { return (v * 100).toFixed(0) + '%'; } }
          }
        }
      }
    });
  } catch (err) { console.error(err); }
}

// Chargement simultané de tous les éléments
// Promise.all lance les 5 fonctions en parallèle pour minimiser le temps d'attente
async function loadAll() {
  await Promise.all([loadKPIs(), loadTrafficChart(), loadTechChart(), loadCDRChart(), loadRiskChart()]);
}

// Initialisation au chargement de la page
document.addEventListener('DOMContentLoaded', function() {
  loadAll(); // premier chargement

  // Recharge tout quand l'utilisateur change de wilaya dans le sélecteur
  window.addEventListener('wilaya-changed', loadAll);
});
