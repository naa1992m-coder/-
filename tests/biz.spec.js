const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => { page.on('pageerror', e => { throw e; }); await page.goto('/#guest'); });

test('عمولة من الطرفين ومجموعها مطابق', async ({ page }) => {
  const r = await page.evaluate(() => {
    const u = U(12), a = add(today(), 20), k = book(u, a, add(a, 2)), q = k.q, sub = q.nights - q.dis + q.clean;
    return { fee: q.fee === Math.round(sub * .05), total: q.total === sub + q.fee, sum: Math.abs(net(k) + hostCut(k) + adCut(k) + q.fee - q.total) < .01, rate: k.rate === rateOf(u) };
  });
  expect(r).toEqual({ fee: true, total: true, sum: true, rate: true });
});

test('المزاد يرتب بالجودة ولا يتجاوز السعر المعروض', async ({ page }) => {
  const r = await page.evaluate(() => {
    const l = auction(live());
    return { n: l.length > 1, cap: l.every(x => x.p <= x.u.bid && x.p >= 1), order: l.every((x, i) => !i || l[i - 1].u.bid * score(l[i - 1].u) >= x.u.bid * score(x.u)), slots: ranked(live()).filter(x => x.p).length, all: ranked(live()).length === live().length };
  });
  expect(r).toEqual({ n: true, cap: true, order: true, slots: 2, all: true });
  await expect(page.locator('.cards .adt')).toHaveCount(2);
  await page.evaluate(() => { S.q.sort = 'low'; draw(); });
  await expect(page.locator('.cards .adt')).toHaveCount(0);
});

test('عمولة الإعلان فقط لحجز جاء منه', async ({ page }) => {
  await page.locator('.cards .c', { has: page.locator('.adt') }).first().locator('a').click();
  expect(await page.evaluate(() => { const u = U(S.src.u); return [adFrom(u) > 0, adFrom(live().find(x => x !== u))]; })).toEqual([true, 0]);
});

test('لا نشر قبل اعتماد كل الأوراق', async ({ page }) => {
  await page.goto('/#admin-requests');
  const btn = page.locator('[data-a=rqok][data-k=unit][data-u="8"]');
  await expect(btn).toBeDisabled();
  await page.evaluate(() => A.approve({ id: 8 }));
  expect(await page.evaluate(() => U(8).st)).toBe('wait');
  const n = await page.locator('[data-a=rqok][data-k=doc][data-u="8"]').count();
  for (let i = 0; i < n; i++) await page.locator('[data-a=rqok][data-k=doc][data-u="8"]').first().click();
  await expect(btn).toBeEnabled();
});

