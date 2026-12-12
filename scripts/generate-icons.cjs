const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const sourceLogoPath = path.join(root, 'assets', 'calmclock-logo-source.png');

// Register bundled editorial fonts so Splash & Feature Graphic look identical on Windows & Linux CI
try {
  const fontCormorant = path.join(root, 'node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-normal.woff2');
  const fontCormorantSemi = path.join(root, 'node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-normal.woff2');
  const fontJakarta = path.join(root, 'node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-500-normal.woff2');
  if (fs.existsSync(fontCormorant)) GlobalFonts.registerFromPath(fontCormorant, 'Cormorant Garamond');
  if (fs.existsSync(fontCormorantSemi)) GlobalFonts.registerFromPath(fontCormorantSemi, 'Cormorant Garamond Medium');
  if (fs.existsSync(fontJakarta)) GlobalFonts.registerFromPath(fontJakarta, 'Plus Jakarta Sans');
} catch (_) {}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Extracts the hourglass emblem + golden halo cleanly onto a transparent canvas,
 * eliminating the warm rectangular backdrop box from calmclock-logo-source.png.
 */
function extractSeamlessEmblem(sourceImg) {
  const sx = 210, sy = 110, sw = 604, sh = 505;
  const off = createCanvas(sw, sh);
  const octx = off.getContext('2d');
  octx.drawImage(sourceImg, sx, sy, sw, sh, 0, 0, sw, sh);

  const imgData = octx.getImageData(0, 0, sw, sh);
  const d = imgData.data;

  // Estimate local paper color from the perimeter edges of the crop (average of 4 strips)
  let topR = 0, topG = 0, topB = 0, topN = 0;
  let botR = 0, botG = 0, botB = 0, botN = 0;
  for (let x = 0; x < sw; x += 2) {
    const ti = (4 * sw + x) * 4;
    topR += d[ti]; topG += d[ti + 1]; topB += d[ti + 2]; topN++;
    const bi = ((sh - 5) * sw + x) * 4;
    botR += d[bi]; botG += d[bi + 1]; botB += d[bi + 2]; botN++;
  }
  topR /= topN; topG /= topN; topB /= topN;
  botR /= botN; botG /= botN; botB /= botN;

  // Softly fade perimeter background paper into pure transparency while keeping interior hourglass glow intact
  const cx = sw * 0.5;
  const cy = sh * 0.54;

  for (let y = 0; y < sh; y++) {
    const ty = y / (sh - 1);
    const bgR = topR * (1 - ty) + botR * ty;
    const bgG = topG * (1 - ty) + botG * ty;
    const bgB = topB * (1 - ty) + botB * ty;

    for (let x = 0; x < sw; x++) {
      const idx = (y * sw + x) * 4;
      const r = d[idx];
      const g = d[idx + 1];
      const b = d[idx + 2];

      // Distance from interpolated warm paper backdrop
      const dr = r - bgR;
      const dg = g - bgG;
      const db = b - bgB;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);

      // Detect color richness: green ribbons or golden sand/halo
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      const isWarmGold = (r - b) > 20;
      const isEmerald = (g - r) >= -2 && g > b + 4 && dist > 10;

      // Normalized radial distance from center of hourglass interior (protect central glow)
      const rx = (x - cx) / (sw * 0.42);
      const ry = (y - cy) / (sh * 0.42);
      const radial = Math.sqrt(rx * rx + ry * ry);

      // Compute clean foreground coverage alpha
      let alpha = smoothstep(13, 33, dist);
      if (isWarmGold) {
        alpha = Math.max(alpha, smoothstep(20, 38, r - b));
      }
      if (isEmerald) {
        alpha = Math.max(alpha, smoothstep(12, 28, dist));
      }
      // Feather extreme crop edges gracefully so zero hard box border can ever appear
      const edgeX = Math.min(x, sw - 1 - x) / 34;
      const edgeY = Math.min(y, sh - 1 - y) / 34;
      const edgeFeather = Math.min(1, edgeX) * Math.min(1, edgeY);

      // Suppress faint outer paper grain near perimeter or below lower ribbon shadow
      if ((radial > 0.78 && chroma < 20 && dist < 24) || (y > sh * 0.90 && chroma < 22 && dist < 28)) {
        alpha = 0;
      }

      const finalAlpha = Math.max(0, Math.min(1, alpha * edgeFeather));
      d[idx + 3] = Math.round(finalAlpha * 255);
    }
  }

  octx.putImageData(imgData, 0, 0);
  return off;
}

