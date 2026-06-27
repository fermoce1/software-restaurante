const express = require('express');
const cors = require('cors');
const path = require('path');
const os = require('os');
const { initDatabase, DB_PATH } = require('./db/database');
const apiRoutes = require('./api/routes');

const PORT = process.env.PORT || 3000;
const ROOT = path.join(__dirname);

initDatabase();

const app = express();

app.use(cors());
app.use(express.json({ limit: '12mb' }));

app.use('/api', apiRoutes);

app.get('/manifest.webmanifest', (req, res) => {
  res.type('application/manifest+json');
  res.json({
    id: '/',
    name: 'Sanmy TPV Restaurantes',
    short_name: 'Sanmy',
    description: 'Terminal punto de venta Sanmy — mesas, facturación y cobro',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    display_override: ['standalone', 'browser'],
    orientation: 'any',
    background_color: '#4a54be',
    theme_color: '#4a54be',
    lang: 'es',
    prefer_related_applications: false,
    categories: ['business', 'food'],
    icons: [
      {
        src: '/pwa/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any'
      },
      {
        src: '/pwa/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable'
      },
      {
        src: '/pwa/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any'
      },
      {
        src: '/pwa/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable'
      }
    ]
  });
});

app.use(express.static(ROOT, {
  index: 'tpv-solvermedia.html',
  extensions: ['html']
}));

app.get('/', (req, res) => {
  res.sendFile(path.join(ROOT, 'tpv-solvermedia.html'));
});

function getLocalIPs() {
  const interfaces = os.networkInterfaces();
  const ips = [];
  Object.values(interfaces).forEach((iface) => {
    iface.forEach((addr) => {
      if (addr.family === 'IPv4' && !addr.internal) {
        ips.push(addr.address);
      }
    });
  });
  return ips;
}

app.listen(PORT, '0.0.0.0', () => {
  const ips = getLocalIPs();
  console.log('');
  console.log('  SANMY RESTAURANTES TPV');
  console.log('  ========================');
  console.log(`  Local:   http://localhost:${PORT}`);
  ips.forEach((ip) => {
    console.log(`  Red:     http://${ip}:${PORT}`);
  });
  console.log(`  BD:      ${DB_PATH}`);
  console.log('');
}).on('error', (err) => {
  console.error('');
  console.error('  ERROR al iniciar el servidor:');
  console.error('  ' + err.message);
  if (err.code === 'EADDRINUSE') {
    console.error('  El puerto ' + PORT + ' ya esta en uso. Cierre otras ventanas Sanmy TPV.');
  }
  console.error('');
  process.exit(1);
});
