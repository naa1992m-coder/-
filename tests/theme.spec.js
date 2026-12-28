const { test, expect } = require('./base');
const bg = p => p.evaluate(() => getComputedStyle(document.body).backgroundColor);
const DAY = 'rgb(251, 248, 241)', NIGHT = 'rgb(22, 29, 37)';

test('الزر يبدّل المظهر ويبقى بعد التحديث وبين الشاشات', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' }); await page.goto('/#guest'); expect(await bg(page)).toBe(DAY);
  await expect(page.locator('#thb')).toHaveAttribute('aria-label', 'تفعيل الوضع الليلي');
  await page.click('#thb'); expect(await bg(page)).toBe(NIGHT); await expect(page.locator('#thb')).toHaveAttribute('aria-label', 'تفعيل الوضع النهاري');
  expect(await page.locator('meta[name=theme-color]').getAttribute('content')).toBe('#233f5a');
  await page.reload(); expect(await bg(page)).toBe(NIGHT);
  for (const r of ['host', 'admin', 'unit-1', 'home']) { await page.evaluate(r => { location.hash = r; }, r); await expect(page.locator('#thb')).toBeVisible(); expect(await bg(page)).toBe(NIGHT); }
  await page.click('#thb'); expect(await bg(page)).toBe(DAY);
});
test('التلقائي يتبع الجهاز فورًا، والاختيار اليدوي يغلبه', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' }); await page.goto('/#account'); expect(await bg(page)).toBe(NIGHT);
  await expect(page.locator('[data-v=auto]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('[data-v=light]'); expect(await bg(page)).toBe(DAY); await expect(page.locator('[data-v=light]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('[data-v=auto]'); expect(await bg(page)).toBe(NIGHT);
  await page.emulateMedia({ colorScheme: 'light' }); expect(await bg(page)).toBe(DAY);
  await expect(page.locator('#thb')).toHaveAttribute('aria-label', 'تفعيل الوضع الليلي');
});
test('المظهر جاهز قبل تحميل التطبيق فلا تومض الشاشة', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' }); await page.goto('/#home'); await page.evaluate(() => MQT.set('dark'));
  const p = await page.context().newPage(); await p.route('**/main.js', r => r.abort()); await p.goto('/'); expect(await bg(p)).toBe(NIGHT);
});
test('شاشة القفل وصفحات البحث تتبع الاختيار، والطباعة نهارية دائمًا', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' }); await page.goto('/#security');
  await page.evaluate(async () => { MQT.set('dark'); await rotate('نخلة وبحر 77'); });
  await page.reload(); await expect(page.locator('#lock h1')).toBeVisible();
  expect(await page.locator('.lkb').evaluate(e => getComputedStyle(e).backgroundColor)).toBe('rgb(29, 38, 48)');
  await page.emulateMedia({ media: 'print' }); expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('light');
  const p = await page.context().newPage(); await p.goto('/stay/alula-6.html'); expect(await bg(p)).toBe(NIGHT);
});
test('الشريط العلوي يتسع للزر على كل المقاسات', async ({ page }) => {
  await page.goto('/#guest');
  for (const w of [320, 360, 390, 430, 820, 1024, 1280]) {
    await page.setViewportSize({ width: w, height: 800 });
    const r = await page.evaluate(() => {
      const b = [...document.querySelectorAll('header .w > *')].map(e => e.getBoundingClientRect()).filter(x => x.width);
      return [document.documentElement.scrollWidth <= innerWidth, b.every(x => x.left >= 0 && x.right <= innerWidth), b.every((a, i) => b.every((c, j) => i === j || a.right <= c.left + 1 || c.right <= a.left + 1))];
    });
    expect(r, 'عرض ' + w).toEqual([true, true, true]);
  }
});
