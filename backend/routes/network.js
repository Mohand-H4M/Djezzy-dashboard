/* 
   routes/network.js  –  Routes API de la page Network Performance
  
   Endpoints disponibles :
     GET /api/network/kpis              -> 3 KPIs réseau (trafic/user, CDR, CSSR)
     GET /api/network/traffic-monthly   -> trafic moyen par utilisateur par date
     GET /api/network/cdr-monthly       -> taux de coupure (CDR) par date
     GET /api/network/technology        -> répartition des BTS par technologie (2G/3G/4G)
     GET /api/network/risk-probability  -> probabilité d'inactivité par niveau de risque

   Indicateurs réseau :
     CDR  (Call Drop Rate)         : % d'appels coupés – plus c'est bas, mieux c'est
     CSSR (Call Setup Success Rate): % d'appels établis avec succès – plus c'est haut, mieux c'est
     Trafic/user                   : volume de données moyen par abonné (GB)
  */

const express = require('express');
const router  = express.Router();
const { loadCSV, filterByWilaya, num, weightedAvgRows } = require('../utils/dataLoader');

//GET /api/network/kpis 
// Retourne les 3 KPIs réseau affichés en haut de la page Network.
// Chaque valeur est une moyenne pondérée par le nombre de BTS :
// une wilaya avec plus d'antennes a plus de poids dans la moyenne globale.
router.get('/kpis', async (req, res) => {
  try {
    const data = await loadCSV('bts_counts_by_wilaya.csv');
    const rows = filterByWilaya(data, req.query.wilaya);

    res.json({
      avg_traffic_per_user: parseFloat(weightedAvgRows(rows, 'avg_traffic_per_user', 'number_of_bts').toFixed(2)),
      cdr:                  parseFloat(weightedAvgRows(rows, 'cdr',                  'number_of_bts').toFixed(2)),
      cssr:                 parseFloat(weightedAvgRows(rows, 'cssr',                 'number_of_bts').toFixed(2)),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

//GET /api/network/traffic-monthly
// Retourne l'évolution du trafic moyen par utilisateur au fil du temps.
// Les données sont agrégées par date : si plusieurs lignes ont la même date,
// on calcule la moyenne (somme / nombre de lignes).
// Utilisé pour le graphique en ligne "Trafic moyen / utilisateur".
router.get('/traffic-monthly', async (req, res) => {
  try {
    const data = await loadCSV('fact_quality_monthly.csv');
    const rows = filterByWilaya(data, req.query.wilaya);

    // Agrégation par date : accumule somme et compteur pour calculer la moyenne
    const monthMap = {};
    rows.forEach(r => {
      if (!monthMap[r.month]) monthMap[r.month] = { sum: 0, count: 0 };
      monthMap[r.month].sum   += num(r.avg_traffic_per_user);
      monthMap[r.month].count += 1;
    });

    // Tri chronologique (format : "Jan 01", "Feb 01", etc.)
    const months = Object.keys(monthMap).sort((a, b) => new Date(a + ' 2024') - new Date(b + ' 2024'));
    res.json(months.map(m => ({
      month: m,
      value: parseFloat((monthMap[m].sum / monthMap[m].count).toFixed(2)),
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

//GET /api/network/cdr-monthly
// Retourne l'évolution du taux de coupure (CDR) au fil du temps.
// Même logique d'agrégation que traffic-monthly : moyenne par date.
// Utilisé pour le graphique en ligne "CDR Evolution".
router.get('/cdr-monthly', async (req, res) => {
  try {
    const data = await loadCSV('fact_quality_monthly.csv');
    const rows = filterByWilaya(data, req.query.wilaya);

    // Agrégation par date
    const monthMap = {};
    rows.forEach(r => {
      if (!monthMap[r.month]) monthMap[r.month] = { sum: 0, count: 0 };
      monthMap[r.month].sum   += num(r.cdr);
      monthMap[r.month].count += 1;
    });

    const months = Object.keys(monthMap).sort((a, b) => new Date(a + ' 2024') - new Date(b + ' 2024'));
    res.json(months.map(m => ({
      month: m,
      value: parseFloat((monthMap[m].sum / monthMap[m].count).toFixed(2)),
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

//GET /api/network/technology
// Retourne la répartition du nombre de BTS par technologie (2G, 3G, 4G, 5G...).
// Utilisé pour le graphique en anneau "Technologies BTS".
router.get('/technology', async (req, res) => {
  try {
    const data = await loadCSV('dim_bts_technology.csv');
    const rows = filterByWilaya(data, req.query.wilaya);

    // Agrégation : additionne le nombre de BTS par technologie
    const techMap = {};
    rows.forEach(r => {
      techMap[r.technology] = (techMap[r.technology] || 0) + num(r.count);
    });

    // Conversion en tableau [{tech, count}, ...]
    res.json(Object.entries(techMap).map(([tech, count]) => ({ tech, count })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

//GET /api/network/risk-probability
// Retourne la probabilité moyenne d'inactivité ML par niveau de risque
// (Critical, Warning, Normal), pondérée par le nombre de POS dans chaque niveau.
// Utilisé pour le graphique en barres "Probabilité par niveau de risque".
router.get('/risk-probability', async (req, res) => {
  try {
    const data = await loadCSV('ml_predictions.csv');
    const rows = filterByWilaya(data, req.query.wilaya);

    // Calcul d'une moyenne pondérée de probabilité par niveau de risque
    // Pour chaque niveau : somme(probabilité * nb_pos) puis division par nb_pos total
    const riskMap = {}; // somme des probabilités pondérées
    const cntMap  = {}; // somme des poids (nb_pos)

    rows.forEach(r => {
      const k     = r.risk_level;
      const count = num(r.count_pos) || 1; // évite la division par zéro
      riskMap[k] = (riskMap[k] || 0) + num(r.avg_probability) * count;
      cntMap[k]  = (cntMap[k]  || 0) + count;
    });

    res.json(
      Object.keys(riskMap).map(k => ({
        level: k,
        avg_probability: parseFloat((riskMap[k] / cntMap[k]).toFixed(3)),
      }))
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
