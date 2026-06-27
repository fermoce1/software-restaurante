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
app.use(express.json());

app.use('/api', apiRoutes);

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
});