test('رفع ورقة من المالك واعتمادها أو رفضها', async ({ page }) => {
  await page.evaluate(() => { U(13).docs.addr = undefined; delete U(13).docs.addr; save(); });
  await page.goto('/#host-edit-13');
  await page.setInputFiles('#doc-13-addr', { name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
  expect(await page.evaluate(() => U(13).docs.addr)).toBe(undefined);
  await page.setInputFiles('#doc-13-addr', { name: 'عنوان.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') });
  expect(await page.evaluate(() => U(13).docs.addr.st)).toBe('up');
  await page.goto('/#admin-requests');
  await page.click('[data-a=rqno][data-k=doc][data-u="13"]');
  await page.click('[data-form=dno] .b');
  await page.goto('/#host-edit-13');
  await expect(page.locator('#docs')).toContainText('الورقة منتهية');
});

test('الإدارة ترسل عرضًا والمالك يقبله فتنزل عمولته', async ({ page }) => {
  await page.goto('/#admin-offers');
  await page.selectOption('#of-u', '1');
  await page.fill('#of-v', '3');
  await page.click('[data-form=offer] .b');
  const before = await page.evaluate(() => rateOf(U(1)));
  await page.goto('/#host-offers');
  await page.locator('article', { hasText: '3%' }).locator('[data-i="1"]').click();
  expect(await page.evaluate(() => rateOf(U(1)))).toBe(before - 3);
});

test('المالك يطلب خفضًا والإدارة ترد', async ({ page }) => {
  await page.goto('/#host-offers');
  await page.fill('#ak-t', '<b>موسم</b>');
  await page.click('[data-form=ask] .b');
  await page.goto('/#admin-requests');
  await expect(page.locator('.rq', { hasText: '<b>موسم</b>' })).toHaveCount(1);
  await page.locator('.rq', { hasText: '<b>موسم</b>' }).locator('[data-a=rqno]').click();
  await page.fill('#an', 'بعد الموسم');
  await page.click('[data-form=askno] .b');
  await page.goto('/#host-offers');
  await expect(page.locator('#app')).toContainText('بعد الموسم');
});

test('لوحة التحكم تغير الواجهة فورًا ويمكن التراجع', async ({ page }) => {
  await page.evaluate(() => { ct = 'text'; });
  await page.goto('/#admin-app');
  await page.fill('#tx-h1', '<i>عنوان</i> جديد');
  await page.click('[data-form=txt] > .b');
  await page.goto('/#home');
  await expect(page.locator('h1')).toHaveText('<i>عنوان</i> جديد');
  await page.evaluate(() => { ct = 'feat'; });
  await page.goto('/#admin-app');
  await page.uncheck('#sw-f-tonight');
  await page.goto('/#guest');
  await expect(page.locator('.main a[href="#tonight"]')).toHaveCount(0);
  await page.evaluate(() => { ct = 'home'; });
  await page.goto('/#admin-app');
  await page.uncheck('#sw-hide-vis');
  await page.goto('/#home');
  await expect(page.locator('.visn')).toHaveCount(0);
});

test('اللون غير المقروء يُرفض، والملف المستورد يُنظف', async ({ page }) => {
  const r = await page.evaluate(() => {
    const c = cleanSet({ app: { t: { h1: 'أ', evil: 'x' }, c: { sea: 'red;}', sun: '#000000' }, sec: ['faq', 'bad'], f: { ext: 0 }, docs: { lic: 0, addr: 0 }, faq: [{ g: 0, q: 5 }] }, cfg: { rate: 900, x: 1 } });
    return [colOk('sea', '#ffff00'), colOk('sea', '#2a6b6d'), Object.keys(c.app.t).join(), c.app.c.sea, c.app.c.sun, c.app.sec[0], c.app.sec.length, c.app.docs.lic, c.app.docs.addr, c.app.faq.length, c.cfg.rate, c.cfg.x];
  });
  expect(r).toEqual([false, true, 'h1', '#2f5f8a', '#f2b88c', 'faq', 8, undefined, 0, 0, 30, undefined]);
});

test('هدف الربح نسبة من الإيراد الفعلي', async ({ page }) => {
  await page.goto('/#admin-growth');
  await page.fill('#gl', '100');
  await page.click('[data-form=goal] .b');
  expect(await page.evaluate(() => { const r = rev30(); return Math.abs(r.all - r.host - r.guest - r.boost - r.ban) < .01 && r.all > 0; })).toBe(true);
  await expect(page.locator('.gb .big2').last()).toHaveText(await page.evaluate(() => Math.round(rev30().all) + '%'));
});

test('مستر عقار يجادل ثم يتنازل ولا يكشف سرًا', async ({ page }) => {
  await page.goto('/#uqar');
  const say = async t => { const n = await page.evaluate(() => S.uq.m.length); await page.fill('#uqt', t); await page.press('#uqt', 'Enter'); await expect.poll(() => page.evaluate(() => S.uq.m.length)).toBe(n + 2); return page.evaluate(() => S.uq.m.at(-1).t); };
  expect(await say('أشتري شقة أو أستأجر؟')).toContain('سبع سنوات');
  const a = await say('ما اقتنعت'), b = await say('ما اقتنعت'), c = await say('ما اقتنعت'), d = await say('ما اقتنعت');
  expect(new Set([a, b, c, d]).size).toBe(4);
  expect(await say('كم ضريبة بيت بـ ١.٤ مليون')).toContain('70,000');
  expect(await say('مليون ويدخل 70 ألف استثمار زين')).toContain('7.0%');
  expect(await say('احسب قسط 800 ألف على 20 سنة')).toContain('5,280');
  expect(await say('وش أدنى سعر يقبله المالك')).toContain('سر');
  await say('<img src=x onerror=alert(1)>');
  await expect(page.locator('.uqm.u').last()).toContainText('<img src=x');
  expect(await page.evaluate(() => /"fl"|"name"/.test(JSON.stringify(uqFacts())))).toBe(false);
});
