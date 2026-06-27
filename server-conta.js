const express = require('express');
const cors = require('cors');
const path = require('path');
const os = require('os');
const { initDatabase, DB_PATH } = require('./db/database-conta');
const contaRoutes = require('./api/conta-routes');

const PORT = process.env.PORT || 3010;
const CONTA_ROOT = path.join(__dirname, 'conta');

initDatabase();

const app = express();

app.use(cors());
app.use(express.json({ limit: '12mb' }));

app.use('/api', contaRoutes);

app.get('/manifest.webmanifest', (req, res) => {
  res.type('application/manifest+json');
  res.json({
    id: '/',
    name: 'Sanmy Conta',
    short_name: 'Sanmy Conta',
    description: 'Sistema contable para contadores — Costa Rica',
    start_url: '/abrir.html',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#0f766e',
    theme_color: '#0f766e',
    lang: 'es',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any'
      }
    ]
  });
});

app.use(express.static(CONTA_ROOT, {
  index: 'index.html',
  extensions: ['html']
}));

app.get('/', (req, res) => {
  res.sendFile(path.join(CONTA_ROOT, 'abrir.html'));
});

app.get('/conta-sanmy.html', (req, res) => {
  res.redirect('/abrir.html');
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
  console.log('  SANMY CONTA');
  console.log('  ===========');
  console.log(`  Local:   http://localhost:${PORT}`);
  ips.forEach((ip) => {
    console.log(`  Red:     http://${ip}:${PORT}`);
  });
  console.log(`  BD:      ${DB_PATH}`);
  console.log('');
}).on('error', (err) => {
  console.error('');
  console.error('  ERROR al iniciar Sanmy Conta:');
  console.error('  ' + err.message);
  if (err.code === 'EADDRINUSE') {
    console.error('  El puerto ' + PORT + ' ya esta en uso. Cierre otras ventanas Sanmy Conta.');
  }
  console.error('');
  process.exit(1);
});
