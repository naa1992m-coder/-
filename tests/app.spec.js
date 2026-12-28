const { test, expect } = require('./base');

test.beforeEach(({ page }) => { page.on('pageerror', e => { throw e; }); });

test('حجز الليلة يطلب الدخول ثم يكتمل', async ({ page }) => {
  await page.goto('/#tonight');
  await page.locator('[data-a=take]').first().click();
  await page.check('#c-ok');
  await page.click('[data-a=confirm]');
  await page.fill('#lp', '0551234567');
  await page.check('#l-ok'); await page.check('#l-db');
  await page.click('[data-form=phone] .full');
  await page.fill('#lo', '1234');
  await page.fill('#ln', 'ناصر');
  await page.click('[data-form=otp] .full');
  await page.click('[data-a=confirm]');
  await expect(page).toHaveURL(/#trip-\d+/);
});

test('السعر المستهدف يُحجز بالسعر نفسه', async ({ page }) => {
  await page.goto('/#tonight');
  const r = await page.evaluate(() => {
    S.traps = [{ u: 11, t: 440 }]; S.h = 20;
    const k = hunt(); return { n: k.length, paid: k[0].q.nights - k[0].q.drop };
  });
  expect(r).toEqual({ n: 1, paid: 440 });
});

test('لا يقبل حجزين لليلة نفسها', async ({ page }) => {
  await page.goto('/#guest');
  expect(await page.evaluate(() => {
    const u = U(12), a = today(), b = add(a, 1);
    return [!!book(u, a, b), book(u, a, b)];
  })).toEqual([true, null]);
});

test('لا تُنشر وحدة ترخيصها منتهٍ', async ({ page }) => {
  await page.goto('/#admin-review-9');
  await expect(page.locator('[data-a=approve]')).toBeDisabled();
});

for (const width of [360, 768, 1280]) test(`لا تمرير أفقي عند ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 800 });
  for (const h of ['alerts', 'home', 'guest', 'tonight', 'unit-3', 'login', 'join', 'help', 'host', 'host-calendar', 'admin']) {
    await page.goto('/#' + h);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), h).toBeLessThanOrEqual(0);
  }
});
