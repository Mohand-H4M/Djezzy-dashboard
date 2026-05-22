/* 
   routes/home.js  –  Routes API de la page HOME
   ----------------------------------------------------------------
   Endpoints disponibles :
     GET /api/home/wilayas            -> liste des wilayas (pour le sélecteur)
     GET /api/home/kpis               -> indicateurs clés (KPI cards)
     GET /api/home/activation-monthly -> activations agrégées par mois
     GET /api/home/traffic-monthly    -> trafic agrégé par date
     GET /api/home/map-data           -> données pour la carte (coordonnées + stats)
     GET /api/home/wilayas-geo        -> frontières GeoJSON (polygones des wilayas)
     GET /api/home/geo-debug          -> diagnostic correspondance GeoJSON/CSV

   Paramètre commun : ?wilaya=Alger  (ou 'all' / absent = toutes les wilayas)
 */

const express = require('express');
const router  = express.Router();
const { loadCSV, filterByWilaya, sumRows, weightedAvgRows } = require('../utils/dataLoader');

// Ordre des mois pour trier les graphiques chronologiquement
const MONTH_ORDER = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

// Extrait les 3 premières lettres d'une valeur de mois (ex: "January" -> "Jan")
function getMonthName(value) {
  return String(value || '').trim().slice(0, 3);
}

// ── GET /api/home/wilayas ─────────────────────────────────────────────────────
// Retourne la liste de toutes les wilayas avec leur région.
// Utilisé pour remplir le sélecteur de wilaya en haut de chaque page.
router.get('/wilayas', async function(req, res) {
  try {
    var data    = await loadCSV('bts_counts_by_wilaya.csv');
    var wilayas = data.map(function(r) { return { name: r.wilaya_name, region: r.region }; });
    res.json(wilayas);
  } catch(err) { res.status(500).json({ error: err.message }); }
});

//GET /api/home/kpis 
// Retourne les 6 indicateurs affichés dans les cartes KPI de la page Home :
//   - Nombre de BTS (antennes réseau)
//   - Montant total des activations (DZD)
//   - Nombre de transactions d'activation
//   - Trafic total consommé (GB)
//   - Montant total des recharges
//   - Taux de disponibilité réseau (moyenne pondérée par nombre de BTS)
router.get('/kpis', async function(req, res) {
  try {
    var data = await loadCSV('bts_counts_by_wilaya.csv');
    var rows = filterByWilaya(data, req.query.wilaya);

    // Les activations viennent d'un fichier séparé
    var actData = await loadCSV('fact_activations_monthly.csv');
    var actRows = filterByWilaya(actData, req.query.wilaya);
    var activation_amount = sumRows(actRows, 'activation_amount');

    res.json({
      number_of_bts:  Math.round(sumRows(rows, 'number_of_bts')),
      activation_amount: parseFloat(activation_amount.toFixed(2)),
      activation_transactions: Math.round(sumRows(rows, 'activation_transactions')),
      total_traffic_gb: Math.round(sumRows(rows, 'total_traffic_gb')),
      total_refill_amount: Math.round(sumRows(rows, 'total_refill_amount')),
      // Moyenne pondérée : une wilaya avec plus de BTS a plus d'impact sur la moyenne
      availability_rate: parseFloat(weightedAvgRows(rows, 'availability_rate', 'number_of_bts').toFixed(2)),
    });
  } catch(err) { res.status(500).json({ error: err.message }); }
});

// ── GET /api/home/activation-monthly ─────────────────────────────────────────
// Retourne le montant des activations agrégé par mois (Jan à Dec).
// Utilisé pour le graphique en barres "Montant d'Activation par Mois".
// Si plusieurs lignes ont le même mois, leurs montants sont additionnés.
router.get('/activation-monthly', async function(req, res) {
  try {
    var data = await loadCSV('fact_activations_monthly.csv');
    var rows = filterByWilaya(data, req.query.wilaya);

    // Agrégation : on additionne les montants par mois
    var monthMap = {};
    rows.forEach(function(r) {
      var month = getMonthName(r.month);
      if (!MONTH_ORDER.includes(month)) return; // ignore les mois non reconnus
      monthMap[month] = (monthMap[month] || 0) + parseFloat(r.activation_amount || 0);
    });

    // On retourne les 12 mois dans l'ordre, même ceux à 0
    res.json(MONTH_ORDER.map(function(m) {
      return { month: m, value: parseFloat((monthMap[m] || 0).toFixed(2)) };
    }));
  } catch(err) { res.status(500).json({ error: err.message }); }
});

