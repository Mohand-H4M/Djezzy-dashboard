/*
   routes/ml.js  –  Routes API de la page POS Inactivity Prediction
   ----------------------------------------------------------------
   Cette page présente les résultats d'un modèle Machine Learning
   qui prédit quels Points de Vente (POS) risquent de devenir inactifs.

   Endpoints disponibles :
     GET /api/ml/kpis               -> 5 KPIs ML (total POS, inactifs prédits, etc.)
     GET /api/ml/inactive-by-wilaya -> top 15 wilayas par nombre de POS inactifs prédits
     GET /api/ml/status-distribution-> répartition actifs / inactifs (donut)
     GET /api/ml/risk-levels        -> nombre de POS par niveau de risque
     GET /api/ml/risk-by-region     -> POS par région et niveau de risque (barres empilées)

   Niveaux de risque ML :
     Critical  : probabilité d'inactivité >= 0.6  (rouge)
     Warning   : probabilité d'inactivité >= 0.4  (orange)
     Normal    : probabilité d'inactivité < 0.4   (vert)
 */

const express = require('express');
const router  = express.Router();
const { loadCSV, filterByWilaya, num, sumRows, weightedAvgRows } = require('../utils/dataLoader');

//GET /api/ml/kpis
// Retourne les 5 KPIs affichés en haut de la page ML :
//   - total_pos : nombre total de POS dans le réseau
//   - predicted_inactive_pos : POS que le modèle prédit comme inactifs
//   - predicted_active_pos : POS que le modèle prédit comme actifs
//   - inactive_risk_rate : % de POS inactifs sur le total (taux de risque)
//   - avg_inactive_probability : probabilité moyenne d'inactivité (score ML entre 0 et 1)
router.get('/kpis', async (req, res) => {
  try {
    const data = await loadCSV('bts_counts_by_wilaya.csv');
    const rows = filterByWilaya(data, req.query.wilaya);

    const totalPos = sumRows(rows, 'total_pos');
    const predictedInactive = sumRows(rows, 'predicted_inactive_pos');
    const predictedActive = sumRows(rows, 'predicted_active_pos');

    // Taux de risque = POS inactifs / POS total * 100
    const inactiveRiskRate  = totalPos ? (predictedInactive / totalPos) * 100 : 0;

    res.json({
      total_pos: Math.round(totalPos),
      predicted_inactive_pos: Math.round(predictedInactive),
      predicted_active_pos: Math.round(predictedActive),
      inactive_risk_rate: parseFloat(inactiveRiskRate.toFixed(2)),
      // Moyenne pondérée par total_pos : les grandes wilayas ont plus de poids
      avg_inactive_probability: parseFloat(weightedAvgRows(rows, 'avg_inactive_probability', 'total_pos').toFixed(3)),
    });
  } catch(err){ res.status(500).json({error:err.message}); }
});

//GET /api/ml/inactive-by-wilaya
// Retourne toujours le top 15 des wilayas avec le plus de POS inactifs prédits.
// Si une wilaya est sélectionnée dans le filtre, sa barre est mise en valeur (highlighted).
// Note : on n'applique PAS le filtre par wilaya ici pour toujours voir les 15 meilleures.
router.get('/inactive-by-wilaya', async (req, res) => {
  try {
    const data = await loadCSV('bts_counts_by_wilaya.csv');
    const wilaya = req.query.wilaya;

    // Toujours top 15 sur l'ensemble des données, la wilaya sélectionnée est mise en valeur
    const sorted = [...data]
      .sort((a,b) => parseFloat(b.predicted_inactive_pos) - parseFloat(a.predicted_inactive_pos))
      .slice(0, 15)
      .map(r => ({
        wilaya_name: r.wilaya_name,
        predicted_inactive_pos: Math.round(parseFloat(r.predicted_inactive_pos)),
        // highlighted = true seulement si cette wilaya est celle sélectionnée dans le filtre
        highlighted: (!wilaya || wilaya === 'all') ? false : r.wilaya_name === wilaya,
      }));

    res.json(sorted);
  } catch(err){ res.status(500).json({error:err.message}); }
});

//GET /api/ml/status-distribution
// Retourne le nombre de POS actifs vs inactifs prédits.
// Utilisé pour le graphique en anneau (donut) "Répartition Statut Prédit".
router.get('/status-distribution', async (req, res) => {
  try {
    const data = await loadCSV('bts_counts_by_wilaya.csv');
    const rows  = filterByWilaya(data, req.query.wilaya);
    const inactive = sumRows(rows, 'predicted_inactive_pos');
    const active = sumRows(rows, 'predicted_active_pos');

    res.json([
      { status:'Active',   count: Math.round(active)   },
      { status:'Inactive', count: Math.round(inactive) },
    ]);
  } catch(err){ res.status(500).json({error:err.message}); }
});

//GET /api/ml/risk-levels 
// Retourne le nombre total de POS par niveau de risque ML.
// Utilisé pour afficher la distribution des niveaux de risque.
// Ordre forcé : Critical -> Warning -> Normal pour un affichage cohérent.
router.get('/risk-levels', async (req, res) => {
  try {
    const data = await loadCSV('ml_predictions.csv');
    const rows = filterByWilaya(data, req.query.wilaya);

    // Agrégation : additionne le nb de POS pour chaque niveau de risque
    const levelMap = {};
    rows.forEach(r => {
      levelMap[r.risk_level] = (levelMap[r.risk_level]||0) + num(r.count_pos);
    });

    // Retourne dans un ordre fixe (du plus grave au moins grave)
    const order = ['Critical','Warning','Normal'];
    res.json(order.map(l => ({ level: l, count: levelMap[l]||0 })));
  } catch(err){ res.status(500).json({error:err.message}); }
});

//GET /api/ml/risk-by-region
// Retourne le nombre de POS par région (CENTRE, EST, OUEST) et par niveau de risque.
// Utilisé pour le graphique en barres empilées "Risque par Région".
//
// IMPORTANT : on n'applique PAS le filtre par wilaya ici car si on filtre par wilaya, chaque wilaya appartient à une seule région,
// donc on n'aurait qu'une seule barre. On veut toujours voir les 3 régions.
router.get('/risk-by-region', async (req, res) => {
  try {
    const data = await loadCSV('ml_predictions.csv');
    // Pas de filterByWilaya ici — toujours afficher les 3 régions complètes
    const rows = data;

    // Pivot : pour chaque région, on compte les POS par niveau de risque
    const pivot = {};
    rows.forEach(r => {
      if(!pivot[r.region]) pivot[r.region] = {Critical:0, Warning:0, Normal:0};
      pivot[r.region][r.risk_level] = (pivot[r.region][r.risk_level]||0) + num(r.count_pos);
    });

    // Conversion en tableau [{region, Critical, Warning, Normal}, ...]
    const result = Object.keys(pivot).map(function(region){
      return {
        region:   region,
        Critical: pivot[region].Critical,
        Warning:  pivot[region].Warning,
        Normal:   pivot[region].Normal,
      };
    });

    res.json(result);
  } catch(err){ res.status(500).json({error:err.message}); }
});

module.exports = router;
