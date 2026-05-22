/*
   ml.js  –  Page POS Inactivity Prediction (Machine Learning)
   Ce fichier gère :
     - Les 5 cartes KPI ML (total POS, inactifs prédits, actifs prédits,
       taux de risque, probabilité moyenne)
     - Le graphique barres verticales : Top 15 wilayas par POS inactifs prédits
     - Le graphique anneau (donut)    : Répartition Actifs / Inactifs prédits
     - Le graphique barres empilées   : Risque par Région (CENTRE/EST/OUEST)

   Contexte ML :
     Le modèle prédit pour chaque POS une probabilité d'inactivité (0 à 1).
     Selon cette probabilité, chaque POS est classé :
       Critical : prob >= 0.6  -> risque élevé (rouge)
       Warning  : prob >= 0.4  -> risque modéré (orange)
       Normal   : prob <  0.4  -> risque faible (vert)

   Dépendances : global.js (fetchAPI, COLORS, GRID), Chart.js
 */

// Références aux graphiques — stockées pour les détruire avant recréation
let chartInactiveWilaya = null;
let chartStatusDonut    = null;
let chartRiskRegion     = null;

//KPI Cards
// Affiche les 5 indicateurs ML en haut de page.
// Toutes les valeurs viennent du backend (calculs sur bts_counts_by_wilaya.csv).
async function loadKPIs() {
  const row = document.getElementById('kpi-row');
  row.innerHTML = '<div class="spinner">Chargement...</div>';
  try {
    const d = await fetchAPI('/ml/kpis');
    row.innerHTML = `
      <div class="kpi-card blue">
        <div class="kpi-label">Total POS</div>
        <div class="kpi-value blue">${d.total_pos.toLocaleString('fr-DZ')}</div>
        <div class="kpi-sub">Réseau national</div>
      </div>

      <!-- POS que le modèle prédit comme inactifs -->
      <div class="kpi-card">
        <div class="kpi-label">POS Inactifs Prédits</div>
        <div class="kpi-value">${d.predicted_inactive_pos.toLocaleString('fr-DZ')}</div>
        <div class="kpi-sub">${d.inactive_risk_rate.toFixed(1)} % du réseau</div>
      </div>

      <!-- POS que le modèle prédit comme toujours actifs -->
      <div class="kpi-card green">
        <div class="kpi-label">POS Actifs Prédits</div>
        <div class="kpi-value green">${d.predicted_active_pos.toLocaleString('fr-DZ')}</div>
        <div class="kpi-sub">${(100 - d.inactive_risk_rate).toFixed(1)} % du réseau</div>
      </div>

      <!-- Pourcentage de POS à risque sur le total -->
      <div class="kpi-card orange">
        <div class="kpi-label">Taux de Risque</div>
        <div class="kpi-value orange">${d.inactive_risk_rate.toFixed(1)} %</div>
        <div class="kpi-sub">Inactivité prédite</div>
      </div>

      <!-- Score moyen du modèle ML (entre 0 et 1) -->
      <div class="kpi-card purple">
        <div class="kpi-label">Prob. Moy. Inactivité</div>
        <div class="kpi-value purple">${d.avg_inactive_probability.toFixed(3)}</div>
        <div class="kpi-sub">Score ML (0 – 1)</div>
      </div>
    `;
  } catch (err) {
    row.innerHTML = `<div class="spinner">Erreur : ${err.message}</div>`;
  }
}

//Graphique barres verticales : Top 15 wilayas par POS inactifs 
// Affiche toujours les 15 wilayas avec le plus grand nombre de POS inactifs prédits.
// Si une wilaya est sélectionnée dans le filtre, sa barre est en rouge vif ;
// les autres sont en rouge transparent pour la distinguer visuellement.
// Note : on ne filtre PAS par wilaya côté backend pour garder les 15 meilleures.
async function loadInactiveWilayaChart() {
  try {
    const data   = await fetchAPI('/ml/inactive-by-wilaya');
    // Barre rouge vif pour la wilaya sélectionnée, rouge transparent pour les autres
    const colors = data.map(d => d.highlighted ? COLORS.red : 'rgba(225,49,49,0.45)');

    if (chartInactiveWilaya) chartInactiveWilaya.destroy();
    chartInactiveWilaya = new Chart(document.getElementById('chart-inactive-wilaya'), {
      type: 'bar',
      data: {
        labels: data.map(d => d.wilaya_name),
        datasets: [{
          label:'Predicted Inactive POS',
          data:data.map(d => d.predicted_inactive_pos),
          backgroundColor: colors,
          borderRadius:5,
        }],
      },
      options: {
        responsive: true, // barres verticales (pas de indexAxis: 'y')
        plugins: { legend: { display: false } },
        scales: {
          x: {
            grid: { display: false },
            // Noms de wilayas inclinés pour éviter le chevauchement
            ticks: { font: { size: 10 }, maxRotation: 45, minRotation: 30 },
          },
          y: { grid: GRID },
        },
      },
    });
  } catch (err) { console.error(err); }
}