//GET /api/home/traffic-monthly
// Retourne le trafic total (GB) agrégé par date.
// Utilisé pour le graphique en ligne "Trafic Total GB - Evolution".
router.get('/traffic-monthly', async function(req, res) {
  try {
    var data = await loadCSV('fact_traffic_monthly.csv');
    var rows = filterByWilaya(data, req.query.wilaya);

    // Agrégation par date
    var monthMap = {};
    rows.forEach(function(r) {
      monthMap[r.month] = (monthMap[r.month] || 0) + parseFloat(r.total_traffic_gb || 0);
    });

    // Tri chronologique (le format de date est "Jan 01", "Feb 01", etc.)
    var months = Object.keys(monthMap).sort(function(a, b) {
      return new Date(a + ' 2024') - new Date(b + ' 2024');
    });

    res.json(months.map(function(m) {
      return { month: m, value: parseFloat((monthMap[m] || 0).toFixed(2)) };
    }));
  } catch(err) { res.status(500).json({ error: err.message }); }
});

//Coordonnées géographiques des wilayas 
// Table de correspondance : nom de wilaya -> [latitude, longitude] du centre
// Utilisée pour placer les marqueurs sur la carte Leaflet quand
// le GeoJSON de contours n'est pas encore chargé.
var COORDS = {
  'Adrar':[27.87,-0.29],'Ain Defla':[36.27,1.97],'Ain Temouchent':[35.29,-1.14],
  'Alger':[36.74,3.06],'Annaba':[36.90,7.77],'Batna':[35.56,6.17],
  'Bechar':[31.62,-2.22],'Bejaia':[36.75,5.08],'Beni Abbes':[30.13,-2.17],
  'Biskra':[34.85,5.73],'Blida':[36.47,2.83],'Bordj Badji Mokhtar':[21.33,0.95],
  'Bordj Bou Arreridj':[36.07,4.76],'Bouira':[36.37,3.90],'Boumerdes':[36.76,3.48],
  'Chlef':[36.16,1.33],'Constantine':[36.36,6.61],'Djanet':[24.56,9.49],
  'Djelfa':[34.67,3.27],'El Bayadh':[33.68,1.02],'El Meghaier':[33.93,5.92],
  'El Meniaa':[30.58,2.88],'El Oued':[33.37,6.87],'El Tarf':[36.77,8.31],
  'Ghardaia':[32.49,3.67],'Guelma':[36.46,7.43],'Illizi':[26.48,8.48],
  'In Guezzam':[19.57,5.77],'In Salah':[27.21,2.47],'Jijel':[36.82,5.77],
  'Khenchela':[35.43,7.14],'Laghouat':[33.80,2.87],'MSila':[35.70,4.54],
  'Mascara':[35.39,0.14],'Medea':[36.27,2.75],'Mila':[36.45,6.27],
  'Mostaganem':[35.93,0.09],'Naama':[33.27,-0.31],'Oran':[35.70,-0.63],
  'Ouargla':[31.95,5.33],'Ouled Djellal':[34.42,5.07],'Oum El Bouaghi':[35.87,7.11],
  'Relizane':[35.74,0.56],'Saida':[34.83,0.15],'Setif':[36.19,5.41],
  'Sidi Bel Abbes':[35.19,-0.63],'Skikda':[36.88,6.91],'Souk Ahras':[36.28,7.95],
  'Tamanrasset':[22.79,5.52],'Tebessa':[35.40,8.12],'Tiaret':[35.37,1.32],
  'Timimoun':[29.26,0.23],'Tindouf':[27.67,-8.13],'Tipaza':[36.59,2.45],
  'Tissemsilt':[35.61,1.81],'Tizi Ouzou':[36.72,4.05],'Tlemcen':[34.88,-1.32],
  'Touggourt':[33.10,6.07],
};

