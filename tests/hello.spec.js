const { test, expect } = require('@playwright/test');
test.use({ storageState: { cookies: [], origins: [] } });
test('مستر عقار يرحب بالضيف مرة في اليوم ويعرض ليلة فاضية بسعرها الفعلي', async ({ page }) => {
  await page.goto('/#guest');
  await expect(page.locator('#hi')).toContainText('حياك الله');
  await page.click('#hi [data-k=sea]');
  const r = await page.evaluate(() => { const u = hiBest('sea'); return [free(u, today()), u.k, R(dp(u)), u.name, u.id]; });
  expect(r.slice(0, 2)).toEqual([true, 'sea']);
  await expect(page.locator('#hi')).toContainText(r[3]); await expect(page.locator('#hi')).toContainText(r[2]);
  await page.click('#hi [data-a=take]');
  await expect(page).toHaveURL(/#checkout/); await expect(page.locator('#hi')).toBeHidden();
  await page.goto('/#guest'); await page.waitForTimeout(1300); await expect(page.locator('#hi')).toBeHidden();
});
test('للمضيف ترحيب مستقل، ومن أوقفه لا يراه', async ({ page }) => {
  await page.goto('/#host');
  await expect(page.locator('#hi')).toContainText('راعي العقار');
  await page.click('#hi [data-a=hin]');
  await page.goto('/#guest'); await page.reload(); await page.waitForTimeout(1300);
  await expect(page.locator('#hi')).toBeHidden();
});
test('إذا امتلأ كل شيء يقولها بصراحة، والإدارة توقف الترحيب', async ({ page }) => {
  await page.goto('/#guest'); await expect(page.locator('#hi .hio')).toBeVisible();
  await page.evaluate(() => S.units.forEach(u => u.bl.push(today())));
  await page.click('#hi [data-k=city]'); await expect(page.locator('#hi')).toContainText('الليلة كل شي محجوز');
  await page.evaluate(() => { hiEnd(); localStorage.removeItem('maqeel-hi'); S.app.f.hello = 0; draw(); });
  await page.waitForTimeout(1300); await expect(page.locator('#hi')).toBeHidden();
});
