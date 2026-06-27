const fs = require('fs');
const { execSync } = require('child_process');
const h = fs.readFileSync('tpv-solvermedia.html', 'utf8');
const startMarker = '<script>\n        var modoVentaExpres';
const endMarker = '<script src="sanmy-tpv-integration.js">';
const start = h.indexOf(startMarker);
const end = h.indexOf(endMarker);
if (start < 0 || end < 0) {
  console.error('markers not found', start, end);
  process.exit(1);
}
let code = h.slice(start + '<script>'.length, end).trim();
if (code.endsWith('</script>')) {
  code = code.slice(0, -('</script>'.length)).trim();
}
fs.writeFileSync('_check-inline.js', code);
try {
  execSync('node --check _check-inline.js', { stdio: 'inherit' });
  console.log('Inline script OK, lines:', code.split('\n').length);
} catch (e) {
  process.exit(1);
}
