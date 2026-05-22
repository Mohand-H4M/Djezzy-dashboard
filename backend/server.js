/*
   server.js  –  Point d'entrée du serveur Express
  
   Rôle : démarrer le serveur HTTP, brancher les fichiers statiques
   (HTML/CSS/JS/Leaflet/Chart.js) et connecter toutes les routes API.

   Architecture :
     frontend/  -> fichiers servis directement au navigateur
     assets/    -> librairies tierces (Chart.js, Leaflet)
     /api/...   -> routes de données (JSON)

   Authentification :
     POST /api/auth/login  -> ouverte (pas de token requis)
     Toutes les autres /api/* -> protégées par JWT (authMiddleware)
 */

const express = require('express');
const cors = require('cors');
const path  = require('path');

// Charge les variables d'environnement depuis .env en local
// (sur Vercel, elles sont définies dans Project Settings)
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const { preloadAll }  = require('./utils/dataLoader');
const authMiddleware = require('./middleware/authMiddleware');
const authRoutes = require('./routes/auth');
const homeRoutes = require('./routes/home');
const networkRoutes = require('./routes/network');
const commercialRoutes = require('./routes/commercial');
const mlRoutes = require('./routes/ml');

const app = express();

// Middleware globaux 
app.use(cors());
app.use(express.json());

// Désactive le cache navigateur
app.use(function(req, res, next) {
  res.set('Cache-Control', 'no-store');
  next();
});

// Fichiers statiques 
app.use(express.static(path.join(__dirname, '../frontend')));
app.use('/assets', express.static(path.join(__dirname, '../assets')));

// ── Route d'authentification (OUVERTE — pas de token requis)
// Cette route doit être avant le middleware pour rester accessible sans token
app.use('/api/auth', authRoutes);

// ── Middleware JWT : protège toutes les routes /api/* suivantes 
// Toute requête vers /api/* (sauf /api/auth) doit avoir un token valide
app.use('/api', authMiddleware);

//Routes API protégées
app.use('/api/home', homeRoutes);
app.use('/api/network', networkRoutes);
app.use('/api/commercial', commercialRoutes);
app.use('/api/ml', mlRoutes);

//Page de diagnostic 
app.get('/debug', function(req, res) {
  res.send('<h1 style="font-family:monospace;color:green">Serveur OK</h1><a href="/">Aller au dashboard</a>');
});

//Routes des pages HTML
var p = function(page) { return path.join(__dirname, '../frontend/' + page + '/index.html'); };

// Page de connexion — accessible sans token
app.get('/login', function(req, res) { res.sendFile(p('login')); });

// Pages du dashboard
app.get('/',function(req, res) { res.sendFile(p('home')); });
app.get('/home',function(req, res) { res.sendFile(p('home')); });
app.get('/network', function(req, res) { res.sendFile(p('network')); });
app.get('/commercial',function(req, res) { res.sendFile(p('commercial')); });
app.get('/ml',function(req, res) { res.sendFile(p('ml')); });

//Démarrage local 
if (require.main === module) {
  var PORT = process.env.PORT || 3000;
  preloadAll()
    .then(function() {
      app.listen(PORT, function() {
        console.log('\n  Djezzy Dashboard demarre !');
        console.log('  Ouvrez : http://localhost:' + PORT);
        console.log('  Login  : http://localhost:' + PORT + '/login\n');
      });
    })
    .catch(function(err) {
      console.error('Erreur chargement donnees:', err);
      process.exit(1);
    });
}

module.exports = app;
