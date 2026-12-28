/* هندسة شعار مقيل: أشكال مملوءة على شبكة واحدة. ارتفاع الحرف 100، والسماكة 22 */
const S = 22, X = 100, f = n => +n.toFixed(2);
const rect = (x, y, w, h) => `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}z`;
const ring = (cx, cy, R, r) => `M${f(cx - R)} ${cy}A${R} ${R} 0 1 1 ${f(cx + R)} ${cy}A${R} ${R} 0 1 1 ${f(cx - R)} ${cy}zM${f(cx - r)} ${cy}A${r} ${r} 0 1 0 ${f(cx + r)} ${cy}A${r} ${r} 0 1 0 ${f(cx - r)} ${cy}z`;
const arch = (x, R) => { const r = R - S; return `M${f(x)} ${X}V${R}A${R} ${R} 0 0 1 ${f(x + 2 * R)} ${R}V${X}h${-S}V${R}A${r} ${r} 0 0 0 ${f(x + S)} ${R}V${X}z`; };
const M_R = 45; // نصف قطر القوس الخارجي
const mW = 4 * M_R - S;
const m = x => ({ d: arch(x, M_R) + arch(x + 2 * M_R - S, M_R), w: mW, door: x + 3 * M_R - S });
const bowl = x => ring(x + 50, 50, 50, 50 - S);
const a = x => ({ d: bowl(x) + rect(x + 100 - S, 0, S, X), w: 100 });
const q = x => ({ d: bowl(x) + rect(x + 100 - S, 0, S, X + 38), w: 100 });
const l = x => ({ d: rect(x, -36, S, X + 36), w: S });
const e = x => {
  const R = 50, r = R - S, b = 9, cx = x + 50, t = 40 * Math.PI / 180, yo = Math.sqrt(R * R - b * b), c = Math.cos(t), s = Math.sin(t);
  return { w: 100, d: `M${f(cx + yo)} ${50 + b}A${R} ${R} 0 1 0 ${f(cx + R * c)} ${f(50 + R * s)}L${f(cx + r * c)} ${f(50 + r * s)}A${r} ${r} 0 0 1 ${f(cx - Math.sqrt(r * r - b * b))} ${50 + b}zM${f(cx - Math.sqrt(r * r - b * b))} ${50 - b}A${r} ${r} 0 0 1 ${f(cx + Math.sqrt(r * r - b * b))} ${50 - b}z` };
};
// الباب المضاء: يمتد تحت الحرف نصف وحدة حتى لا يظهر خط فاصل
const door = cx => { const r = M_R - S + .5; return `M${f(cx - r)} ${X}V${M_R}A${r} ${r} 0 0 1 ${f(cx + r)} ${M_R}V${X}z`; };
function word() {
  let x = 0, d = '', dr = '';
  const gap = { ma: 17, aq: 17, qe: 17, ee: 11, el: 18 }, s = 'maqeel', g = { m, a, q, e, l };
  [...s].forEach((c, i) => { const o = g[c](x); d += o.d; if (o.door) dr = door(o.door); x += o.w + (gap[s.slice(i, i + 2)] || 0); });
  return { d, door: dr, w: f(x), top: -36, h: 174 };
}
const mark = () => { const o = m(0); return { d: o.d, door: door(o.door), w: mW, h: X }; };
/* العمق: ضوء واحد من أعلى اليمين، وسماكة 9 وحدات، وظل ناعم. id يميز التدرجات داخل الصفحة */
const deep = (o, tone, id, spill = false) => {
  const T = tone === 'light' ? ['#ffffff', '#e9e3df', '#8da1b5', '#111c27'] : ['#365e87', '#294159', '#1a2c3e', '#21303f'], n = 9, layers = [];
  for (let i = n; i > 0; i--) layers.push(`<path transform="translate(${-i} ${f(i * .8)})" d="${o.d}"/>`);
  const c = 3 * M_R - S;
  return `<defs><linearGradient id="${id}f" x2="0" y2="1"><stop stop-color="${T[0]}"/><stop offset="1" stop-color="${T[1]}"/></linearGradient><linearGradient id="${id}d" x2="0" y2="1"><stop stop-color="#dd9560"/><stop offset=".45" stop-color="#f2b88c"/><stop offset="1" stop-color="#ffe3cd"/></linearGradient><linearGradient id="${id}s" x2="0" y2="1"><stop stop-color="#ffd9bb" stop-opacity=".6"/><stop offset="1" stop-color="#ffd9bb" stop-opacity="0"/></linearGradient><filter id="${id}b" x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur stdDeviation="7"/></filter></defs>`
    + `<path transform="translate(-12 17)" fill="${T[3]}" opacity="${tone === 'light' ? .42 : .26}" filter="url(#${id}b)" d="${o.d}"/>`
    + (spill ? `<path fill="url(#${id}s)" d="M${c - 23} 100H${c + 23}L${c + 14} 150H${c - 66}z"/>` : '')
    + `<path fill="url(#${id}d)" d="${o.door}"/><g fill="${T[2]}">${layers.join('')}</g><path fill="url(#${id}f)" d="${o.d}"/>`;
};
module.exports = { word, mark, deep };
