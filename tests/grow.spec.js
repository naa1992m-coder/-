const { test, expect } = require('@playwright/test');
test.beforeEach(async ({ page }) => { await page.goto('/#guest'); });
const run = (page, f) => page.evaluate(f);

test('البحث الذكي يفهم الجملة ويشرح النتيجة', async ({ page }) => {
  const o = await run(page, () => readAsk('مزرعة بمسبح في الطائف لـ ٦ أشخاص نهاية الأسبوع تحت ٩٠٠'));
  expect([o.k, o.pt, o.g, o.max, o.n, o.am.join()]).toEqual(['farm', 'taif', 6, 900, 2, 'pool']);
  await page.fill('#ask', 'مخيم فيه مشب ليلتين'); await page.click('[data-form=sask] button');
  await expect(page).toHaveURL(/#smart/);
  await expect(page.locator('.ans').first()).toContainText('مخيم');
});
test('نص البحث لا يدخل الصفحة وسومًا', async ({ page }) => {
  await run(page, () => { S.ask = '"><img src=x onerror=window.bad=1> شاليه'; location.hash = 'smart'; });
  await page.waitForSelector('.ans'); expect(await run(page, () => window.bad)).toBeUndefined();
});
test('خصم واحد لليلة، والقسيمة لا تمس مستحق المضيف', async ({ page }) => {
  const r = await run(page, () => {
    const u = U(1), a = add(today(), 20), b = add(a, 7), q = quote(u, a, b), p = quote(u, a, b, { cp: S.cps ? S.cps[0].code : 'AHLAN' }), z = quote(u, a, b, { nod: 1 });
    return [q.total <= z.total, q.dis < q.nights, p.total <= q.total, q.dis === p.dis];
  });
  expect(r).toEqual([true, true, true, true]);
});
test('التقييم بعد الإقامة فقط، والمخفي يخرج من المتوسط', async ({ page }) => {
  const r = await run(page, () => {
    const u = U(1), n = u.rv.length, before = stars(u);
    u.rv.unshift({ s: 1, t: 'x', c: {}, d: today() }); const low = stars(u) < before; u.rv[0].hid = 'إعلان';
    const b = S.books.find(b => b.me && b.stage !== 3) || book(U(3), add(today(), 9), add(today(), 10)); const m = U(b.u).rv.length;
    document.body.insertAdjacentHTML('beforeend', revForm(b)); try { FM.rev({ id: b.id }); } catch {}
    return [low, stars(u) === before, U(b.u).rv.length === m, n >= 0];
  });
  expect(r).toEqual([true, true, true, true]);
});
test('طريقة الوصول ورمز الباب لا يظهران قبل وقتهما', async ({ page }) => {
  const r = await run(page, () => {
    const u = U(1); u.loc.code = '7788'; u.loc.how = 'سر الوصول';
    const k = book(u, add(today(), 20), add(today(), 21), { n: 1 }), w = wayIn(k); k.paid = 0; const un = wayIn(k);
    return [locBox(u).includes('سر الوصول'), un, w.includes('سر الوصول'), w.includes('7788')];
  });
  expect(r).toEqual([false, '', true, false]);
});
test('روابط الخرائط وحسابات التواصل من مواقعها فقط', async ({ page }) => {
  expect(await run(page, () => [mapOk('https://maps.app.goo.gl/a'), mapOk('javascript:alert(1)'), mapOk('https://evil.com/maps'), soOk('ig', 'https://www.instagram.com/a'), soOk('ig', 'https://instagram.com.evil.com/a'), Object.values(cleanSet({ app: { so: { x: 'http://x.com/a' } } }).app.so).join('')])).toEqual([true, false, false, true, false, '']);
});
test('جولة الصور تفتح وتتنقل وتغلق', async ({ page }) => {
  await page.goto('/#unit-3'); await page.click('[data-a=tour][data-id="3"].b');
  await expect(page.locator('#tct')).toHaveText('2 / 7'); await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#tct')).toHaveText('3 / 7'); await page.click('[data-a=tclose]');
  await expect(page.locator('#tour')).toBeHidden();
});
test('صورة المضيف تُحفظ وتحل محل التوضيحية', async ({ page }) => {
  await page.goto('/#host-edit-1');
  await page.setInputFiles('[data-med="1,p"]', 'www/icon-192.png');
  await expect(page.locator('.mdg img')).toHaveCount(1);
  await page.reload(); await expect(page.locator('.mdg img')).toHaveCount(1);
  expect(await run(page, () => tourOf(U(1))[0].x)).toBeUndefined();
});
test('الذيل فيه كل السياسات ولا يخترع حسابات', async ({ page }) => {
  await page.goto('/#home');
  for (const h of ['privacy', 'terms', 'contracts', 'payments', 'about', 'how']) await expect(page.locator(`footer a[href="#${h}"]`)).toHaveCount(1);
  await expect(page.locator('footer .soc a')).toHaveCount(0);
});
