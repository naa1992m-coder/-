const { test, expect } = require('./base');

test.beforeEach(({ page }) => { page.on('pageerror', e => { throw e; }); });
const user = page => page.evaluate(() => { S.user = { name: 'ناصر', phone: '551234567', role: 'guest' }; draw(); });

test('مهلة المجموعة تنتهي فتعود الأيام والمبلغ', async ({ page }) => {
  await page.goto('/#guest');
  const r = await page.evaluate(() => {
    const u = U(12), a = add(today(), 20), b = add(a, 2);
    S.wallet = 100;
    const k = book(u, a, b, { n: 4, wal: 1 }), paid = paidAmt(k), blocked = free(u, a);
    const early = expire(k.hold - 1).length, late = expire(k.hold).length;
    return { blocked, early, late, st: k.st, back: k.back === Math.round(paid), wallet: S.wallet, open: free(u, a), note: S.notes[0].to };
  });
  expect(r).toEqual({ blocked: false, early: 0, late: 1, st: 'x', back: true, wallet: 100, open: true, note: 'guest' });
});

test('المهلة لا تتجاوز وقت الدخول', async ({ page }) => {
  await page.goto('/#guest');
  expect(await page.evaluate(() => {
    const u = U(12), at = (d, h) => { const x = D(d); x.setHours(h); return +x; }, t = today(), n = add(t, 1);
    return [holdEnd(u, n, at(t, 20)) === at(n, u.i), holdEnd(u, add(t, 9), at(t, 10)) === at(n, 10), holdEnd(u, t, at(t, 22)) === at(t, 23)];
  })).toEqual([true, true, true]);
});

test('تعديل المضيف لا يغير شروط حجز قائم', async ({ page }) => {
  await page.goto('/#guest');
  expect(await page.evaluate(() => {
    const u = U(1), was = rateOf(u), a = add(today(), 20), k = book(u, a, add(a, 1));
    u.pol = 'strict'; u.dep = 5000; u.i = 22;
    S.cfg.rate = 30;
    return [refund({ ...k, a: add(today(), 3) }).pc, k.tm.dep, k.tm.i, k.rate === was, rateOf(u) === was];
  })).toEqual([100, 500, 15, true, false]);
});

test('book ترفض ما يخالف القواعد', async ({ page }) => {
  await page.goto('/#guest');
  expect(await page.evaluate(() => {
    const u = U(12), a = add(today(), 20), w = U(8);
    return [book(u, a, add(a, 30)), book(u, a, a), book(u, a, add(a, 1), { g: 99 }), book(w, a, add(a, 1))];
  })).toEqual([null, null, null, null]);
});

test('إلغاء المضيف يعيد المبلغ كاملًا ويُبلغ الضيف', async ({ page }) => {
  await page.goto('/#guest');
  const id = await page.evaluate(() => { const a = add(today(), 20), k = book(U(1), a, add(a, 1)); save(); return k.id; });
  await page.goto('/#host-booking-' + id);
  await page.click('[data-a=hcx]');
  await page.click('[data-form=hcx] .b.r');
  await page.goto('/#alerts');
  await page.locator('.nt').first().click();
  await expect(page).toHaveURL(new RegExp('#trip-' + id));
  await expect(page.locator('#app')).toContainText('ألغى المضيف الحجز');
  expect(await page.evaluate(i => B(i).back === B(i).q.total, id)).toBe(true);
});

test('تجديد الترخيص يمر على الإدارة', async ({ page }) => {
  await page.goto('/#host-edit-13');
  const exp = await page.evaluate(() => add(today(), 400));
  await page.fill('#l-no', 'تجريبي 99');
  await page.fill('#l-exp', exp);
  await page.click('[data-form=lic] .b');
  expect(await page.evaluate(() => U(13).exp)).not.toBe(exp);
  await page.goto('/#admin-review-13');
  await page.click('[data-a=ren][data-i="1"]');
  expect(await page.evaluate(() => [U(13).exp, U(13).lic, U(13).ren])).toEqual([exp, 'تجريبي 99', undefined]);
});

test('الوحدة المرفوضة يعاد إرسالها', async ({ page }) => {
  await page.goto('/#admin-review-13');
  await page.click('[data-a=susp]');
  await page.goto('/#host-edit-13');
  await page.click('[data-form=lic] .b');
  expect(await page.evaluate(() => U(13).st)).toBe('wait');
});

test('رسالة التواصل تصل للإدارة ويعود الرد', async ({ page }) => {
  await page.goto('/#contact');
  await page.fill('#ct-n', '<img src=x>');
  await page.fill('#ct-b', '2101');
  await page.fill('#ct-m', 'سؤال');
  await page.click('[data-form=contact] .b');
  await page.goto('/#admin-messages');
  await expect(page.locator('article')).toContainText('<img src=x>');
  await expect(page.locator('article')).toContainText('حجز 2101');
  await page.fill('article textarea', 'هذا الرد');
  await page.click('article .b');
  await page.goto('/#contact');
  await expect(page.locator('#app')).toContainText('هذا الرد');
});

