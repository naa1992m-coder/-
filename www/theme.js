/* المظهر: تلقائي أو نهاري أو ليلي. يعمل في رأس الصفحة قبل أول رسم حتى لا تومض الشاشة، وقبل فك التشفير حتى تتبعه شاشة القفل.
   الاختيار ليس بيانات شخصية، فيُحفظ وحده خارج الحالة المشفرة. */
window.MQT = (() => {
  const K = 'maqeel-theme', r = document.documentElement, q = matchMedia('(prefers-color-scheme:dark)');
  let m = null;
  try { m = localStorage.getItem(K); } catch { /* التخزين مغلق: يعمل لهذه الزيارة فقط */ }
  const ok = v => v === 'light' || v === 'dark', dark = () => ok(m) ? m === 'dark' : q.matches;
  const paint = () => {
    r.dataset.theme = ok(m) ? m : 'auto';
    const c = document.querySelector('meta[name=theme-color]'); if (c) c.content = dark() ? '#233f5a' : '#2f5f8a';
    dispatchEvent(new Event('mq-theme'));
  };
  q.addEventListener('change', paint);
  addEventListener('storage', e => { if (e.key === K) { m = e.newValue; paint(); } });
  paint();
  return { K, dark, get: () => ok(m) ? m : 'auto', set(v) { m = ok(v) ? v : 'auto'; try { localStorage.setItem(K, m); } catch { /* كما سبق */ } paint(); } };
})();
