/* Static pages for search engines, built from the same data and titles the app uses.
   npm run seo                                   noindex preview of the sample units
   SITE_URL=https://... npm run seo -- --index   at launch, with real units                */
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import vm from 'node:vm';

const www = new URL('../www/', import.meta.url), index = process.argv.includes('--index');
const site = (process.env.SITE_URL || '').replace(/\/+$/, '');
if (index && !/^https:\/\/[^/]+$/.test(site)) { console.error('--index needs SITE_URL=https://your-domain'); process.exit(1); }

const el = { addEventListener() {}, style: {} };
const ctx = vm.createContext({ console, setTimeout, setInterval() {}, clearTimeout, URL, Blob, Intl, Date, localStorage: { getItem: () => null, setItem() {} }, document: { ...el, querySelector: () => null, documentElement: el }, location: { hash: '' }, addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), navigator: {} });
ctx.window = ctx;
const files = ['brand', 'icons', 'geo', 'art', 'core', 'data', 'guest', 'host', 'biz', 'control', 'grow', 'tour', 'flash', 'svc', 'ops'];
vm.runInContext(files.map(f => readFileSync(new URL(f + '.js', www), 'utf8')).join('\n') + '\nS=seed();globalThis.X={units:live().map(u=>({...u,rv:u.rv.filter(r=>!r.x&&!r.hid),slug:slug(u),seo:seoOf(u),img:phOf(u),type:TY[u.k][0],star:stars(u),h:24-u.i+u.o,am2:u.am.map(a=>(AM[a]||[a])[0]).filter(x=>typeof x==="string")})),E,REG,brand:BRAND.logo()}', ctx);
const { units, E, REG, brand } = ctx.X;

const out = new URL('stay/', www);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const n = v => Math.round(v).toLocaleString('en-US'), abs = p => site ? site + p : p;
const rslug = r => 'region-' + (REG.indexOf(r) + 1);
const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const crumbs = l => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: l.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(p) })) });
const page = (path, title, desc, img, body, data) => {
  writeFileSync(new URL(path.replace('/stay/', '') + '.html', out), `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${E(title)}</title><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="${E(desc)}"><meta name="robots" content="${index ? 'index,follow,max-image-preview:large' : 'noindex'}">${site ? `
<link rel="canonical" href="${abs(path)}">` : ''}
<meta property="og:type" content="website"><meta property="og:locale" content="ar_SA"><meta property="og:title" content="${E(title)}"><meta property="og:description" content="${E(desc)}"><meta property="og:image" content="${abs(`/img/${img}.webp`)}">${site ? `<meta property="og:url" content="${abs(path)}">` : ''}<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.svg" type="image/svg+xml"><script src="/theme.js"></script><link rel="stylesheet" href="/app.css">${data.map(ld).join('')}</head>
<body><header><div class="w"><a class="logo" href="/" aria-label="Enjoy">${brand}</a><a class="b sm" style="margin-inline-start:auto" href="/#guest">ابحث واحجز</a></div></header><main id="app"><div class="w pad st gap">${body}</div></main><footer class="cpr"><small>© ${new Date().getFullYear()} جميع الحقوق محفوظة للانطلاقة للتجارة الإلكترونية</small></footer></body></html>
`);
  return path;
};
const card = u => `<article class="c"><a href="/stay/${u.slug}"><div class="pic"><img class="sc" src="/img/${u.img}-s.webp" width="640" height="360" loading="lazy" alt="${E(u.name)}"></div><h3 style="margin-top:7px">${E(u.name)}</h3></a><p class="mut">${u.type} في ${E(u.city)}، من ${n(u.price)} ريال لليلة</p></article>`;
const paths = [];
for (const r of REG) {
  const l = units.filter(u => u.reg === r);
  if (!l.length) continue;
  const p = '/stay/' + rslug(r), min = Math.min(...l.map(u => u.price)), t = `شاليهات وفلل وشقق وقاعات للإيجار اليومي في ${r}، من ${n(min)} ريال | انجوي`;
  const d = `أماكن للإيجار اليومي في ${r}: ${l.map(u => u.name).join('، ')}. سعر نهائي قبل الدفع، وترخيص كل وحدة ظاهر في صفحتها.`;
  paths.push(page(p, t, d, l[0].img, `<h1>شاليهات وفلل وشقق وقاعات للإيجار اليومي في ${E(r)}</h1><p class="lead">الأسعار من ${n(min)} ريال لليلة. اختر المكان ثم احجزه من التطبيق.</p><div class="cards">${l.map(card).join('')}</div>`, [crumbs([['انجوي', '/'], [r, p]]), { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: l.map((u, i) => ({ '@type': 'ListItem', position: i + 1, url: abs('/stay/' + u.slug), name: u.name })) }]));
}
for (const u of units) {
  const p = '/stay/' + u.slug, near = units.filter(x => x !== u && (x.reg === u.reg || x.k === u.k)).slice(0, 3);
  const h = t => String(t).padStart(2, '0') + ':00';
  const v = { '@context': 'https://schema.org', '@type': 'VacationRental', identifier: String(u.id), name: u.name, description: u.seo.desc, url: abs(p), image: [abs(`/img/${u.img}.webp`)], checkinTime: h(u.i), checkoutTime: h(u.o), address: { '@type': 'PostalAddress', addressLocality: u.city, addressRegion: u.reg, addressCountry: 'SA' }, containsPlace: { '@type': 'Accommodation', numberOfBedrooms: u.beds, occupancy: { '@type': 'QuantitativeValue', maxValue: u.cap }, amenityFeature: u.am2.map(a => ({ '@type': 'LocationFeatureSpecification', name: a, value: true })) }, ...(u.rv.length ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: +u.star.toFixed(1), reviewCount: u.rv.length } } : {}) };
  paths.push(page(p, u.seo.title + ' | انجوي', u.seo.desc, u.img, `<nav class="mut" aria-label="المسار"><a href="/">انجوي</a> › <a href="/stay/${rslug(u.reg)}">${E(u.reg)}</a></nav><h1>${E(u.name)}</h1><div class="pic" style="max-width:960px"><img class="sc" src="/img/${u.img}.webp" srcset="/img/${u.img}-s.webp 640w,/img/${u.img}.webp 1280w" sizes="(max-width:960px) 100vw,960px" width="1280" height="720" alt="${E(u.name)} في ${E(u.city)}"></div><p class="lead">${E(u.seo.desc)}</p><p>${u.am2.map(E).join('، ')}</p><p>ترخيص وزارة السياحة: ${E(u.lic)}</p><div class="row"><a class="b" href="/#unit-${u.id}">شاهد الأيام المتاحة واحجز</a></div>${near.length ? `<h2>أماكن قريبة أو مشابهة</h2><div class="cards">${near.map(card).join('')}</div>` : ''}`, [crumbs([['انجوي', '/'], [u.reg, '/stay/' + rslug(u.reg)], [u.name, p]]), v]));
}
writeFileSync(new URL('robots.txt', www), index ? `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${site}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n');
if (site) writeFileSync(new URL('sitemap.xml', www), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/', ...paths].map(p => `<url><loc>${site}${p}</loc></url>`).join('\n')}\n</urlset>\n`);
else rmSync(new URL('sitemap.xml', www), { force: true });
console.log(`${paths.length} pages, ${index ? 'open to search engines' : 'noindex'}`);
if (index) console.log('Also remove "noindex" from vercel.json (X-Robots-Tag) and www/index.html.');
