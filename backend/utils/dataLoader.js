/*
   dataLoader.js  –  Chargement et utilitaires sur les données CSV

   Rôle : lire les fichiers CSV une seule fois au démarrage,
   les stocker en mémoire (cache), et fournir des fonctions
   réutilisables à toutes les routes.

   Fonctions exportées :
     loadCSV(filename)              -> charge un CSV, le met en cache
     filterByWilaya(data, wilaya)   -> filtre les lignes par wilaya
     num(value)                     -> convertit une valeur en nombre
     sumRows(rows, key)             -> somme d'une colonne
     avgRows(rows, key)             -> moyenne simple d'une colonne
     weightedAvgRows(rows, v, w)    -> moyenne pondérée
     preloadAll()                   -> précharge tous les CSV au démarrage
*/

const fs  = require('fs');
const path = require('path');
const csv  = require('csv-parser'); // librairie qui transforme les lignes CSV en objets JS

// Chemin vers le dossier contenant tous les fichiers CSV
const DATA_DIR = path.join(__dirname, '../data');

// Cache en mémoire : clé = nom du fichier, valeur = tableau de lignes (objets)
// Permet de ne lire chaque fichier qu'une seule fois, même si 100 requêtes arrivent
const cache = {};

/* 
   loadCSV(filename)
   Charge un fichier CSV et retourne un tableau d'objets.
   Si le fichier est déjà dans le cache, retourne directement.
 */

function loadCSV(filename) {
  // Si déjà en cache, on retourne immédiatement sans relire le disque
  if (cache[filename]) return Promise.resolve(cache[filename]);

  return new Promise((resolve, reject) => {
    const results = [];

    fs.createReadStream(path.join(DATA_DIR, filename))
      .pipe(csv())  // transforme chaque ligne CSV en objet JS
      .on('data', row => results.push(row)) // accumule chaque ligne
      .on('end',  () => {
        cache[filename] = results; // sauvegarde dans le cache
        resolve(results);
      })
      .on('error', reject); // propage l'erreur si le fichier n'existe pas
  });
}

/*
   filterByWilaya(data, wilaya)
   Filtre un tableau de lignes selon la wilaya demandée.
   Si wilaya est 'all' ou absent, retourne tout sans filtrer.
*/
function filterByWilaya(data, wilaya) {
  if (!wilaya || wilaya === 'all') return data;
  return data.filter(row => row.wilaya_name === wilaya);
}

/*
   num(value)
   Convertit n'importe quelle valeur en nombre.
   Retourne 0 si la valeur est vide, null ou non numérique.
   Utilisé pour éviter les NaN lors des calculs.
*/
function num(value) {
  const parsed = parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/* 
   sumRows(rows, key)
   Calcule la somme d'une colonne sur un tableau de lignes.
   ex : sumRows(rows, 'total_pos') -> total des POS
*/
function sumRows(rows, key) {
  return rows.reduce((total, row) => total + num(row[key]), 0);
}

/* 
   avgRows(rows, key)
   Calcule la moyenne simple d'une colonne.
   ex : avgRows(rows, 'cdr') -> CDR moyen
    */
function avgRows(rows, key) {
  return rows.length ? sumRows(rows, key) / rows.length : 0;
}

/* 
   weightedAvgRows(rows, valueKey, weightKey)
   Calcule une moyenne pondérée.
   ex : weightedAvgRows(rows, 'availability_rate', 'number_of_bts')
        -> taux de dispo moyen pondéré par le nombre de BTS

   Formule : somme(valeur * poids) / somme(poids)
   Si le poids total est 0, retombe sur la moyenne simple.
 */
function weightedAvgRows(rows, valueKey, weightKey) {
  const weight = sumRows(rows, weightKey);
  if (!weight) return avgRows(rows, valueKey);
  return rows.reduce((total, row) => total + num(row[valueKey]) * num(row[weightKey]), 0) / weight;
}

/*
   preloadAll()
   Lit tous les fichiers CSV du dossier /data au démarrage.
   Ainsi la première requête API est aussi rapide que les suivantes.
*/
async function preloadAll() {
  const files = fs.readdirSync(DATA_DIR).filter(f => f.endsWith('.csv'));
  await Promise.all(files.map(f => loadCSV(f)));
  console.log(`[DataLoader] ${files.length} fichiers CSV charges en memoire.`);
}

module.exports = { loadCSV, filterByWilaya, preloadAll, num, sumRows, avgRows, weightedAvgRows };
