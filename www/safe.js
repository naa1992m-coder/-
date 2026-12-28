/* حماية الجهاز: تشفير البيانات المحفوظة، وقفل التطبيق، والسجل الأمني، وحارس المحادثات.
   AES-256-GCM من المتصفح نفسه. بلا قفل يبقى المفتاح في مخزن المتصفح غير قابل للنسخ.
   ومع القفل لا يُحفظ المفتاح أصلًا، بل يُفتح بكلمة المرور عبر PBKDF2. */
const FF="-apple-system,BlinkMacSystemFont,'SF Arabic','SF Pro Text','IBM Plex Sans Arabic',Tahoma,sans-serif";
const SMK='maqeel-safe',MKK='maqeel-safe-m',SITER=6e5;
let sk=null,mk=null,sNext=null,sRun=null,sRot=0,sDead=0,sAct=Date.now();
const canEnc=()=>!!(globalThis.isSecureContext&&globalThis.crypto?.subtle&&globalThis.indexedDB);
const lsG=k=>{try{return localStorage.getItem(k)}catch{return null}},lsS=(k,v)=>localStorage.setItem(k,v),lsD=k=>{try{localStorage.removeItem(k)}catch{}};
const sMeta=()=>{try{return JSON.parse(lsG(SMK))||{}}catch{return{}}},sMetaSet=o=>{try{lsS(SMK,JSON.stringify(o))}catch{}};
const locked=()=>!!sMeta().wrap,rnd=n=>crypto.getRandomValues(new Uint8Array(n));
const b64e=u=>{let s='';u=new Uint8Array(u);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)},b64d=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
/* the key store */
const kRun=(mode,f)=>new Promise((ok,no)=>{const r=indexedDB.open('maqeel-key',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onerror=()=>no(r.error);r.onsuccess=()=>{const d=r.result,t=d.transaction('k',mode),q=f(t.objectStore('k'));t.oncomplete=()=>{d.close();ok(q.result)};t.onabort=t.onerror=()=>{d.close();no(t.error)}}});
const newKey=x=>crypto.subtle.generateKey({name:'AES-GCM',length:256},x,['encrypt','decrypt']);
/* two tabs opening together must agree on one key: the first stored key wins */
async function devKey(){const k=await kRun('readonly',s=>s.get('d'));if(k)return k;const n=await newKey(false);try{await kRun('readwrite',s=>s.add(n,'d'));return n}catch{return kRun('readonly',s=>s.get('d'))}}
const zip=async(u,C)=>new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new C('gzip'))).arrayBuffer());
/* sealed text: version . iv . data. The storage name is authenticated too, so records cannot be swapped */
async function seal(key,name,text){let u=new TextEncoder().encode(text),v='mq1';if(globalThis.CompressionStream){u=await zip(u,CompressionStream);v='mq1z'}const iv=rnd(12);return[v,b64e(iv),b64e(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(v+name)},key,u))].join('.')}
async function unseal(key,name,str){const[v,i,c]=str.split('.');if(!/^mq1z?$/.test(v))throw Error('bad');let u=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64d(i),additionalData:new TextEncoder().encode(v+name)},key,b64d(c)));if(v==='mq1z')u=await zip(u,DecompressionStream);return new TextDecoder().decode(u)}
const sealed=s=>/^mq1z?\./.test(s||'');
/* writes: only the latest state matters, and they never overlap */
function sPut(json){if(sDead)return;if(!sk){try{lsS(KEY,json);full=0}catch{sFull()}return}sNext=json;if(!sRot)sRun??=sLoop()}
const sFull=()=>{if(!full){full=1;toast('امتلأت ذاكرة المتصفح، ولن تُحفظ التغييرات الجديدة')}};
async function sLoop(){while(sNext!==null&&!sRot&&!sDead){const j=sNext;sNext=null;try{const x=await seal(sk,KEY,j);if(sDead||sRot){sNext??=j;break}lsS(KEY,x);full=0}catch{sFull()}}sRun=null}
const sFlush=async()=>{while(sRun)await sRun};
/* media: its own key, sealed with the main one, so changing the password does not rewrite the videos */
async function mkOpen(){const x=lsG(MKK);if(x)mk=await crypto.subtle.importKey('raw',b64d(await unseal(sk,MKK,x)),'AES-GCM',true,['encrypt','decrypt']);else{mk=await newKey(true);lsS(MKK,await mkSeal(sk))}}
const mkSeal=async k=>seal(k,MKK,b64e(await crypto.subtle.exportKey('raw',mk)));
async function medSeal(m){if(!mk)return m;const{blob,...r}=m,iv=rnd(12);return{...r,iv,type:blob.type,ct:await crypto.subtle.encrypt({name:'AES-GCM',iv},mk,await blob.arrayBuffer())}}
async function medOpen(m){if(!m.ct)return m;if(!mk)throw Error('key');return{...m,blob:new Blob([await crypto.subtle.decrypt({name:'AES-GCM',iv:m.iv},mk,m.ct)],{type:m.type})}}
/* password */
const pwNorm=v=>v.trim().replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).normalize('NFKC');
const pwBad=v=>v.length<6?'اكتب 6 أحرف أو أرقام على الأقل':/^(.)\1+$/.test(v)||'01234567890'.includes(v)||'09876543210'.includes(v)||S?.user?.phone&&v.length>5&&('0'+S.user.phone).includes(v)?'هذه الكلمة سهلة التخمين، اختر غيرها':'';
const kek=async(p,salt)=>crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:SITER},await crypto.subtle.importKey('raw',new TextEncoder().encode(p),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['wrapKey','unwrapKey']);
const unwrap=async(p,m)=>crypto.subtle.unwrapKey('raw',b64d(m.wrap),await kek(p,b64d(m.salt)),{name:'AES-GCM',iv:b64d(m.iv)},'AES-GCM',false,['encrypt','decrypt']);
/* a new key every time the lock changes: old copies of the data stay closed to the new password and the reverse */
async function rotate(p){sRot=1;try{await sFlush();const m=sMeta(),n=await newKey(!!p);let o={idle:m.idle||5};
if(p){const salt=rnd(16),iv=rnd(12);o={...o,salt:b64e(salt),iv:b64e(iv),wrap:b64e(await crypto.subtle.wrapKey('raw',n,await kek(p,salt),{name:'AES-GCM',iv}))}}else await kRun('readwrite',s=>s.put(n,'d'));
const a=await seal(n,KEY,JSON.stringify(S)),b=await mkSeal(n),old=[KEY,MKK,SMK].map(k=>[k,lsG(k)]);lsD(KEY);try{lsS(KEY,a);lsS(MKK,b);lsS(SMK,JSON.stringify(o))}catch(e){for(const[k,v]of old)v===null?lsD(k):lsS(k,v);throw e}
sk=n;if(p)await kRun('readwrite',s=>s.delete('d'))}finally{sRot=0;if(sNext!==null)sRun??=sLoop()}}
/* wrong tries wait longer each time: 30 seconds after the fifth, up to an hour */
const sWait=m=>Math.max(0,Math.ceil(((m.till||0)-Date.now())/1e3));
async function tryPw(p){const m=sMeta();if(sWait(m))return'wait';try{const k=await unwrap(p,m);const n=m.bad||0;delete m.bad;delete m.till;sMetaSet(m);return{k,n}}catch{m.bad=(m.bad||0)+1;if(m.bad>=5)m.till=Date.now()+Math.min(36e5,3e4*2**(m.bad-5));sMetaSet(m);return'no'}}
const lkMsg=()=>{const w=sWait(sMeta());return w?`محاولات كثيرة. انتظر ${w>90?pl(Math.ceil(w/60),'دقيقة','دقيقتين','دقائق','دقيقة'):pl(w,'ثانية','ثانيتين','ثوانٍ','ثانية')} ثم حاول.`:'كلمة المرور غير صحيحة.'};
let lkOk=null;
const lkUI=h=>{const l=$('#lock');l.hidden=!h;l.innerHTML=h||'';for(const x of['header','#app','#ft','.bot','#uqfab','#fbar','#hi'])$(x).inert=!!h;l.querySelector('input,button')?.focus()};
const lkForm=()=>`<form class="lkb" data-form="unlock"><span class="lki">${I('lock',34)}</span><h1>انجوي مقفل</h1><p>بياناتك مشفرة على هذا الجهاز. اكتب كلمة المرور لفتحها.</p><label class="f">كلمة المرور<input id="lk-p" type="password" autocomplete="current-password" maxlength="64" required></label><p id="lk-e" role="alert" class="mut"></p><button class="b">فتح</button><button type="button" class="b o" data-a="lkf">نسيت كلمة المرور</button></form>`;
const lkFail=()=>`<div class="lkb"><span class="lki">${I('shield-check',34)}</span><h1>تعذر فتح البيانات</h1><p>البيانات المحفوظة تغيرت من خارج التطبيق، أو مُسح مفتاحها من المتصفح. لم نحذف شيئًا.</p><button class="b" data-a="lkr">إعادة المحاولة</button><button class="b o" data-a="wipe">حذف بيانات هذا الجهاز والبدء من جديد</button></div>`;
FM.unlock=async()=>{const i=$('#lk-p'),b=i.form.querySelector('.b');if(b.disabled)return;b.disabled=true;$('#lk-e').textContent='جاري الفتح';const r=await tryPw(pwNorm(i.value));b.disabled=false;if(typeof r==='string'){$('#lk-e').textContent=lkMsg();i.value='';return i.focus()}lkOk(r)};
A.lkr=()=>location.reload();
A.lkf=()=>{$('#lock').innerHTML=`<div class="lkb"><h1>لا يمكن استعادة كلمة المرور</h1><p>لا يحتفظ انجوي بنسخة منها. المتاح هو حذف بيانات هذا الجهاز والبدء من جديد.</p><button class="b" data-a="lkr">رجوع</button><button class="b r" data-a="wipe">حذف البيانات والبدء من جديد</button></div>`};
/* opening: returns the saved state, or null for a first visit */
async function sOpen(){const raw=lsG(KEY)??OLDKEYS.map(lsG).find(Boolean);
if(!canEnc()){if(sealed(raw)){lkUI(lkFail());return new Promise(()=>{})}return raw?JSON.parse(raw):null}
let tries=0;
if(locked()){lkUI(lkForm());const r=await new Promise(ok=>lkOk=ok);sk=r.k;tries=r.n}
else try{sk=await devKey()}catch{sk=null}
try{if(sealed(raw)&&!sk)throw Error('key');let o=raw?JSON.parse(sealed(raw)?await unseal(sk,KEY,raw):raw):null;if(sk)await mkOpen();lkUI('');if(o&&tries)(o.sg??=[]).unshift({d:today(),at:now(),t:`فُتح التطبيق بعد ${pl(tries,'محاولة خاطئة','محاولتين خاطئتين','محاولات خاطئة','محاولة خاطئة')}`,w:tries>=3?1:0});return o}
catch(e){if(raw&&!sealed(raw)&&e instanceof SyntaxError){lkUI('');return null}lkUI(lkFail());return new Promise(()=>{})}}
/* lock again when nobody is using it */
const lockNow=async()=>{if(!locked()||sDead)return;if(!sNext&&!sRun)save();await sFlush();sDead=1;$('#app').innerHTML='';location.reload()};
for(const x of['pointerdown','keydown','input','scroll'])addEventListener(x,()=>sAct=Date.now(),{passive:true,capture:true});
const idleRun=()=>{if(S&&locked()&&Date.now()-sAct>(sMeta().idle||5)*6e4)lockNow()};
setInterval(idleRun,1e4);document.addEventListener('visibilitychange',()=>{if(!document.hidden)idleRun()});
/* another tab changed the lock: this one must reopen with the new key */
addEventListener('storage',e=>{if(e.key===SMK&&S){try{if(JSON.parse(e.oldValue)?.wrap===JSON.parse(e.newValue)?.wrap)return}catch{}sDead=1;location.reload()}});
A.lockn=lockNow;
/* the security log */
const sl=(t,w=0)=>{(S.sg??=[]).unshift({d:today(),at:now(),t,w});S.sg.length=Math.min(S.sg.length,60)};
/* everything this app keeps on the device */
A.wipe=()=>{const h=`<p>تُحذف الحجوزات والرسائل والصور والإعدادات من هذا الجهاز، ولا يمكن التراجع.</p><div class="row"><button class="b r" data-a="wipeok">حذف نهائي</button><button class="b o" data-a="${S?'close':'lkr'}">رجوع</button></div>`;S?dlg('حذف بيانات هذا الجهاز؟',h):$('#lock').innerHTML=`<div class="lkb"><h1>حذف بيانات هذا الجهاز؟</h1>${h}</div>`};
A.wipeok=async()=>{sDead=1;await sFlush();for(const k of[...OLDKEYS,KEY,SMK,MKK,HIK,MQT.K])lsD(k);try{(await mdb)?.close()}catch{}await Promise.all(['maqeel-media','maqeel-key'].map(n=>new Promise(ok=>{try{const r=indexedDB.deleteDatabase(n);r.onsuccess=r.onerror=r.onblocked=ok}catch{ok()}})));try{for(const k of await caches.keys())if(k.startsWith('maqeel-'))await caches.delete(k)}catch{}location.hash='home';location.reload()};
/* a copy of the guest's own data, readable by them */
const myData=()=>({'الحساب':S.user,'المحفظة':{'الرصيد':S.wallet,'الحركات':S.wl},'الحجوزات':S.books.filter(b=>b.me).map(b=>({...b,'المكان':U(b.u)?.name,'الرسائل':S.msgs[b.id]||[]})),'المفضلة':S.fav.map(i=>U(i)?.name),'التنبيهات':S.wt,'طلبات الدعم':S.tix.filter(x=>x.r==='g'),'السجل الأمني':S.sg});
A.mydata=()=>{const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(myData(),null,2)],{type:'application/json'}));a.href=u;a.download=`enjoy-data-${today()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(u),4e3);sl('تنزيل نسخة من البيانات');draw();toast('نُزلت نسخة من بياناتك، وهي غير مشفرة فاحفظها في مكان آمن')};
/* lock settings */
const pwF=(i,t,a)=>`<label class="f">${t}<input id="${i}" type="password" autocomplete="${a}" maxlength="64" required></label>`;
A.lkset=()=>dlg(locked()?'تغيير كلمة المرور':'قفل التطبيق',`<form class="st" data-form="lkset">${locked()?pwF('lk-o','كلمة المرور الحالية','current-password'):''}${pwF('lk-1','كلمة المرور الجديدة','new-password')}${pwF('lk-2','أعد كتابتها','new-password')}<p class="mut">جملة من عدة كلمات أقوى من الأرقام. إذا نسيتها فلا يمكن استعادتها، ولا يبقى إلا حذف بيانات الجهاز.</p><p id="lk-e" role="alert"></p><button class="b">${locked()?'تغيير':'تشغيل القفل'}</button></form>`);
A.lkoff=()=>dlg('إيقاف القفل',`<form class="st" data-form="lkoff">${pwF('lk-o','كلمة المرور الحالية','current-password')}<p class="mut">تبقى البيانات مشفرة، لكن من يفتح هذا المتصفح يستطيع فتح التطبيق.</p><p id="lk-e" role="alert"></p><button class="b r">إيقاف القفل</button></form>`);
const lkBusy=async(f,go)=>{const b=$('#dlg form .b');if(b.disabled)return;b.disabled=true;try{const o=$('#lk-o');if(o&&typeof await tryPw(pwNorm(o.value))==='string'){$('#lk-e').textContent=lkMsg();return}await go()}catch{$('#lk-e')&&($('#lk-e').textContent='تعذر الحفظ. لم يتغير شيء، حاول مرة أخرى')}finally{b.disabled=false}};
FM.lkset=()=>{const a=pwNorm(val('lk-1')),e=pwBad(a)||(a!==pwNorm(val('lk-2'))?'الكلمتان غير متطابقتين':'');if(e)return $('#lk-e').textContent=e;lkBusy(0,async()=>{const was=locked();await rotate(a);sl(was?'تغيير كلمة مرور القفل':'تشغيل قفل التطبيق');A.close();draw();toast(was?'تغيرت كلمة المرور':'القفل يعمل الآن')})};
FM.lkoff=()=>lkBusy(0,async()=>{await rotate('');sl('إيقاف قفل التطبيق',1);A.close();draw();toast('توقف القفل')});
document.addEventListener('change',e=>{if(e.target.id==='lk-i'){sMetaSet({...sMeta(),idle:+e.target.value});toast('حُفظت المدة')}});
const sgRows=l=>l.map(x=>`<div class="li row sp"><span>${x.w?`<b>${E(x.t)}</b>`:E(x.t)}</span><span class="mut">${F(x.d)}، ${E(x.at)}</span></div>`).join('')||'<p class="mut">لا توجد أحداث بعد.</p>';
V.security=()=>{const k=!!sk,l=locked(),row=(y,t,p,b='')=>`<div><span class="${y?'yes':'no'}">${I(y?'check':'circle-alert',22)}</span><div style="flex:1"><b>${t}</b><p class="mut">${p}</p></div>${b}</div>`;return`<div class="w pad st gap"><h1>الأمان والخصوصية</h1><section class="box st"><h2>حماية هذا الجهاز</h2><div class="ckl">${row(k,k?'بياناتك مشفرة':'البيانات غير مشفرة',k?'الحجوزات والرسائل والصور محفوظة بتشفير AES-256.':'هذا المتصفح لا يدعم التشفير هنا. افتح التطبيق من رابط https.')}${row(l,l?'القفل يعمل':'القفل متوقف',l?'لا يفتح التطبيق إلا بكلمة المرور.':'شغّله إذا كان غيرك يستخدم هذا الجهاز.',k?`<button class="b sm ${l?'o':''}" data-a="lkset">${l?'تغيير':'تشغيل'}</button>`:'')}</div>${l?`<div class="row"><label class="f" style="min-width:210px">يقفل بعد الخمول<select id="lk-i">${[[1,'دقيقة'],[5,'5 دقائق'],[15,'15 دقيقة'],[30,'30 دقيقة']].map(x=>`<option value="${x[0]}" ${x[0]===(sMeta().idle||5)?'selected':''}>${x[1]}</option>`).join('')}</select></label><button class="b" data-a="lockn">${I('lock',18)}اقفل الآن</button><button class="b o" data-a="lkoff">إيقاف القفل</button></div>`:''}</section><section class="box st"><h2>بياناتك</h2><p>خذ نسخة من بياناتك، أو احذف كل ما حفظه انجوي على هذا الجهاز.</p>${S.user?.ok?`<p class="mut" id="cons">وافقت على <a href="#privacy">سياسة الخصوصية</a> وحفظ البيانات في ${F(S.user.ok.at)}، النسخة ${E(S.user.ok.v)}.</p>`:''}<div class="row"><button class="b o" data-a="mydata">تنزيل نسخة</button><button class="b r" data-a="wipe">حذف بيانات الجهاز</button></div></section><section class="box st"><h2>احمِ نفسك من الاحتيال</h2><ul><li>ادفع داخل التطبيق فقط. التحويل الخارجي لا يغطيه الاسترداد ولا التأمين.</li><li>لا تعطِ رمز الدخول لأحد، حتى لو قال إنه من انجوي.</li><li>إذا طلب منك أحد تحويلًا أو آيبان في المحادثة، <a href="#support">أبلغ الدعم</a>.</li></ul></section><section class="st"><h2>السجل الأمني</h2>${sgRows(S.sg.slice(0,15))}</section></div>`};
/* chat guard: money moved outside the app is the most common rental fraud */
const MGD=/(?:\+|00)?9665[\d\s-]{8,}|05[\d\s-]{8,}/g,MGI=/\bSA[\s-]?(?:\d[\s-]?){22}(?!\d)/gi,MGW=/(خارج التطبيق|حو+ل(?:ها|ه|ي)? لي|حوال[ةه] (?:بنكي[ةه]|مباشر[ةه])|تحويل مباشر|stc ?pay|ادفع(?:ها|ه)? (?:كاش|نقد)|بدون عمول[ةه])/i;
function guard(t,b){const r=[];let x=t.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));if(MGI.test(x)){r.push('رقم آيبان');MGI.lastIndex=0;x=x.replace(MGI,'(رقم حساب محجوب)');t=x}if(b.st==='x'||b.paid<b.n){if(x.search(MGD)>=0){r.push('رقم جوال قبل تأكيد الحجز');t=x.replace(MGD,'(رقم محجوب)')}}if(MGW.test(x))r.push('دفع خارج التطبيق');return{t,r}}
/* listings that deserve a second look before a guest pays */
const mdn=l=>{l=[...l].sort((a,b)=>a-b);return l.length?l[l.length>>1]:0};
function rskU(){const o=[];for(const u of S.units.filter(u=>u.st==='live'||u.st==='wait')){const w=[],m=mdn(S.units.filter(x=>x.k===u.k&&x.id!==u.id&&x.st==='live').map(x=>x.price));if(S.units.some(x=>x.id!==u.id&&x.lic&&x.lic===u.lic))w.push('رقم الترخيص مستخدم في وحدة أخرى');if(m&&u.price<m*.4)w.push(`السعر أقل من وسيط النوع بكثير (${R(m)})`);if(u.exp<=today())w.push('الترخيص منتهٍ');if(w.length)o.push([u,w])}return o}
V['admin-security']=()=>{const f=S.flg,n=f.filter(x=>!x.ok).length,k=rskU();return`<div class="w pad st gap">${head('الأمان ومكافحة الاحتيال')}<div class="kp"><div><span class="mut">رسائل مشبوهة</span><div class="num">${n}</div>بانتظار المراجعة</div><div><span class="mut">وحدات للمراجعة</span><div class="num">${k.length}</div>وحدة</div></div><section class="st"><h2>حارس المحادثات</h2><p class="mut">يحجب أرقام الحسابات دائمًا، وأرقام الجوال قبل تأكيد الحجز، وينبه إلى طلب الدفع خارج التطبيق.</p>${f.map(x=>`<article class="box st s"><div class="row sp"><b>${E(x.r.join('، '))}</b><span class="tag ${x.ok?'dn':'w'}">${x.ok?'روجعت':'جديدة'}</span></div><p>${E(x.t)}</p><div class="row sp"><span class="mut">${x.f==='g'?'من الضيف':'من المضيف'}، حجز ${x.b}، ${F(x.d)}</span>${x.ok?'':`<button class="b sm o" data-a="flgok" data-id="${x.id}">تمت المراجعة</button>`}</div></article>`).join('')||'<p class="mut">لا توجد رسائل مشبوهة.</p>'}</section><section class="st"><h2>وحدات تحتاج مراجعة</h2>${k.map(([u,w])=>`<a class="li row sp" href="#admin-review-${u.id}"><span><b>${E(u.name)}</b><br><span class="mut">${w.join('، ')}</span></span>${I('chevron-left')}</a>`).join('')||'<p class="mut">لا توجد ملاحظات.</p>'}</section><section class="st"><h2>السجل الأمني لهذا الجهاز</h2>${sgRows(S.sg)}</section></div>`};
A.flgok=e=>{const x=S.flg.find(x=>x.id===+e.id);x.ok=1;log('الإدارة',`مراجعة رسالة مشبوهة في الحجز ${x.b}`);draw()};
