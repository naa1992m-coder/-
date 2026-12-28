/* One self-contained HTML file: opens from disk, works offline, uploads nothing. */
import { readFileSync as rd, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
const www = new URL('../www/', import.meta.url), out = new URL('../preview/', import.meta.url);
const b64 = (p, m) => `data:${m};base64,${rd(new URL(p, www)).toString('base64')}`;
const BIG = ['redsea', 'alula', 'riyadh', 'uqar', 'uqar-hi'], img = {};
for (const f of readdirSync(new URL('img/', www))) { const m = f.match(/^(.+?)(-s)?\.webp$/); if (m && (m[2] ? !BIG.includes(m[1]) || m[1] === 'uqar' : BIG.includes(m[1]))) img[m[1] === 'uqar' && m[2] ? 'uqar-s' : m[1]] = b64('img/' + f, 'image/webp'); }
const css = rd(new URL('app.css', www), 'utf8').replace(/url\((fonts\/[^)]+)\)/g, (_, p) => `url(${b64(p, 'font/woff2')})`);
let html = rd(new URL('index.html', www), 'utf8').replace('<script src="theme.js" data-head></script>', () => `<script>${rd(new URL('theme.js', www), 'utf8')}</script>`);
const js = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => rd(new URL(m[1], www), 'utf8')).join('\n')
  .replace(/src="img\/\$\{n\}-s\.webp" srcset="[^"]+"/, 'src="${IMGS[n]}"').replace(/img\/\$\{n\}\.webp/g, '${IMGS[n]}')
  .replace(/img\/(uqar(?:-s|-hi)?)\.webp/g, (_, n) => `'+IMGS['${n}']+'`)
  .replace("'img/tour.mp4'", 'VID').replace(/'snd\/hi-([gh])\.mp3'/g, (_, k) => JSON.stringify(b64(`snd/hi-${k}.mp3`, 'audio/mpeg')))
  .replace("if('serviceWorker'in navigator", "if(0&&'serviceWorker'in navigator");
/* the adviser's fixed image paths sit in template and plain strings alike, so swap them for a token at run time */
const safe = js.replace(/'\+IMGS\['(uqar(?:-s|-hi)?)'\]\+'/g, (_, n) => `@@${n}@@`);
const boot = `const VID=${JSON.stringify(b64('img/tour.mp4', 'video/mp4'))};const IMGS=${JSON.stringify(img)};const fixI=()=>document.querySelectorAll('img[src^="@@"]').forEach(i=>i.src=IMGS[i.getAttribute('src').replace(/@/g,'')]);new MutationObserver(fixI).observe(document.documentElement,{childList:true,subtree:true});\nvar uqLive=0;`;
html = html.replace(/<script src="[^"]+"><\/script>/g, '').replace(/<link rel="(manifest|apple-touch-icon|icon)"[^>]*>\n?/g, '').replace(/<meta property="og:[^>]*>/g, '')
  .replace('<link rel="stylesheet" href="app.css">', () => `<link rel="icon" href="${b64('icon.svg', 'image/svg+xml')}"><style>${css}</style>`).replace('img/uqar-s.webp', () => img['uqar-s'])
  .replace('</body>', () => `<script>${(boot + safe.replace('let uqBusy=0,uqLive;', 'let uqBusy=0;')).replace(/<\/script/gi, '<\\/script')}</script></body>`);
html = html.replaceAll('src="icon.svg"', () => `src="${b64('icon.svg', 'image/svg+xml')}"`);
const left = html.match(/(src|href)="(?!data:|#|tel:|mailto:|\$|@@|https?:)[^"]{1,80}"/g);
if (left) { console.error('External references left:', left.slice(0, 5)); process.exit(1); }
mkdirSync(out, { recursive: true });
writeFileSync(new URL('maqeel-preview.html', out), html);
console.log(`preview/maqeel-preview.html ${(html.length / 1048576).toFixed(1)} MB`);
