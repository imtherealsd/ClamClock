const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });
for (const file of ['index.html', 'manifest.json', 'sw.js', 'privacy.html', 'apple-touch-icon.png']) {
  fs.copyFileSync(path.join(root, file), path.join(dist, file));
}
fs.cpSync(path.join(root, 'icons'), path.join(dist, 'icons'), { recursive: true });
if (fs.existsSync(path.join(root, 'sounds'))) {
  fs.cpSync(path.join(root, 'sounds'), path.join(dist, 'sounds'), { recursive: true });
}
fs.mkdirSync(path.join(dist, 'fonts'), { recursive: true });
let css = '';
for (const [family, weights] of Object.entries({'cormorant-garamond':[300,400,500], 'plus-jakarta-sans':[300,400,500,600], 'space-mono':[400]})) {
  for (const weight of weights) {
    for (const style of family === 'cormorant-garamond' ? ['normal','italic'] : ['normal']) {
      const filename = `${family}-latin-${weight}-${style}.woff2`;
      fs.copyFileSync(path.join(root, 'node_modules/@fontsource', family, 'files', filename), path.join(dist, 'fonts', filename));
      const name = family.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
      css += `@font-face{font-family:'${name}';font-style:${style};font-weight:${weight};font-display:swap;src:url('./${filename}') format('woff2')}\n`;
    }
  }
  fs.copyFileSync(path.join(root, 'node_modules/@fontsource', family, 'LICENSE'), path.join(dist, 'fonts', `${family}-LICENSE.txt`));
}
fs.writeFileSync(path.join(dist, 'fonts/fonts.css'), css);
const assets = ['./', './index.html', './manifest.json', './privacy.html', './apple-touch-icon.png', './icons/icon-192.png', './icons/icon-512.png', './fonts/fonts.css', ...fs.readdirSync(path.join(dist, 'fonts')).filter(f=>f.endsWith('.woff2')).map(f=>'./fonts/'+f)];
const crypto = require('node:crypto');
const hash = crypto.createHash('sha256');
for (const f of assets.filter(f => f !== './')) hash.update(fs.readFileSync(path.join(dist, f)));
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8').replace("const CACHE_VERSION   = 'v1';", `const CACHE_VERSION = '${hash.digest('hex').slice(0,12)}';`).replace(/const PRECACHE_ASSETS = \[[\s\S]*?\];/, `const PRECACHE_ASSETS = ${JSON.stringify(assets)};`);
fs.writeFileSync(path.join(dist, 'sw.js'), sw);
console.log('Built offline assets in dist/');