/**
 * Generates an Android 13+ monochrome silhouette icon from the extracted transparent emblem.
 */
function buildMonochromeEmblem(emblemCanvas, size) {
  const fitFactor = 0.62;
  const sw = emblemCanvas.width;
  const sh = emblemCanvas.height;
  const destW = size * fitFactor;
  const destH = (sh / sw) * destW;
  const destX = (size - destW) / 2;
  const destY = (size - destH) / 2;

  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(emblemCanvas, 0, 0, sw, sh, destX, destY, destW, destH);

  const imgData = ctx.getImageData(0, 0, size, size);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
    const lum = (r * 0.299 + g * 0.587 + b * 0.114);
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    // Keep only bold sculptural hourglass ribbons & gold halo (eliminates background glow noise)
    const inkStrength = Math.max(255 - lum, chroma * 1.45);
    const solidMask = smoothstep(42, 96, inkStrength) * smoothstep(110, 220, a);
    d[i] = 15;
    d[i + 1] = 35;
    d[i + 2] = 26;
    d[i + 3] = Math.round(solidMask * 255);
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas.toBuffer('image/png');
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

async function main() {
  console.log('Generating CalmClock Living Hourglass icons, monochrome layers, splash screens & Play assets...');

  if (!fs.existsSync(sourceLogoPath)) {
    throw new Error(`Source logo not found at ${sourceLogoPath}`);
  }

  const sourceImg = await loadImage(sourceLogoPath);
  const emblemCanvas = extractSeamlessEmblem(sourceImg);
  const sw = emblemCanvas.width;
  const sh = emblemCanvas.height;

  // 1. Render App Icon (Seamless porcelain ivory background — ZERO rectangular seam!)
  function renderIcon(size, mode = 'full') {
    // mode: 'full' (opaque square/web/Play icon), 'rounded-legacy' (distinct silhouette), 'round-legacy' (circle), 'foreground' (transparent)
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');

    if (mode === 'full') {
      const grad = ctx.createRadialGradient(size * 0.5, size * 0.42, size * 0.05, size * 0.5, size * 0.5, size * 0.72);
      grad.addColorStop(0, '#FDFBF8');
      grad.addColorStop(1, '#F6F2EB');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    } else if (mode === 'rounded-legacy') {
      const pad = size * 0.04;
      const box = size - pad * 2;
      drawRoundedRectPath(ctx, pad, pad, box, box, size * 0.22);
      ctx.clip();
      ctx.fillStyle = '#FAF8F5';
      ctx.fillRect(0, 0, size, size);
    } else if (mode === 'round-legacy') {
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size * 0.46, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#FAF8F5';
      ctx.fillRect(0, 0, size, size);
    }

    const fitFactor = mode === 'foreground' ? 0.66 : 0.78;
    const destW = size * fitFactor;
    const destH = (sh / sw) * destW;
    const destX = (size - destW) / 2;
    const destY = (size - destH) / 2;

    ctx.drawImage(emblemCanvas, 0, 0, sw, sh, destX, destY, destW, destH);
    return canvas.toBuffer('image/png');
  }

  // 2. Render Seamless Full-Bleed Splash Screen (No square crop seam, flowing waves edge-to-edge)
  function renderSplash(width, height) {
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');

    // Full-bleed Sanctuary Ivory studio gradient
    const bgGrad = ctx.createRadialGradient(width * 0.5, height * 0.42, 0, width * 0.5, height * 0.5, Math.max(width, height) * 0.75);
    bgGrad.addColorStop(0, '#FDFBF7');
    bgGrad.addColorStop(0.6, '#FAF6F0');
    bgGrad.addColorStop(1, '#F3ECE2');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Flowing organic emerald silk waves along bottom edge
    const waveH = Math.min(height * 0.22, 240);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, height - waveH * 0.7);
    ctx.bezierCurveTo(width * 0.28, height - waveH * 0.95, width * 0.62, height - waveH * 0.15, width, height - waveH * 0.62);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    const wave1 = ctx.createLinearGradient(0, height - waveH, width, height);
    wave1.addColorStop(0, 'rgba(167, 203, 176, 0.22)');
    wave1.addColorStop(1, 'rgba(6, 78, 59, 0.22)');
    ctx.fillStyle = wave1;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, height - waveH * 0.22);
    ctx.bezierCurveTo(width * 0.38, height - waveH * 0.42, width * 0.68, height - waveH * 1.05, width, height - waveH * 0.58);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    const wave2 = ctx.createLinearGradient(0, height - waveH, width, height);
    wave2.addColorStop(0, 'rgba(15, 118, 110, 0.35)');
    wave2.addColorStop(1, 'rgba(6, 78, 59, 0.55)');
    ctx.fillStyle = wave2;
    ctx.fill();
    ctx.restore();

    const minDim = Math.min(width, height);
    const emblemW = Math.min(minDim * 0.46, 360);
    const emblemH = (sh / sw) * emblemW;
    const emblemX = (width - emblemW) / 2;
    const emblemY = height * 0.38 - emblemH * 0.55;

    // Soft ambient radial golden glow behind hourglass neck
    const glow = ctx.createRadialGradient(width * 0.5, emblemY + emblemH * 0.5, 4, width * 0.5, emblemY + emblemH * 0.5, emblemW * 0.65);
    glow.addColorStop(0, 'rgba(230, 190, 80, 0.18)');
    glow.addColorStop(1, 'rgba(230, 190, 80, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    ctx.drawImage(emblemCanvas, 0, 0, sw, sh, emblemX, emblemY, emblemW, emblemH);

    // Editorial Wordmark & Subtitle centered below hourglass
    const titleSize = Math.round(Math.max(24, Math.min(width * 0.088, 64)));
    ctx.font = `400 ${titleSize}px "Cormorant Garamond", "Garamond", "Georgia", serif`;
    ctx.textBaseline = 'middle';
    const textY = emblemY + emblemH + titleSize * 0.92;

    const wCalm = ctx.measureText('Calm').width;
    const wClock = ctx.measureText('Clock').width;
    const startX = (width - (wCalm + wClock)) / 2;

    ctx.fillStyle = '#063D2D';
    ctx.fillText('Calm', startX, textY);
    ctx.fillStyle = '#B8893A';
    ctx.fillText('Clock', startX + wCalm, textY);

    const subSize = Math.round(Math.max(9, titleSize * 0.22));
    ctx.font = `500 ${subSize}px "Plus Jakarta Sans", "Segoe UI", sans-serif`;
    ctx.fillStyle = '#4E6B5C';
    ctx.textAlign = 'center';
    ctx.fillText('M I N D F U L   F O C U S   &   F L O W', width / 2, textY + titleSize * 0.74);

    return canvas.toBuffer('image/png');
  }

  // 3. Render 1024 x 500 Play Store Feature Graphic
  function renderFeatureGraphic() {
    const W = 1024, H = 500;
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');

    // Warm porcelain gradient backdrop
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#FDFBF7');
    bg.addColorStop(0.55, '#F8F4EC');
    bg.addColorStop(1, '#EFEAE0');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle emerald wave ribbon across bottom right
    ctx.beginPath();
    ctx.moveTo(0, H - 55);
    ctx.bezierCurveTo(320, H - 15, 620, H - 115, W, H - 65);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    const wGrad = ctx.createLinearGradient(0, H - 115, W, H);
    wGrad.addColorStop(0, 'rgba(111, 159, 128, 0.14)');
    wGrad.addColorStop(1, 'rgba(6, 78, 59, 0.28)');
    ctx.fillStyle = wGrad;
    ctx.fill();

    // Hourglass Hero on right side
    const eW = 340;
    const eH = (sh / sw) * eW;
    const eX = 648;
    const eY = (H - eH) / 2 - 8;

    const aura = ctx.createRadialGradient(eX + eW * 0.5, eY + eH * 0.52, 10, eX + eW * 0.5, eY + eH * 0.52, 220);
    aura.addColorStop(0, 'rgba(230, 190, 80, 0.22)');
    aura.addColorStop(0.6, 'rgba(111, 159, 128, 0.08)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(420, 0, 604, H);

    ctx.drawImage(emblemCanvas, 0, 0, sw, sh, eX, eY, eW, eH);

    // Editorial Typography on left side
    const leftX = 64;
    ctx.font = '500 84px "Cormorant Garamond Medium", "Cormorant Garamond", "Georgia", serif';
    ctx.textBaseline = 'alphabetic';
    const calmWidth = ctx.measureText('Calm').width;

    ctx.fillStyle = '#063D2D';
    ctx.fillText('Calm', leftX, 205);
    ctx.fillStyle = '#B8893A';
    ctx.fillText('Clock', leftX + calmWidth, 205);

    ctx.font = '500 24px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.fillStyle = '#334E3F';
    ctx.fillText('Mindful Focus Timer & Guided Breathing', leftX, 258);

    // Three clean sanctuary pills
    const pills = ['3D Living Hourglass', 'Ambient Soundscapes', '100% Offline & Private'];
    let px = leftX;
    const py = 304;
    ctx.font = '500 14.5px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    for (const label of pills) {
      const tw = ctx.measureText(label).width;
      const pw = tw + 24;
      const ph = 36;
      drawRoundedRectPath(ctx, px, py, pw, ph, 18);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(111, 159, 128, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = '#244032';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, px + 12, py + ph / 2);
      px += pw + 10;
    }

    return canvas.toBuffer('image/png');
  }

  // Generate Web, Store & PWA Icons
  fs.writeFileSync(path.join(root, 'assets', 'calmclock-logo-1024.png'), renderIcon(1024, 'full'));
  fs.mkdirSync(path.join(root, 'icons'), { recursive: true });
  fs.writeFileSync(path.join(root, 'icons', 'icon-192.png'), renderIcon(192, 'full'));
  fs.writeFileSync(path.join(root, 'icons', 'icon-512.png'), renderIcon(512, 'full'));
  fs.writeFileSync(path.join(root, 'apple-touch-icon.png'), renderIcon(180, 'full'));

  // Generate Play Store 1024x500 Feature Graphic
  fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(root, 'docs', 'feature-graphic.png'), renderFeatureGraphic());

  // Generate Android Mipmap Icons (distinct legacy silhouettes + transparent adaptive fg + Android 13 monochrome)
  const resDir = path.join(root, 'android/app/src/main/res');
  if (fs.existsSync(resDir)) {
    const densities = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
    for (const [density, size] of Object.entries(densities)) {
      const folder = path.join(resDir, `mipmap-${density}`);
      fs.mkdirSync(folder, { recursive: true });

      fs.writeFileSync(path.join(folder, 'ic_launcher.png'), renderIcon(size, 'rounded-legacy'));
      fs.writeFileSync(path.join(folder, 'ic_launcher_round.png'), renderIcon(size, 'round-legacy'));

      const fgSize = Math.round((size * 108) / 48);
      fs.writeFileSync(path.join(folder, 'ic_launcher_foreground.png'), renderIcon(fgSize, 'foreground'));
      fs.writeFileSync(path.join(folder, 'ic_launcher_monochrome.png'), buildMonochromeEmblem(emblemCanvas, fgSize));
    }

    // Generate borderless Android 12+ Splash emblem & nodpi splash cleanly
    const nodpiSplashDir = path.join(resDir, 'drawable-nodpi');
    fs.mkdirSync(nodpiSplashDir, { recursive: true });
    const splashLogoCanvas = createCanvas(432, 432);
    const sctx = splashLogoCanvas.getContext('2d');
    const logoW = 432 * 0.56;
    const logoH = (sh / sw) * logoW;
    sctx.drawImage(emblemCanvas, 0, 0, sw, sh, (432 - logoW) / 2, (432 - logoH) / 2, logoW, logoH);
    fs.writeFileSync(path.join(nodpiSplashDir, 'splash_logo_mark.png'), splashLogoCanvas.toBuffer('image/png'));

    // Generate Splash Screens with consistent density ratios
    const splashTargets = [
      { folder: 'drawable-land-mdpi', w: 480, h: 320 },
      { folder: 'drawable-land-hdpi', w: 720, h: 480 },
      { folder: 'drawable-land-xhdpi', w: 960, h: 640 },
      { folder: 'drawable-land-xxhdpi', w: 1440, h: 960 },
      { folder: 'drawable-land-xxxhdpi', w: 1920, h: 1280 },
      { folder: 'drawable-port-mdpi', w: 320, h: 480 },
      { folder: 'drawable-port-hdpi', w: 480, h: 720 },
      { folder: 'drawable-port-xhdpi', w: 640, h: 960 },
      { folder: 'drawable-port-xxhdpi', w: 960, h: 1440 },
      { folder: 'drawable-port-xxxhdpi', w: 1280, h: 1920 }
    ];

    for (const target of splashTargets) {
      const outPath = path.join(resDir, target.folder, 'splash.png');
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, renderSplash(target.w, target.h));
    }

    // Remove legacy drawable/splash.png duplicate if unused in density-qualified splash folders, or match nodpi
    const legacySplash = path.join(resDir, 'drawable', 'splash.png');
    fs.writeFileSync(path.join(nodpiSplashDir, 'splash.png'), renderSplash(1080, 1920));
    if (fs.existsSync(legacySplash)) fs.unlinkSync(legacySplash);
  }

  console.log('CalmClock icons, monochrome layers, seamless splashes & feature graphic generated!');
}

main().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
