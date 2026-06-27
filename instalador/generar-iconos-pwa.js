/**
 * Genera iconos PNG para PWA (192 y 512 px).
 * Ejecutar: node instalador/generar-iconos-pwa.js
 */
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

const OUT = path.join(__dirname, '..', 'pwa');

function setPixel(png, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  const i = (png.width * y + x) << 2;
  png.data[i] = r;
  png.data[i + 1] = g;
  png.data[i + 2] = b;
  png.data[i + 3] = a === undefined ? 255 : a;
}

function lerp(a, b, t) {
  return Math.round(a + (b - a) * t);
}

function createIcon(size) {
  const png = new PNG({ width: size, height: size });
  const radius = Math.round(size * 0.19);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const t = (x + y) / (size * 2);
      setPixel(png, x, y, lerp(74, 155, t), lerp(84, 81, t), lerp(190, 224, t));
    }
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inTL = x < radius && y < radius && (x - radius) ** 2 + (y - radius) ** 2 > radius ** 2;
      const inTR =
        x >= size - radius &&
        y < radius &&
        (x - (size - radius - 1)) ** 2 + (y - radius) ** 2 > radius ** 2;
      const inBL =
        x < radius &&
        y >= size - radius &&
        (x - radius) ** 2 + (y - (size - radius - 1)) ** 2 > radius ** 2;
      const inBR =
        x >= size - radius &&
        y >= size - radius &&
        (x - (size - radius - 1)) ** 2 + (y - (size - radius - 1)) ** 2 > radius ** 2;
      if (inTL || inTR || inBL || inBR) {
        setPixel(png, x, y, 244, 249, 244, 0);
      }
    }
  }

  const cx = size / 2;
  const cy = size * 0.43;
  const cr = size * 0.17;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= cr * cr) {
        setPixel(png, x, y, 255, 255, 255);
      }
    }
  }

  const barY = Math.round(size * 0.72);
  const barH = Math.round(size * 0.08);
  const barW = Math.round(size * 0.62);
  const barX = Math.round((size - barW) / 2);
  for (let y = barY; y < barY + barH; y++) {
    for (let x = barX; x < barX + barW; x++) {
      setPixel(png, x, y, 255, 255, 255);
    }
  }

  return png;
}

function savePng(png, filePath) {
  return new Promise(function (resolve, reject) {
    png
      .pack()
      .pipe(fs.createWriteStream(filePath))
      .on('finish', resolve)
      .on('error', reject);
  });
}

async function main() {
  if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });
  await savePng(createIcon(192), path.join(OUT, 'icon-192.png'));
  await savePng(createIcon(512), path.join(OUT, 'icon-512.png'));
  console.log('Iconos PWA generados en pwa/');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
