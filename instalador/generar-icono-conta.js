/**
 * Genera icono PNG/ICO para Sanmy Conta (teal).
 * Ejecutar: node instalador/generar-icono-conta.js
 */
const fs = require('fs');
const path = require('path');

let PNG;
try {
  PNG = require('pngjs').PNG;
} catch (e) {
  console.error('Requiere pngjs. Ejecute npm install en el proyecto.');
  process.exit(1);
}

const root = path.join(__dirname, '..');
const outDir = path.join(root, 'conta-assets');

function setPixel(png, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  const i = (png.width * y + x) << 2;
  png.data[i] = r;
  png.data[i + 1] = g;
  png.data[i + 2] = b;
  png.data[i + 3] = a === undefined ? 255 : a;
}

function createIcon(size) {
  const png = new PNG({ width: size, height: size });
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const t = (x + y) / (size * 2);
      setPixel(png, x, y, Math.round(15 + t * 5), Math.round(118 + t * 30), Math.round(110 + t * 40));
    }
  }
  const bars = [
    { x: 0.22, w: 0.12, h: 0.35 },
    { x: 0.38, w: 0.12, h: 0.48 },
    { x: 0.54, w: 0.12, h: 0.62 },
    { x: 0.70, w: 0.12, h: 0.45 }
  ];
  bars.forEach(function (b, i) {
    const bx = Math.round(size * b.x);
    const bw = Math.round(size * b.w);
    const bh = Math.round(size * b.h);
    const by = size - Math.round(size * 0.18) - bh;
    const colors = [[153, 246, 228], [94, 234, 212], [255, 255, 255], [204, 251, 241]];
    const c = colors[i];
    for (let y = by; y < by + bh; y++) {
      for (let x = bx; x < bx + bw; x++) {
        setPixel(png, x, y, c[0], c[1], c[2]);
      }
    }
  });
  return png;
}

if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

const sizes = [192, 256];
sizes.forEach(function (s) {
  const png = createIcon(s);
  const out = path.join(outDir, 'icon-' + s + '.png');
  fs.writeFileSync(out, PNG.sync.write(png));
  console.log('OK', out);
});

console.log('Iconos Sanmy Conta generados en conta-assets/');