// GET /api/home/map-data
// Retourne les données de chaque wilaya pour colorier la carte Leaflet :
//   - Coordonnées du centre (lat/lng)
//   - Nombre de BTS
//   - Taux de disponibilité réseau (utilisé pour la couleur : vert/orange/rouge)
//   - Trafic total
// Les wilayas sans coordonnées connues sont exclues du résultat.
router.get('/map-data', async function(req, res) {
  try {
    var data = await loadCSV('bts_counts_by_wilaya.csv');
    var result = data.map(function(r) {
      var c = COORDS[r.wilaya_name]; // coordonnées depuis la table ci-dessus
      return {
        wilaya: r.wilaya_name,
        region: r.region,
        number_of_bts: parseInt(r.number_of_bts)      || 0,
        availability_rate: parseFloat(r.availability_rate) || 0,
        total_traffic_gb: parseFloat(r.total_traffic_gb)  || 0,
        lat: c ? c[0] : null,
        lng: c ? c[1] : null,
      };
    }).filter(function(r) { return r.lat !== null; }); // exclure les wilayas sans coords

    res.json(result);
  } catch(err) { res.status(500).json({ error: err.message }); }
});

// GET /api/home/wilayas-geo 
// Télécharge le fichier GeoJSON contenant les polygones (frontières) de chaque wilaya.
// Ce GeoJSON est fourni par des services publics (geoBoundaries ou GADM).
// Le résultat est mis en cache côté serveur pour ne faire le téléchargement qu'une fois.
// Utilisé par Leaflet pour dessiner les polygones colorés sur la carte.
var geoJsonCache = null; // cache du GeoJSON en mémoire

// Sources alternatives : si la première échoue, on essaie la suivante
var GEO_URLS = [
  'https://raw.githubusercontent.com/wmgeolab/geoBoundaries/main/releaseData/gbOpen/DZA/ADM1/geoBoundaries-DZA-ADM1_simplified.geojson',
  'https://geodata.ucdavis.edu/gadm/gadm4.1/json/gadm41_DZA_1.json',
];

router.get('/wilayas-geo', async function(req, res) {
  // Si déjà téléchargé lors d'une requête précédente, retourner le cache
  if (geoJsonCache) return res.json(geoJsonCache);

  // Essayer chaque URL dans l'ordre jusqu'à en trouver une qui répond
  for (var i = 0; i < GEO_URLS.length; i++) {
    try {
      var resp = await fetch(GEO_URLS[i], { signal: AbortSignal.timeout(12000) }); // timeout 12s
      if (resp.ok) {
        geoJsonCache = await resp.json();
        console.log('[GeoJSON] Charge depuis', GEO_URLS[i]);
        return res.json(geoJsonCache);
      }
    } catch(e) {
      console.warn('[GeoJSON] Echec source', i, ':', e.message);
    }
  }

  // Aucune source n'a répondu
  res.status(503).json({ error: 'GeoJSON non disponible – verifiez la connexion internet' });
});

module.exports = router;

// GET /api/home/geo-debug 
// Route de diagnostic : compare les noms de wilayas dans le GeoJSON
// avec ceux du fichier CSV pour détecter les noms qui ne correspondent pas.
// Retourne : nombre de wilayas matchées / non matchées, et la liste des noms GeoJSON
// qui n'ont pas de correspondance dans le CSV.
// Nécessite que /api/home/wilayas-geo ait été appelé avant (sinon le cache est vide).
router.get('/geo-debug', async function(req, res) {
  try {
    if (!geoJsonCache) {
      return res.status(503).json({ error: 'GeoJSON pas encore charge – visitez /api/home/wilayas-geo dabord' });
    }

    var csvData  = await loadCSV('bts_counts_by_wilaya.csv');
    var csvNames = csvData.map(function(r) { return r.wilaya_name; });

    var report = geoJsonCache.features.map(function(f) {
      var p = f.properties;
      // Différents GeoJSON utilisent différents noms de champ pour le nom de wilaya
      var name = p.shapeName || p.NAME_1 || p.name || p.ADM1_NAME || '?';
      // Vérifie si ce nom GeoJSON a un équivalent exact (insensible à la casse) dans le CSV
      var matched = csvNames.some(function(n) {
        return n.toLowerCase().trim() === name.toLowerCase().trim();
      });
      return { geoName: name, matched: matched };
    });

    var unmatched = report.filter(function(r) { return !r.matched; });
    res.json({
      total: report.length,
      matched: report.length - unmatched.length,
      unmatched: unmatched.map(function(r) { return r.geoName; }),
      all: report
    });
  } catch(err) { res.status(500).json({ error: err.message }); }
});
