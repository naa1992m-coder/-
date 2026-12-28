const { test, expect } = require('./base');
test('الذيل يعرض شعارات الدفع والتواصل بألوانها، والحساب المضاف يصير رابطًا', async ({ page }) => {
  await page.goto('/#home'); const f = page.locator('.fpay');
  for (const n of ['مدى', 'Visa', 'Mastercard', 'Apple Pay', 'تابي', 'تمارا']) await expect(f.getByRole('img', { name: n })).toBeVisible();
  expect(await f.locator('.pm-tabby img').evaluate(i => i.decode().then(() => i.naturalWidth))).toBe(211);
  expect(await page.locator('.so-wa').evaluate(e => getComputedStyle(e).backgroundColor)).toBe('rgb(37, 211, 102)');
  await expect(page.locator('.soc a')).toHaveCount(0);
  await page.evaluate(() => { S.app.so = { x: 'https://x.com/enjoy' }; document.querySelector('#ft').innerHTML = foot(); });
  await expect(page.locator('.soc a.so-x')).toHaveAttribute('href', 'https://x.com/enjoy');
});
test('الدفع بتابي أو تمارا يُختار ويكمل الحجز', async ({ page }) => {
  await page.goto('/#home');
  await page.evaluate(() => { const a = add(today(), 20), b = add(today(), 23), u = live().find(u => span(u, a, b)); S.user = S.user || { name: 'تجربة' }; S.co = { u: u.id, a, b, n: 1 }; location.hash = 'checkout'; });
  await page.getByRole('radio', { name: /تمارا/ }).check(); expect(await page.evaluate(() => S.co.pay)).toBe(4);
  await page.getByRole('radio', { name: /تابي/ }).check(); await page.check('#c-ok'); await expect(page.getByRole('radio', { name: /تابي/ })).toBeChecked();
  await page.click('[data-a=confirm]'); await expect(page).toHaveURL(/#trip-/);
});
