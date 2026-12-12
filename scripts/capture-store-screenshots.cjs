const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const distDir = path.resolve(__dirname, '../dist');
const output = path.resolve(__dirname, '../docs/store-screenshots');
fs.mkdirSync(output, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg'
};

function startStaticServer(rootDir) {
  const server = http.createServer((req, res) => {
    const reqPath = (req.url || '/').split('?')[0];
    let filePath = path.join(rootDir, reqPath === '/' ? 'index.html' : reqPath);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

(async () => {
  const server = await startStaticServer(distDir);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/index.html`;

  const browser = await chromium.launch({ headless: true });

  async function openContext(initFn) {
    const ctx = await browser.newContext({
      viewport: { width: 432, height: 864 }, // Renders 1080 x 2160 crisp 1:2 portrait PNG
      deviceScaleFactor: 2.5,
      hasTouch: true,
      isMobile: true
    });
    if (initFn) await ctx.addInitScript(initFn);
    const page = await ctx.newPage();
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    return { ctx, page };
  }

  try {
    // 1. Light Theme — Active 3D Living Hourglass (35% elapsed: sand flowing smoothly)
    {
      const { ctx, page } = await openContext(() => {
        localStorage.setItem('cc_theme', 'false');
        localStorage.setItem('cc_sound', 'true');
        localStorage.setItem('cc_soundtrack', JSON.stringify('rain'));
        localStorage.setItem('cc_intention', JSON.stringify('Deep focus, one calm breath at a time'));
        const total = 25 * 60000;
        const rem = Math.round(total * 0.62);
        localStorage.setItem('cc_session', JSON.stringify({
          version: 1, state: 'RUNNING', selectedMinutes: 25,
          totalMs: total, remainingMs: rem, targetTime: Date.now() + rem,
          breathStartTime: 0, breathingWasSkipped: false
        }));
      });
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(output, '01-focus-session.png') });
      await ctx.close();
    }

    // 2. Dark Theme — Obsidian Sanctuary Active Hourglass
    {
      const { ctx, page } = await openContext(() => {
        localStorage.setItem('cc_theme', 'true');
        localStorage.setItem('cc_sound', 'true');
        localStorage.setItem('cc_soundtrack', JSON.stringify('bowls'));
        localStorage.setItem('cc_intention', JSON.stringify('Evening study sanctuary'));
        const total = 30 * 60000;
        const rem = Math.round(total * 0.45);
        localStorage.setItem('cc_session', JSON.stringify({
          version: 1, state: 'RUNNING', selectedMinutes: 30,
          totalMs: total, remainingMs: rem, targetTime: Date.now() + rem,
          breathStartTime: 0, breathingWasSkipped: false
        }));
      });
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(output, '02-dark-theme.png') });
      await ctx.close();
    }

    // 3. Guided Breathing Sanctuary (bloom fully visible, hourglass faded out cleanly)
    {
      const { ctx, page } = await openContext(() => {
        localStorage.setItem('cc_theme', 'false');
        localStorage.setItem('cc_session', JSON.stringify({
          version: 1, state: 'BREATHING', selectedMinutes: 25,
          totalMs: 1500000, remainingMs: 1500000, targetTime: 0,
          breathStartTime: Date.now() - 2500, breathingWasSkipped: false
        }));
      });
      await page.waitForTimeout(900);
      await page.screenshot({ path: path.join(output, '03-guided-breathing.png') });
      await ctx.close();
    }

    // 4. Ambient Soundscapes Studio
    {
      const { ctx, page } = await openContext(() => {
        localStorage.setItem('cc_theme', 'false');
        localStorage.setItem('cc_sound', 'true');
        localStorage.setItem('cc_soundtrack', JSON.stringify('forest'));
      });
      await page.click('#soundChip');
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(output, '04-ambient-soundscapes.png') });
      await ctx.close();
    }

    // 5. Private On-Device Session Statistics
    {
      const { ctx, page } = await openContext(() => {
        localStorage.setItem('cc_theme', 'false');
        localStorage.setItem('cc_history', JSON.stringify([
          { durationMinutes: 25, completedAt: new Date().toISOString(), breathingCompleted: true },
          { durationMinutes: 30, completedAt: new Date().toISOString(), breathingCompleted: true },
          { durationMinutes: 45, completedAt: new Date(Date.now() - 86400000).toISOString(), breathingCompleted: true },
          { durationMinutes: 20, completedAt: new Date(Date.now() - 172800000).toISOString(), breathingCompleted: false }
        ]));
      });
      await page.click('#statsToggle');
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(output, '05-session-statistics.png') });
      await ctx.close();
    }

    console.log(`Captured 5 updated store screenshots in ${output}`);
  } finally {
    await browser.close();
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
