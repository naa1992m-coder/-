/* البيانات تُفك قبل أول رسم، فينتظر كل اختبار حتى يجهز التطبيق */
const base = require('@playwright/test');
exports.expect = base.expect;
exports.test = base.test.extend({
  page: async ({ page }, use) => {
    const ready = () => page.waitForSelector('html[data-ok], #lock:not([hidden])', { state: 'attached' });
    for (const k of ['goto', 'reload']) { const f = page[k].bind(page); page[k] = async (...a) => { const r = await f(...a); await ready(); return r; }; }
    await use(page);
  },
});
