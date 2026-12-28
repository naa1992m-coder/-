/* نسخة النشر: ملف واحد مضغوط بأسماء مختصرة وبلا تعليقات ولا خرائط مصدر، وببصمة SRI يرفض المتصفح غيرها.
   الضغط يصعّب القراءة والنسخ ولا يخفي سرًا. لا تضع مفتاحًا أو سرًا في www أبدًا. */
import { readFileSync as rd, writeFileSync as wr, mkdirSync, rmSync, cpSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { minify } from 'terser';
const www = new URL('../www/', import.meta.url), out = new URL('../dist/', import.meta.url);
const get = f => rd(new URL(f, www), 'utf8'), sha = (s, a, e) => createHash(a).update(s).digest(e);
let html = get('index.html');
const list = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
const js = (await minify(`(()=>{${list.map(get).join('\n;')}\n})();`, { compress: { passes: 2 }, mangle: { toplevel: true }, format: { comments: false } })).code;
const css = get('app.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s*/g, '').replaceAll('url(fonts/', 'url(../fonts/');
const th = (await minify(get('theme.js'), { format: { comments: false } })).code;
const J = `a/${sha(js, 'sha256', 'hex').slice(0, 12)}.js`, C = `a/${sha(css, 'sha256', 'hex').slice(0, 12)}.css`, sri = s => 'sha384-' + sha(s, 'sha384', 'base64');
rmSync(out, { recursive: true, force: true });
cpSync(www, out, { recursive: true, filter: s => !/www\/[^/]+\.(js|css)$/.test(s) });
mkdirSync(new URL('a/', out), { recursive: true });
wr(new URL('theme.js', out), th); wr(new URL(J, out), js); wr(new URL(C, out), css);
const TH = s => `<script src="${s}" data-head integrity="${sri(th)}"></script>`;
html = html.replace('<script src="theme.js" data-head></script>', TH('theme.js')).replace(/<script src="[^"]+"><\/script>/g, '').replace('</body>', `<script src="${J}" integrity="${sri(js)}"></script>\n</body>`)
  .replace('<link rel="stylesheet" href="app.css">', `<link rel="stylesheet" href="${C}" integrity="${sri(css)}">`).replace(/<meta name="claude:search"[^>]*>\n?/, '');
wr(new URL('index.html', out), html);
for (const f of readdirSync(new URL('stay/', out))) if (f.endsWith('.html')) { const u = new URL('stay/' + f, out); wr(u, rd(u, 'utf8').replace('<script src="/theme.js"></script>', TH('/theme.js')).replaceAll('href="/app.css"', `href="/${C}" integrity="${sri(css)}"`)); }
let sw = get('sw.js');
for (const f of ['app.css', ...list]) { if (!sw.includes(`'${f}',`)) throw Error(`sw.js لا يحفظ ${f}`); sw = sw.replace(`'${f}',`, ''); }
wr(new URL('sw.js', out), (await minify(sw.replace("'index.html',", `'index.html','${J}','${C}',`), { format: { comments: false } })).code);
console.log(`dist: ${J} ${(js.length / 1024).toFixed(0)}KB، ${C} ${(css.length / 1024).toFixed(0)}KB`);
