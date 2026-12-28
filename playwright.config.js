const { defineConfig } = require('@playwright/test');
// متصفح جاهز على الجهاز، وإلا يستخدم متصفح Playwright
const chrome = process.env.CHROME || ['/opt/pw-browsers/chromium'].find(p => require('fs').existsSync(p));
module.exports = defineConfig({
  testDir: 'tests',
  use: { baseURL: 'http://localhost:5173', storageState: { cookies: [], origins: [{ origin: 'http://localhost:5173', localStorage: [{ name: 'maqeel-hi', value: '"off"' }] }] }, viewport: { width: 390, height: 844 }, launchOptions: chrome ? { executablePath: chrome } : {} },
  webServer: { command: 'npm run dev', url: 'http://localhost:5173', reuseExistingServer: true },
});
