/* يفشل إذا وُجد مفتاح أو سر داخل الملفات التي تدخل المستودع */
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const RULES = { 'مفتاح خاص': /-----BEGIN [A-Z ]*PRIVATE KEY-----/, Anthropic: /sk-ant-[\w-]{10,}/, 'مفتاح دفع': /\b[sr]k_(?:live|test)_\w{10,}/, GitHub: /\b(?:gh[pousr]_\w{20,}|github_pat_\w{20,})/, AWS: /\bAKIA[0-9A-Z]{16}\b/, Google: /\bAIza[\w-]{35}\b/, Supabase: /\bsb_secret_\w{10,}|\bsbp_[0-9a-f]{30,}/, JWT: /\beyJ[\w-]{15,}\.eyJ[\w-]{15,}\./, 'آيبان حقيقي': /\bSA(?!00|03 ?8000)\d{22}\b/ };
const files = execSync('git ls-files -co --exclude-standard -z', { maxBuffer: 1e8 }).toString().split('\0').filter(f => f && !/\.(webp|png|jpe?g|mp[34]|woff2|pdf|zip|ico)$/.test(f));
let bad = 0;
for (const f of files) {
  if (/(^|\/)\.env(\.|$)/.test(f)) { console.error(`${f}: ملف بيئة لا يدخل المستودع`); bad++; continue; }
  let t; try { t = readFileSync(f, 'utf8'); } catch { continue; }
  t.split('\n').forEach((l, i) => { for (const [n, r] of Object.entries(RULES)) if (r.test(l)) { console.error(`${f}:${i + 1}: ${n}`); bad++; } });
}
if (bad) process.exit(1);
console.log(`لا أسرار في ${files.length} ملف`);
