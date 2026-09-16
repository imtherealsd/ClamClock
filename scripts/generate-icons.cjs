const { createCanvas, loadImage } = require('@napi-rs/canvas');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const logoPath = path.join(root, 'assets', 'calmclock-logo-1024.png');

async function render(size, transparent = false, logo) {
  const canvas = createCanvas(size, size);
  const c = canvas.getContext('2d');
  if (!transparent) { c.fillStyle = '#FDFDFB'; c.fillRect(0, 0, size, size); }
  if (logo) {
    const inset = size * 0.10;
    c.drawImage(logo, inset, inset, size - inset * 2, size - inset * 2);
  } else {
    const scale = size / 512;
    c.scale(scale, scale);
    c.strokeStyle = '#42634d'; c.lineWidth = 12; c.lineCap = 'round';
    c.beginPath(); c.arc(256, 256, 139, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      c.beginPath(); c.moveTo(256 + 120 * Math.sin(a), 256 + 120 * Math.cos(a));
      c.lineTo(256 + 126 * Math.sin(a), 256 + 126 * Math.cos(a)); c.stroke();
    }
    c.beginPath(); c.moveTo(256, 174); c.lineTo(256, 256); c.lineTo(310, 285); c.stroke();
    c.fillStyle = '#42634d'; c.beginPath(); c.arc(256, 256, 10, 0, Math.PI * 2); c.fill();
  }
  return canvas.toBuffer('image/png');
}

async function main() {
  const logo = fs.existsSync(logoPath) ? await loadImage(logoPath) : null;
  async function write(file, size, transparent = false) {
    const dest = path.join(root, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, await render(size, transparent, logo));
  }
  await write('icons/icon-192.png', 192);
  await write('icons/icon-512.png', 512);
  await write('apple-touch-icon.png', 180);
  if (fs.existsSync(path.join(root, 'android/app/src/main/res'))) {
    for (const [density, size] of Object.entries({mdpi:48, hdpi:72, xhdpi:96, xxhdpi:144, xxxhdpi:192})) {
      for (const name of ['ic_launcher', 'ic_launcher_round']) await write(`android/app/src/main/res/mipmap-${density}/${name}.png`, size);
      await write(`android/app/src/main/res/mipmap-${density}/ic_launcher_foreground.png`, Math.round(size * 108 / 48), true);
    }
  }
  console.log(`CalmClock icons generated from ${logo ? 'assets/calmclock-logo-1024.png' : 'the fallback mark'}.`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
