const { test, expect } = require('@playwright/test');
test.beforeEach(async ({ page }) => { await page.goto('/'); });

async function custom(page, minutes) {
  await page.locator('#customDurationBtn').click();
  await page.locator('#customDurationInput').fill(String(minutes));
  await page.locator('#customDurationInput').press('Enter');
}

test('custom duration stays valid and survives restart', async ({ page }) => {
  await custom(page, 7);
  await expect(page.locator('#heroTime')).toHaveText('07:00');
  await page.reload();
  await expect(page.locator('#heroTime')).toHaveText('07:00');
  await expect(page.locator('#customDurationBtn')).toHaveAttribute('aria-checked', 'true');
  await custom(page, 0);
  await expect(page.locator('#heroTime')).toHaveText('07:00');
  await custom(page, 1.5);
  await expect(page.locator('#heroTime')).toHaveText('07:00');
});

test('active and paused countdowns survive reload without resetting', async ({ page }) => {
  await custom(page, 1);
  await page.clock.install();
  await page.locator('#primaryBtn').click();
  await page.clock.fastForward(20000);
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-state', 'RUNNING');
  await expect(page.locator('#heroTime')).toHaveText('00:40');
  await page.locator('#primaryBtn').click();
  await page.clock.fastForward(120000);
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-state', 'PAUSED');
  await expect(page.locator('#heroTime')).toHaveText('00:40');
});

test('completed countdown starts breathing and records one skipped session', async ({ page }) => {
  await custom(page, 1);
  await page.clock.install();
  await page.locator('#primaryBtn').click();
  await page.clock.fastForward(61000);
  await expect(page.locator('body')).toHaveAttribute('data-state', 'BREATHING');
  await page.locator('#skipBtn').click();
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-state', 'COMPLETE');
  await page.locator('#statsToggle').click();
  await expect(page.locator('#statTotalSessions')).toHaveText('1');
  await expect(page.locator('#statTotalTime')).toHaveText('1 min');
  expect(await page.evaluate(() => JSON.parse(localStorage.cc_history)[0].breathingCompleted)).toBe(false);
});

test('breathing completes across restart without duplicate history', async ({ page }) => {
  await custom(page, 1);
  await page.clock.install();
  await page.locator('#primaryBtn').click();
  await page.clock.fastForward(61000);
  await page.reload();
  await page.clock.fastForward(61000);
  await expect(page.locator('body')).toHaveAttribute('data-state', 'COMPLETE');
  await page.reload();
  expect(await page.evaluate(() => JSON.parse(localStorage.cc_history))).toHaveLength(1);
  expect(await page.evaluate(() => JSON.parse(localStorage.cc_history)[0].breathingCompleted)).toBe(true);
});

test('expired session restores into a fresh breathing exercise', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('cc_session', JSON.stringify({version:1,state:'RUNNING',selectedMinutes:1,totalMs:60000,remainingMs:60000,targetTime:Date.now()-120000,breathStartTime:0})));
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-state', 'BREATHING');
  await expect(page.locator('#cycleLabel')).toHaveText('Cycle 1 of 5');
});

test('statistics modal handles empty state, keyboard and clearing history', async ({ page }) => {
  await page.locator('#statsToggle').click();
  await expect(page.locator('#statsEmptyState')).toBeVisible();
  await expect(page.locator('#statsContent')).toBeHidden();
  await page.keyboard.press('Space');
  await expect(page.locator('body')).not.toHaveAttribute('data-state', 'RUNNING');
  await page.keyboard.press('Escape');
  await page.evaluate(() => localStorage.setItem('cc_history', JSON.stringify([{durationMinutes:25,completedAt:new Date().toISOString(),breathingCompleted:true}])));
  await page.locator('#statsToggle').click();
  await expect(page.locator('#statTotalSessions')).toHaveText('1');
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#clearHistoryBtn').click();
  await expect(page.locator('#statsEmptyState')).toBeVisible();
});

test('offline reload keeps bundled fonts and functioning timer', async ({ page, context }) => {
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#primaryBtn')).toBeVisible();
  await page.locator('#primaryBtn').click();
  await expect(page.locator('body')).toHaveAttribute('data-state', 'RUNNING');
  expect(await page.evaluate(() => document.fonts.check('400 16px "Space Mono"'))).toBe(true);
});

test('corrupt storage is ignored and mobile layout fits', async ({ page }) => {
  await page.addInitScript(() => { localStorage.cc_session = '{'; localStorage.cc_duration = '"bad"'; localStorage.cc_history = '[null,{}]'; });
  await page.reload();
  await expect(page.locator('#heroTime')).toHaveText('25:00');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('#statsToggle').click();
  await expect(page.locator('#statsEmptyState')).toBeVisible();
});

test('app loads without script errors or external requests', async ({ page }) => {
  const errors = [], external = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (!r.url().startsWith('http://127.0.0.1:3000')) external.push(r.url()); });
  await page.reload();
  await page.locator('#themeToggle').click();
  await page.locator('#statsToggle').click();
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});
