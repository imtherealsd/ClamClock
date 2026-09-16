const { defineConfig } = require('@playwright/test');
module.exports = defineConfig({
  testDir: './tests',
  use: { baseURL: 'http://127.0.0.1:3000', viewport: { width: 393, height: 851 }, browserName: 'chromium' },
  webServer: { command: 'npm start', url: 'http://127.0.0.1:3000', reuseExistingServer: false },
});
