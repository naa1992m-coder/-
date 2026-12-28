const { test, expect } = require('@playwright/test');
test.beforeEach(({ page }) => { page.on('pageerror', e => { throw e; }); });

test('العرض الأقوى: خصم من السعر نفسه، والعدد ينقص مع الحجز ويرجع مع الإلغاء', async ({ page }) => {
  await page.goto('/#guest');
  await expect(page.locator('#fbar')).toContainText('50%');
  const r = await page.evaluate(() => {
    const x = flashes()[0], u = U(x.u), d = flDay(x), n = x.qty, k = book(u, d, add(d, 1));
    const o = [k.q.dis, Math.round(np(u, d) * x.pc / 100), x.used, k.q.why]; cancelB(k, 0, 'card'); return [...o, x.used, n];
  });
  expect(r[0]).toBe(r[1]); expect(r.slice(2, 5)).toEqual([1, 'العرض الأقوى', 0]); expect(r[5]).toBeGreaterThan(0);
  const a = await page.locator('#fbar [data-cd] span:nth-child(3) b').textContent(); await page.waitForTimeout(1300);
  expect(await page.locator('#fbar [data-cd] span:nth-child(3) b').textContent()).not.toBe(a);
});
test('إذا نفد العرض أو انتهى يختفي ولا يبدأ من جديد', async ({ page }) => {
  await page.goto('/#guest');
  expect(await page.evaluate(() => { const x = flashes()[0], u = U(x.u), d = flDay(x); x.used = x.qty; const a = flashOf(u)?.id === x.id; x.used = 0; x.z = Date.now() - 1; svcSeed(S); return [a, flashOf(u)?.id === x.id, quote(u, d, add(d, 1)).why.includes('الأقوى')]; })).toEqual([false, false, false]);
});
test('انتهاء العرض أثناء الدفع يعرض السعر الجديد قبل الحجز', async ({ page }) => {
  await page.goto('/#guest');
  await page.evaluate(() => { S.user = { name: 'سارة' }; const x = flashes()[0], d = flDay(x); window.fx = x.id; S.co = { u: x.u, a: d, b: add(d, 1), n: 1, live: 1, ok: 1 }; location.hash = 'checkout'; });
  await expect(page.locator('.flu')).toBeVisible();
  const n = await page.evaluate(() => { S.fd.find(x => x.id === fx).z = Date.now() - 1; return S.books.length; });
  await page.click('[data-a=confirm]'); await expect(page.locator('#toast')).toContainText('تغير السعر');
  expect(await page.evaluate(() => S.books.length)).toBe(n);
  await page.click('[data-a=confirm]'); await expect(page).toHaveURL(/#trip-/);
});
test('المضيف يشغّل عرضًا على وحدته فقط، ولا يكرره', async ({ page }) => {
  await page.goto('/#host-boost');
  await page.click('[data-form=flash] .b');
  await expect(page.locator('#hflash')).toContainText('يعمل الآن');
  await page.click('[data-form=flash] .b');
  expect(await page.evaluate(() => S.fd.filter(x => U(x.u).host === 'me').length)).toBe(1);
});
test('الخدمات الإضافية تدخل في السعر وفي حصة المضيف', async ({ page }) => {
  await page.goto('/#guest');
  expect(await page.evaluate(() => { const u = U(1), a = add(today(), 20), b = add(a, 2), x = book(u, a, b, { xs: [1, 99] }), y = quote(u, a, b); return [x.q.xt, x.q.total - y.total, Math.round(net(x) - (y.total - y.fee) * (1 - x.rate / 100))]; }))
    .toEqual([60, 63, Math.round(60 * (1 - await page.evaluate(() => rateOf(U(1))) / 100))]);
});
test('أقل عدد ليالٍ يُطبق إلا على ليلة اليوم', async ({ page }) => {
  await page.goto('/#guest');
  expect(await page.evaluate(() => { const u = U(12); u.mn = 2; const a = add(today(), 9); return [book(u, a, add(a, 1)), !!book(u, a, add(a, 2)), !!book(u, today(), add(today(), 1))]; })).toEqual([null, true, true]);
});
test('تغيير التواريخ يحتاج موافقة ويسوّي الفرق', async ({ page }) => {
  await page.goto('/#guest');
  const id = await page.evaluate(() => { const a = add(today(), 20), k = book(U(1), a, add(a, 3)); location.hash = 'trip-' + k.id; return k.id; });
  await page.click('[data-a=chg]');
  const d = await page.evaluate(() => [add(today(), 21), add(today(), 22)]);
  await page.fill('#cg-a', d[0]); await page.fill('#cg-b', d[1]); await expect(page.locator('#cgo')).toContainText('محفظتك');
  await page.click('[data-form=chg] .b');
  const w = await page.evaluate(id => { const b = B(id); return [b.a === add(today(), 20), S.wallet, paidAmt(b) - b.chg.q.total]; }, id);
  expect(w[0]).toBe(true);
  await page.goto('/#host-booking-' + id); await page.click('[data-a=chgok]');
  expect(await page.evaluate(id => { const b = B(id); return [b.a, b.b, S.wallet, paidAmt(b) === b.q.total]; }, id)).toEqual([...d, w[1] + w[2], true]);
});
test('التنبيهات: مكان جديد، وتاريخ فضي، وسعر نزل', async ({ page }) => {
  await page.goto('/#guest'); await page.click('[data-a=wts]');
  const r = await page.evaluate(() => {
    const a = add(today(), 25), b = add(a, 1), k = book(U(4), a, b), n = S.notes.length;
    S.wt.push({ id: 8, k: 'd', u: 4, a, b, hit: 0 }, { id: 9, k: 'p', u: 7, a, b, was: quote(U(7), a, b).total }); wtRun(); const z = S.notes.length - n;
    cancelB(k, 0, 'card'); U(7).px[a] = 100; U(7).px[a] = 100; S.wt[0].seen.pop(); wtRun(); wtRun(); return [z, S.notes.length - n];
  });
  expect(r).toEqual([0, 3]);
});
test('ملف التقويم يغلق الأيام ويكشف التعارض، والإزالة تفتحها', async ({ page }) => {
  await page.goto('/#host-sync');
  expect(await page.evaluate(() => {
    const u = U(1), c = d => d.replace(/-/g, ''), t = today(), n = u.bl.length, bk = S.books.find(b => b.u === 1 && b.st !== 'x');
    const f = `BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:${c(add(t, 40))}\r\nDTEND;VALUE=DATE:${c(add(t, 43))}\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:${c(bk.a)}\r\nDTEND;VALUE=DATE:${c(add(bk.a, 1))}\r\nEND:VEVENT\r\nEND:VCALENDAR`;
    const r = icsPut(u, 'منصة', f), again = icsPut(u, 'منصة', f), a = [r.ok.length, r.bad.length, u.sy.length, free(u, add(t, 41))]; syOff(u, u.sy[0]);
    return [...a, free(u, add(t, 41)), u.bl.length === n, icsIn(icsAll(u)).length > 0, again.ok.length];
  })).toEqual([3, 1, 1, false, true, true, true, 3]);
});
test('الحجز الخارجي يغلق الأيام ويدخل في الربح', async ({ page }) => {
  await page.goto('/#host-sync');
  const d = await page.evaluate(() => [add(today(), 50), add(today(), 52)]);
  await page.fill('#ob-a', d[0]); await page.fill('#ob-b', d[1]); await page.fill('#ob-v', '900'); await page.click('[data-form=ob] .b');
  expect(await page.evaluate(d => { const u = U(+S.units.find(u => u.ob.length).id); return [span(u, ...d), money(d[0].slice(0, 7)).o, book(u, ...d)]; }, d)).toEqual([false, 900, null]);
});
test('تسعير الموسم لا يتراكم', async ({ page }) => {
  await page.goto('/#host-season');
  const f = async () => { const d = await page.evaluate(() => add(today(), 30)); await page.fill('#sn-a', d); await page.fill('#sn-b', d); await page.selectOption('#sn-p', '50'); await page.click('[data-form=sn] .b'); return page.evaluate(d => np(U(1), d), d); };
  expect(await f()).toBe(await f());
});
test('بلاغ عاجل أثناء الإقامة وتعويض لا يتجاوز المدفوع', async ({ page }) => {
  await page.goto('/#guest');
  const id = await page.evaluate(() => { const k = book(U(4), today(), add(today(), 1)); k.stage = 1; location.hash = 'trip-' + k.id; draw(); return k.id; });
  await page.click('[data-a=sos]'); await page.selectOption('#tk-k', 'pic'); await page.fill('#tk-t', 'المجلس <b>مختلف</b> عن الصور'); await page.click('[data-form=tkt] .b');
  await page.goto('/#admin-support'); await expect(page.locator('.tkd').first()).toContainText('عاجل'); await expect(page.locator('.tkd').first()).toContainText('<b>مختلف</b>');
  const r = await page.evaluate(id => { const x = S.tix[0], m = tkMax(x), w = S.wallet; x.cp = m; const z = tkMax(x); x.cp = 0; return [m === Math.floor(paidAmt(B(id))), z, w]; }, id);
  expect(r.slice(0, 2)).toEqual([true, 0]);
  await page.click('[data-a=tkc]'); await page.fill('#tk-c', '50'); await page.click('[data-form=tkc] .b');
  expect(await page.evaluate(() => S.wallet)).toBe(r[2] + 50);
});
test('رابط التصويت يفتح القائمة، وكلمة مرور الإنترنت لا تظهر مبكرًا', async ({ page }) => {
  await page.goto('/#pick-3_7_999'); await expect(page.locator('[data-a=vme]')).toHaveCount(2);
  await page.evaluate(() => { const a = add(today(), 20), k = book(U(4), a, add(a, 1)); location.hash = 'trip-' + k.id; });
  await expect(page.locator('main')).toContainText('دليل الإقامة'); expect(await page.locator('main').innerHTML()).not.toContain('demo-1234');
});
test('من عنده بيانات قديمة لا يفقدها ويحصل على المميزات الجديدة', async ({ page }) => {
  await page.goto('/#guest');
  await page.evaluate(() => { const o = JSON.parse(JSON.stringify(S)); for (const k of ['wt', 'tix', 'vote', 'tk', 'au', 'qr', 'ex', 'fd']) delete o[k]; for (const u of o.units) for (const k of ['mn', 'xs', 'gd', 'ob', 'sy']) delete u[k]; o.fav = [7]; localStorage.setItem(KEY, JSON.stringify(o)); });
  await page.evaluate(() => { save = undefined; }).catch(() => {});
  await page.reload();
  expect(await page.evaluate(() => [S.fd.length > 0, Array.isArray(S.wt), U(1).xs.length])).toEqual([true, true, 3]);
});