// Graphique anneau : Répartition Actifs / Inactifs prédits 
// Montre visuellement la proportion de POS actifs vs inactifs dans le réseau.
// Le tooltip affiche le nombre exact et le pourcentage pour chaque segment.
// cutout: '62%' donne la forme d'anneau (donut).
async function loadStatusDonut() {
  try {
    const data = await fetchAPI('/ml/status-distribution');

    if (chartStatusDonut) chartStatusDonut.destroy();
    chartStatusDonut = new Chart(document.getElementById('chart-status-donut'), {
      type: 'doughnut',
      data: {
        labels: data.map(d => d.status),
        datasets: [{
          data: data.map(d => d.count),
          backgroundColor: [COLORS.green, COLORS.red], // vert=actif, rouge=inactif
          borderWidth:  2,
          borderColor:'#1a1a2e',
          hoverOffset:  8,
        }],
      },
      options: {
        responsive: true,
        cutout: '62%',
        plugins: {
          legend: { position: 'bottom' },
          tooltip: {
            callbacks: {
              // Personnalise le tooltip pour afficher "Actifs : 1 234 (78.5%)"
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

// Graphique barres empilées : Risque par Région
// Affiche pour chaque région (CENTRE, EST, OUEST) le nombre de POS
// par niveau de risque, sous forme de barres empilées.
// Chaque couleur représente un niveau : rouge=Critical, orange=Warning, vert=Normal.
// Note importante : ce graphique n'est PAS filtré par wilaya (voir backend ml.js)
// car filtrer par wilaya ne laisserait qu'une seule région visible.
async function loadRiskRegionChart() {
  try {
    const data = await fetchAPI('/ml/risk-by-region');
    const regions = data.map(d => d.region); // ['CENTRE', 'EST', 'OUEST']

    if (chartRiskRegion) chartRiskRegion.destroy();
    chartRiskRegion = new Chart(document.getElementById('chart-risk-region'), {
      type: 'bar',
      data: {
        labels: regions,
        datasets: [
          // Une série par niveau de risque, empilées dans la même barre
          {
            label:'Critical',
            data: data.map(d => d['Critical'] || 0),
            backgroundColor: COLORS.red,
            borderRadius: 4,
          },
          {
            label: 'Warning',
            data: data.map(d => d['Warning']  || 0),
            backgroundColor: COLORS.orange,
            borderRadius: 4,
          },
          {
            label: 'Normal',
            data: data.map(d => d['Normal']   || 0),
            backgroundColor:COLORS.green,
            borderRadius:  4,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: { legend: { position: 'bottom' } },
        scales: {
          // stacked: true empile les barres au lieu de les juxtaposer
          x: { grid: { display: false }, stacked: true },
          y: { grid: GRID, stacked: true },
        },
      },
    });
  } catch (err) { console.error(err); }
}

//Chargement simultané de tous les éléments
// Lance les 4 fonctions en parallèle pour minimiser le temps de chargement
async function loadAll() {
  await Promise.all([
    loadKPIs(),
    loadInactiveWilayaChart(),
    loadStatusDonut(),
    loadRiskRegionChart(),
  ]);
}

// Initialisation au chargement de la page
document.addEventListener('DOMContentLoaded', () => {
  loadAll(); // premier chargement au démarrage

  // Recharge tout quand l'utilisateur change de wilaya dans le sélecteur
  // (sauf le graphique Risque par Région qui est toujours national)
  window.addEventListener('wilaya-changed', loadAll);
});
