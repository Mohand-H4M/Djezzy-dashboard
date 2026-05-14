const express = require('express');
const cors    = require('cors');
const path    = require('path');

const { preloadAll }    = require('./utils/dataLoader');
const homeRoutes        = require('./routes/home');
const networkRoutes     = require('./routes/network');
const commercialRoutes  = require('./routes/commercial');
const mlRoutes          = require('./routes/ml');

const app  = express();
const PORT = 3000;

// ── Middleware ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── Static frontend files ────────────────────────────────────────────────────
// Serves frontend/ at the root, so /home/index.html → frontend/home/index.html
app.use(express.static(path.join(__dirname, '../frontend')));
app.use('/assets', express.static(path.join(__dirname, '../assets')));

// ── API routes ───────────────────────────────────────────────────────────────
app.use('/api/home',       homeRoutes);
app.use('/api/network',    networkRoutes);
app.use('/api/commercial', commercialRoutes);
app.use('/api/ml',         mlRoutes);

// ── Default route → home page ─────────────────────────────────────────────
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/home/index.html'));
});

// ── Start ────────────────────────────────────────────────────────────────────
preloadAll().then(() => {
  app.listen(PORT, () => {
    console.log(`\n🚀  Djeezy Dashboard  →  http://localhost:${PORT}\n`);
  });
});
