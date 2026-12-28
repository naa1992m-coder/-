/* يفحص نسخة النشر نفسها بالترويسات نفسها: لا خرق لسياسة المحتوى، ولا بيانات مكشوفة، ولا نص مستخدم يتحول إلى كود */
import http from 'node:http';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('@playwright/test');
const dist = new URL('../dist', import.meta.url).pathname, conf = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url)));
const T = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', webp: 'image/webp', svg: 'image/svg+xml', woff2: 'font/woff2', mp3: 'audio/mpeg', mp4: 'video/mp4', webmanifest: 'application/manifest+json', png: 'image/png', xml: 'text/xml', txt: 'text/plain' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/') p = '/index.html';
  for (const h of conf.headers) if (new RegExp('^' + h.source + '$').test(p)) for (const x of h.headers) if (x.key !== 'Strict-Transport-Security') r.setHeader(x.key, x.value.replace('; upgrade-insecure-requests', ''));
  let f = dist + p; if (!existsSync(f)) f += '.html';
  if (!existsSync(f) || !statSync(f).isFile()) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', T[f.split('.').pop()] || 'application/octet-stream'); r.end(readFileSync(f));
});
await new Promise(ok => srv.listen(0, ok));
const base = `http://localhost:${srv.address().port}/`, exe = '/opt/pw-browsers/chromium';
const b = await chromium.launch(existsSync(exe) ? { executablePath: exe } : {}), bad = [];
const open = async o => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', ...o }), p = await c.newPage(); p.on('pageerror', e => bad.push('خطأ: ' + e.message)); p.on('console', m => /Content Security|integrity|Refused/i.test(m.text()) && bad.push(m.text().slice(0, 200))); return p; };
const ready = p => p.waitForSelector('html[data-ok]');
const R = 'home guest flash tonight deals smart saved trips account security support watch alerts login unit-1 unit-17 pick-1_3_7 help about how contracts payments privacy terms loyalty host host-calendar host-bookings host-units host-growth host-payouts host-boost host-money host-season host-sync host-auto host-tasks host-edit-1 host-booking-2101 admin admin-requests admin-offers admin-growth admin-units admin-app admin-security admin-support admin-log admin-disputes admin-rules admin-leads'.split(' ');

const p = await open(); await p.goto(base); await ready(p);
for (const r of R) { await p.evaluate(r => { location.hash = r; }, r); await p.waitForTimeout(25); assert.ok((await p.locator('#app').innerText()).length > 20, r); }
assert.equal(await p.evaluate(() => typeof S + typeof save + typeof A), 'undefinedundefinedundefined', 'لا يصل أحد إلى بيانات التطبيق من خارج ملفه');
await p.waitForTimeout(200);
const raw = await p.evaluate(() => JSON.stringify(localStorage));
assert.match(raw, /mq1z?\./); assert.doesNotMatch(raw, /units|wallet|شاليه/);

/* نص خبيث في كل خانة محفوظة، ثم كل الشاشات */
const x = await open({ serviceWorkers: 'block' });
const src = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8').match(/<script src="[^"]+">/g).map(s => s.slice(13, -2)).map(f => readFileSync(new URL('../www/' + f, import.meta.url), 'utf8')).join('\n;');
await x.route('**/a/*.js', r => r.fulfill({ contentType: 'text/javascript', body: src }));
await x.route(base, async r => { const q = await r.fetch(); r.fulfill({ response: q, body: (await q.text()).replace(/integrity="[^"]+"/g, '') }); });
await x.goto(base); await ready(x);
const n = await x.evaluate(async R => {
  const P = `"'><img src=x data-hack onerror="window.HACK=1"><script>window.HACK=1</script>`; let n = 0;
  const FIELDS = new Set(['name', 'city', 'about', 'rules', 'near', 'hn', 'who', 't', 'n', 'why', 'note', 'm', 'b', 'phone', 'wifi', 'pw', 'x', 'q', 'a', 'title', 'lic', 'txt', 'v', 'note2']);
  const walk = (o, k, d) => { if (d > 7 || !o || typeof o !== 'object') return; for (const i of Object.keys(o)) { const v = o[i]; if (typeof v === 'string') { if (FIELDS.has(i) && !/^\d{4}-\d\d-\d\d$/.test(v) && !/^[a-z0-9-]{0,12}$/.test(v)) { o[i] = v.slice(0, 6) + P; n++; } } else walk(v, i, d + 1); } };
  for (const k of ['units', 'books', 'msgs', 'claims', 'tix', 'notes', 'inbox', 'log', 'leads', 'reqs', 'offers', 'tk', 'ex', 'sg', 'flg', 'wl', 'qr']) walk(S[k], k, 0);
  S.user = { name: P, phone: '500000000', role: 'guest' }; const ids = [...R, ...S.books.slice(0, 6).flatMap(b => ['trip-' + b.id, 'host-booking-' + b.id, 'contract-' + b.id, 'receipt-' + b.id]), ...S.units.slice(0, 5).map(u => 'admin-review-' + u.id)], hit = [];
  for (const r of ids) { location.hash = r; await new Promise(z => setTimeout(z, 25)); if (document.querySelector('[data-hack],#app script')) hit.push(r); }
  if (window.HACK) hit.push('HACK'); return { n, hit };
}, R);
assert.ok(n.n > 60, 'حُقنت خانات قليلة: ' + n.n); assert.deepEqual(n.hit, []);
/* لا كود مصدر ولا ملفات داخلية في المنشور */
const files = readdirSync(dist, { recursive: true }).map(String);
assert.ok(!files.some(f => /\.(map|sql|md|mjs)$/.test(f) || /^(core|safe|data|main)\.js$/.test(f)));
const js = readFileSync(`${dist}/${files.find(f => /^a\/.*\.js$/.test(f))}`, 'utf8'); assert.ok(!js.includes('/*') || !/\/\* [\p{L}]/u.test(js));
await b.close(); srv.close();
if (bad.length) { console.error([...new Set(bad)].join('\n')); process.exit(1); }
console.log(`نسخة النشر سليمة: ${R.length} شاشة بترويسات الحماية، و${n.n} خانة حُقنت بنص خبيث دون أثر`);