test('السعر المستهدف يطلب الدخول ثم يُحفظ', async ({ page }) => {
  await page.goto('/#tonight');
  const id = await page.locator('[data-a=trap]').first().getAttribute('data-id');
  await page.locator('[data-a=trap]').first().click();
  await expect(page).toHaveURL(/#login/);
  await page.fill('#lp', '0551234567');
  await page.check('#l-ok'); await page.check('#l-db');
  await page.click('[data-form=phone] .full');
  await page.fill('#lo', '1234');
  await page.fill('#ln', 'ناصر');
  await page.click('[data-form=otp] .full');
  await expect(page).toHaveURL(/#tonight/);
  expect(await page.evaluate(i => S.traps.some(x => x.u === +i), id)).toBe(true);
});

test('بيانات النسخة السابقة تُرقى ولا تضيع', async ({ page }) => {
  await page.goto('/#guest');
  await page.evaluate(() => {
    const o = JSON.parse(JSON.stringify(S));
    o.v = 3; delete o.notes; delete o.nn; o.fav = [1, 2, 3]; o.inbox = [{ t: 'أ', n: 'ب', m: 'ج' }];
    o.books.forEach(b => delete b.tm); o.cfg = { rate: 8, sub: 299, ext: 25, max: 29 };
    for (const k of ['ads', 'app', 'offers', 'reqs', 'hgoal', 'deals', 'cps', 'leads', 'fun', 'agr']) delete o[k]; o.units.forEach(u => { delete u.docs; delete u.bid; });
    localStorage.clear(); localStorage.setItem('maqeel-proto-3', JSON.stringify(o));
  });
  await page.reload();
  expect(await page.evaluate(() => [S.v, S.fav.length, S.books.every(b => b.tm.pol), S.inbox[0].id])).toEqual([6, 3, true, 1]);
  for (const h of ['admin-messages', 'contact', 'trips', 'alerts', 'host-growth', 'host-offers', 'admin-growth', 'admin-requests', 'admin-app']) await page.goto('/#' + h);
});

test('ملف التقويم بتوقيت الرياض', async ({ page }) => {
  await page.goto('/#guest');
  const [t, a] = await page.evaluate(() => { const a = add(today(), 20); return [icsOf(book(U(12), a, add(a, 1))), a]; });
  expect(t).toContain('DTSTART:' + a.replace(/-/g, '') + 'T130000Z');
});

test('كل الشاشات تعمل ولا تتجاوز العرض', async ({ page }) => {
  await user(await page.goto('/#guest').then(() => page));
  const id = await page.evaluate(() => { const a = add(today(), 20), k = book(U(1), a, add(a, 1), { n: 3 }); save(); return k.id; });
  for (const width of [360, 820, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const l = await page.evaluate(() => Object.keys(V).filter(k => !['unit', 'trip', 'host-booking', 'host-edit', 'admin-review', 'admin-dispute', 'deal', 'contract', 'host-contract'].includes(k)));
    for (const h of [...l, 'unit-1', 'trip-' + id, 'host-booking-' + id, 'host-booking-2102', 'host-edit-13', 'deal-1', 'deal-2', 'contract-' + id, 'host-contract-2101', 'admin-review-8', 'admin-dispute-1']) {
      await page.goto('/#' + h);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), h + ' ' + width).toBeLessThanOrEqual(0);
    }
  }
});

test('لا يُرسل رمز الدخول قبل الموافقتين، وتُحفظ الموافقة بتاريخها', async ({ page }) => {
  await page.goto('/#login');
  await expect(page.locator('#l-ok')).not.toBeChecked(); await expect(page.locator('#l-db')).not.toBeChecked();
  await page.fill('#lp', '0551234567');
  await page.click('[data-form=phone] .full');
  await expect(page.locator('#lpe')).toContainText('موافقتك'); await expect(page.locator('#lo')).toHaveCount(0);
  await page.check('#l-ok');
  await page.click('[data-form=phone] .full');
  await expect(page.locator('#lo')).toHaveCount(0);
  await page.check('#l-db');
  await page.click('[data-k=host]');
  await expect(page.locator('#l-ok')).toBeChecked(); await expect(page.locator('#l-db')).toBeChecked();
  await page.click('[data-form=phone] .full');
  await page.fill('#lo', '1234'); await page.fill('#ln', 'سارة');
  await page.click('[data-form=otp] .full');
  await expect(page).toHaveURL(/#host/);
  expect(await page.evaluate(() => [S.user.ok.v === PVER, S.user.ok.at === today()])).toEqual([true, true]);
  await page.goto('/#security'); await expect(page.locator('#cons')).toContainText('النسخة 1');
});
