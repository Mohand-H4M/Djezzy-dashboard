const express = require('express');
const cors    = require('cors');
const path    = require('path');

const { preloadAll }      = require('./utils/dataLoader');
const homeRoutes           = require('./routes/home');
const networkRoutes        = require('./routes/network');
const commercialRoutes     = require('./routes/commercial');
const mlRoutes             = require('./routes/ml');

const app = express();

app.use(cors());
app.use(express.json());

// Pas de cache navigateur
app.use(function(req, res, next) {
  res.set('Cache-Control', 'no-store');
  next();
});

// Fichiers statiques (assets contient Chart.js ET Leaflet)
app.use(express.static(path.join(__dirname, '../frontend')));
app.use('/assets', express.static(path.join(__dirname, '../assets')));

// API
app.use('/api/home',       homeRoutes);
app.use('/api/network',    networkRoutes);
app.use('/api/commercial', commercialRoutes);
app.use('/api/ml',         mlRoutes);

// Diagnostic
app.get('/debug', function(req, res) {
  res.send('<h1 style="font-family:monospace;color:green">Serveur OK</h1><a href="/">Aller au dashboard</a>');
});

// Pages
var p = function(page) { return path.join(__dirname, '../frontend/' + page + '/index.html'); };
app.get('/',           function(req, res) { res.sendFile(p('home')); });
app.get('/home',       function(req, res) { res.sendFile(p('home')); });
app.get('/network',    function(req, res) { res.sendFile(p('network')); });
app.get('/commercial', function(req, res) { res.sendFile(p('commercial')); });
app.get('/ml',         function(req, res) { res.sendFile(p('ml')); });

// ── Mode local : démarrage avec preload ──────────────────────────────────────
if (require.main === module) {
  var PORT = process.env.PORT || 3000;
  preloadAll()
    .then(function() {
      app.listen(PORT, function() {
        console.log('\n  Djeezy Dashboard demarre !');
        console.log('  Ouvrez : http://localhost:' + PORT);
        console.log('  Test   : http://localhost:' + PORT + '/debug\n');
      });
    })
    .catch(function(err) {
      console.error('Erreur chargement donnees:', err);
      process.exit(1);
    });
}

// ── Export pour Vercel (serverless) ─────────────────────────────────────────
module.exports = app;
