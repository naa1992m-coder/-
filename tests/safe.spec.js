const { test, expect } = require('./base');
const PW = 'نخلة وبحر 77';
const lockOn = async page => { await page.goto('/#security'); await page.click('[data-a=lkset]'); await page.fill('#lk-1', PW); await page.fill('#lk-2', PW); await page.click('#dlg form .b'); await expect(page.locator('#toast')).toContainText('القفل يعمل'); };

test('البيانات مشفرة على الجهاز وتعود بعد التحديث', async ({ page }) => {
  await page.goto('/#guest');
  await page.evaluate(async () => { S.user = { name: 'سارة', phone: '551234567' }; S.fav = [7]; save(); await sFlush(); });
  const raw = await page.evaluate(() => JSON.stringify(localStorage)); expect(raw).toMatch(/mq1z?\./); expect(raw).not.toMatch(/سارة|551234567|units/);
  expect(await page.evaluate(async () => { const k = await devKey(); return [k.extractable, await crypto.subtle.exportKey('raw', k).then(() => 1, () => 0)]; })).toEqual([false, 0]);
  await page.reload(); expect(await page.evaluate(() => [S.user.name, S.fav[0]])).toEqual(['سارة', 7]);
});
test('بيانات النسخة السابقة المكشوفة تُشفر وتُحذف نسختها القديمة', async ({ page }) => {
  await page.goto('/#guest');
  await page.evaluate(async () => { await sFlush(); sDead = 1; const o = JSON.stringify({ ...S, fav: [3] }); localStorage.clear(); localStorage.setItem('maqeel-proto-5', o); });
  await page.reload(); await expect.poll(() => page.evaluate(() => localStorage.getItem('maqeel-proto-5'))).toBe(null);
  expect(await page.evaluate(() => [S.fav[0], sealed(localStorage.getItem(KEY))])).toEqual([3, true]);
});
test('التلاعب بالبيانات ينكشف ولا يُمسح شيء', async ({ page }) => {
  await page.goto('/#guest');
  const t = await page.evaluate(async () => { await sFlush(); sDead = 1; const a = localStorage.getItem(KEY).split('.'), i = 50; a[2] = a[2].slice(0, i) + (a[2][i] === 'A' ? 'B' : 'A') + a[2].slice(i + 1); localStorage.setItem(KEY, a.join('.')); return a.join('.'); });
  await page.reload(); await expect(page.locator('#lock')).toContainText('تعذر فتح البيانات'); expect(await page.evaluate(() => localStorage.getItem(KEY))).toBe(t);
});
test('القفل يخفي كل شيء، ولا يفتح إلا بكلمة المرور', async ({ page }) => {
  await page.goto('/#guest'); await page.evaluate(() => { S.fav = [9]; save(); }); await lockOn(page);
  expect(await page.evaluate(() => kRun('readonly', s => s.get('d')))).toBe(undefined);
  await page.click('[data-a=lockn]'); await expect(page.locator('#lock h1')).toHaveText('انجوي مقفل');
  expect(await page.locator('#app').innerHTML()).toBe(''); expect(await page.evaluate(() => S === undefined)).toBe(true);
  await page.fill('#lk-p', 'خطأ خطأ'); await page.click('#lock form .b'); await expect(page.locator('#lk-e')).toContainText('غير صحيحة');
  await page.fill('#lk-p', PW.replace('77', '٧٧')); await page.click('#lock form .b'); await expect(page.locator('#lock')).toBeHidden();
  expect(await page.evaluate(() => [S.fav[0], S.sg[0].t.includes('محاولة خاطئة')])).toEqual([9, true]);
});
test('المحاولات المتكررة تنتظر حتى مع الكلمة الصحيحة', async ({ page }) => {
  await lockOn(page); await page.reload();
  await page.evaluate(() => { const m = sMeta(); m.bad = 4; sMetaSet(m); });
  await page.fill('#lk-p', 'خطأ خطأ'); await page.click('#lock form .b'); await expect(page.locator('#lk-e')).toContainText('انتظر');
  await page.fill('#lk-p', PW); await page.click('#lock form .b'); await expect(page.locator('#lk-e')).toContainText('انتظر'); await expect(page.locator('#lock')).toBeVisible();
});
test('الخمول يقفل، وإيقاف القفل يحتاج كلمة المرور ويبقي التشفير', async ({ page }) => {
  await lockOn(page); await page.evaluate(() => { sAct = Date.now() - 6 * 6e4; idleRun(); });
  await expect(page.locator('#lock h1')).toHaveText('انجوي مقفل'); await page.fill('#lk-p', PW); await page.click('#lock form .b'); await expect(page.locator('#lock')).toBeHidden();
  await page.click('[data-a=lkoff]'); await page.fill('#lk-o', 'خطأ خطأ'); await page.click('#dlg form .b'); await expect(page.locator('#lk-e')).toContainText('غير صحيحة');
  await page.fill('#lk-o', PW); await page.click('#dlg form .b'); await expect(page.locator('#toast')).toContainText('توقف القفل');
  await page.reload(); await expect(page.locator('#lock')).toBeHidden(); expect(await page.evaluate(() => sealed(localStorage.getItem(KEY)))).toBe(true);
});
test('كلمات المرور السهلة مرفوضة', async ({ page }) => {
  await page.goto('/#security');
  expect(await page.evaluate(() => { S.user = { name: 'س', phone: '551234567' }; return ['12345', '111111', '123456', '0551234567', 'بيت الجبل 9'].map(x => !pwBad(x)); })).toEqual([false, false, false, false, true]);
});
test('صور المضيف مشفرة وتفتح بعد تشغيل القفل', async ({ page }) => {
  await page.goto('/#host-edit-1');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  await page.setInputFiles('[data-med="1,p"]', { name: 'a.png', mimeType: 'image/png', buffer: png }); await expect(page.locator('.mdg img')).toHaveCount(1);
  expect(await page.evaluate(async () => { const m = (await mRun('readonly', s => s.getAll()))[0]; return [!!m.blob, m.ct.byteLength > 50]; })).toEqual([false, true]);
  await lockOn(page); await page.reload(); await page.fill('#lk-p', PW); await page.click('#lock form .b'); await expect(page.locator('#lock')).toBeHidden();
  await page.goto('/#host-edit-1'); await expect(page.locator('.mdg img')).toHaveCount(1); expect(await page.locator('.mdg img').evaluate(i => i.naturalWidth)).toBeGreaterThan(0);
});
test('حارس المحادثات يحجب الآيبان ويبلغ الإدارة، ويترك الكلام العادي', async ({ page }) => {
  await page.goto('/#guest');
  const id = await page.evaluate(() => { const a = add(today(), 20), k = book(U(4), a, add(a, 1)); location.hash = 'trip-' + k.id; return k.id; });
  const send = async t => { await page.fill('#msg-' + id, t); await page.click('[data-form=msg] .b'); return page.evaluate(id => S.msgs[id].filter(m => m.f === 'g').at(-1).t, id); };
  expect(await send('نوصل 5 العصر وجوالي 0551234567')).toContain('0551234567'); expect(await page.evaluate(() => S.flg.length)).toBe(0);
  expect(await send('حول لي على SA٠٣ 8000 0000 6080 1016 7519')).not.toMatch(/6080|٦٠/);
  await page.goto('/#admin-security'); await expect(page.locator('main')).toContainText('رقم آيبان'); await page.click('[data-a=flgok]'); await expect(page.locator('main')).toContainText('روجعت');
});
test('حذف بيانات الجهاز لا يبقي شيئًا', async ({ page }) => {
  await page.goto('/#security'); await page.evaluate(() => { S.user = { name: 'سارة', phone: '551234567' }; S.fav = [9]; save(); });
  await page.click('[data-a=wipe]'); await Promise.all([page.waitForEvent('load'), page.click('[data-a=wipeok]')]); await page.waitForSelector('html[data-ok]', { state: 'attached' });
  expect(await page.evaluate(() => [S.user ?? null, S.fav.includes(9)])).toEqual([null, false]);
});
test('خط آيفون هو الأول في كل التطبيق', async ({ page }) => {
  await page.goto('/#home'); expect(await page.evaluate(() => ['body', 'h1', '.num', '.b'].map(s => getComputedStyle(document.querySelector(s)).fontFamily.startsWith('-apple-system')))).toEqual([true, true, true, true]);
});
