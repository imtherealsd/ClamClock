const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const output = path.resolve('docs/store-screenshots');
fs.mkdirSync(output, { recursive: true });

async function shot(page, name) {
  await page.screenshot({ path: path.join(output, `${name}.png`), fullPage: true });
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5, colorScheme: 'light' });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:3000/index.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#intentionInput').fill('Deep work, one calm step at a time');
  await shot(page, '01-focus-session');

  await page.locator('#themeToggle').click();
  await shot(page, '02-dark-theme');

  await page.close();
  const breathingContext = await browser.newContext({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5, colorScheme: 'light' });
  await breathingContext.addInitScript(() => localStorage.setItem('cc_session', JSON.stringify({ version: 1, state: 'BREATHING', selectedMinutes: 25, totalMs: 1500000, remainingMs: 1500000, targetTime: 0, breathStartTime: Date.now(), breathingWasSkipped: false })));
  const breathingPage = await breathingContext.newPage();
  await breathingPage.goto('http://127.0.0.1:3000/index.html', { waitUntil: 'domcontentloaded' });
  await breathingPage.waitForTimeout(150);
  await shot(breathingPage, '03-guided-breathing');
  await breathingContext.close();

  const statsContext = await browser.newContext({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5, colorScheme: 'light' });
  await statsContext.addInitScript(() => {
    localStorage.setItem('cc_session', JSON.stringify({ version: 1, state: 'IDLE', selectedMinutes: 25, totalMs: 1500000, remainingMs: 1500000, targetTime: 0, breathStartTime: 0, breathingWasSkipped: false }));
    localStorage.setItem('cc_history', JSON.stringify([
      { durationMinutes: 25, completedAt: new Date().toISOString(), breathingCompleted: true },
      { durationMinutes: 20, completedAt: new Date(Date.now() - 86400000).toISOString(), breathingCompleted: true },
      { durationMinutes: 45, completedAt: new Date(Date.now() - 172800000).toISOString(), breathingCompleted: false }
    ]));
  });
  const statsPage = await statsContext.newPage();
  await statsPage.goto('http://127.0.0.1:3000/index.html', { waitUntil: 'domcontentloaded' });
  await statsPage.locator('#statsToggle').click();
  await shot(statsPage, '04-session-statistics');
  await statsContext.close();

  await browser.close();
  console.log(`Captured 4 store screenshots in ${output}`);
})().catch(error => { console.error(error); process.exitCode = 1; });
