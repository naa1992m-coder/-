/* Mister Uqar jumps in and greets each guest and each owner once a day. The night he offers is a real free one
   at its live price, never a paid placement. Remembered in its own key, so resetting the demo data does not touch it. */
const HIK='maqeel-hi',HIS={g:'snd/hi-g.mp3',h:'snd/hi-h.mp3'};
const hiMem=()=>{try{return JSON.parse(localStorage.getItem(HIK))||{}}catch{return{}}},hiSave=o=>{try{localStorage.setItem(HIK,JSON.stringify(o))}catch{}};
let hiT=0,hiAt='',hiA=null,hiR='g';
const HIT={g:'<b>ارررررحب! حياك الله</b><span>تبي شقة أو شاليه ذي المرة؟ تعال أزبطك بعرض تشكرني عليه، لأن بيني وبينك في شي طيب الليلة وسعره ممتاز.</span>',
h:'<b>ارررررحب! حياك الله يا راعي العقار</b><span>عندك شقة أو شاليه ذي المرة؟ تعال أزبطك بعرض تشكرني عليه، لأن بيني وبينك الليلة الفاضية تروح وما ترجع.</span>'};
const hiBest=k=>{const v=u=>(1-dp(u)/np(u,today()))*100+score(u)/2;return(on('tonight')?tonightUnits():[]).filter(u=>!k||u.k===k).sort((a,b)=>v(b)-v(a))[0]};
const hiAsk=()=>hiR==='g'?'<button class="b" data-a="hik" data-k="city">شقة</button><button class="b" data-a="hik" data-k="sea">شاليه</button><button class="b y" data-a="hik" data-k="">وش عندك الليلة؟</button>'
:(()=>{const e=mineU().filter(u=>u.st==='live'&&free(u,today()));return`${e.length?`<p class="mut">فاضي عندك الليلة: ${e.slice(0,3).map(u=>E(u.name)).join('، ')}</p>`:''}<a class="b y" href="#${e.length?'host-boost':'host-new'}">${e.length?'زبّط لي عرض':'أضف عقاري مجانًا'}</a><button class="b o" data-a="uqo">اسأل مستر عقار</button>`})();
const hiEnd=()=>{clearTimeout(hiT);hiT=0;hiA?.pause();hiA=null;const h=$('#hi');if(h&&!h.hidden){h.hidden=true;h.innerHTML=''}};
const hiSnd=()=>{const b=$('#hi [data-a=hiv]');if(b){const p=hiA&&!hiA.paused;b.innerHTML=I(p?'pause':'play',18)+(p?'إيقاف':'اسمعه')}};
const hiSay=()=>{if(!hiA){hiA=new Audio(HIS[hiR]);hiA.onplay=hiA.onpause=hiA.onended=hiSnd}return hiA.play().catch(hiSnd)};
function hiShow(){hiT=0;if($('dialog[open]')||!on('uqar')||!on('hello'))return;const o=hiMem(),first=!o['s'+hiR];o[hiR]=today();o['s'+hiR]=1;hiSave(o);
const h=$('#hi');h.innerHTML=`<img class="hip" src="img/uqar-hi.webp" width="220" height="220" alt="مستر عقار"><div class="hib"><button class="ib hix" data-a="hix" aria-label="إغلاق">${I('x')}</button><div class="hit" role="status">${HIT[hiR]}</div><div class="hio">${hiAsk()}</div><div class="row sp hif"><button class="mut lk" data-a="hiv">${I('play',18)}اسمعه</button><button class="mut lk" data-a="hin">لا تظهر مرة أخرى</button></div></div>`;h.hidden=false;
/* browsers allow sound only after a tap; when they refuse, the listen button stays */
if(first&&navigator.userActivation?.hasBeenActive!==false)hiSay()}
/* called on every draw */
function hiRun(n,r){if(hiAt&&hiAt!==n)hiEnd();hiAt=n;if(hiT||!on('uqar')||!on('hello')||!/^(home|guest|host)$/.test(n)||!$('#hi').hidden)return;const o=hiMem(),k=n==='host'?'h':'g';if(o==='off'||o[k]===today())return;hiR=k;hiT=setTimeout(hiShow,900)}
A.hix=hiEnd;A.hin=()=>{hiSave('off');hiEnd();toast('لن يظهر الترحيب مرة أخرى')};A.hiv=()=>{if(hiA&&!hiA.paused)hiA.pause();else hiSay()};
A.hik=e=>{let u=hiBest(e.k),no='';if(!u&&e.k){u=hiBest('');no=`ما لقيت ${e.k==='city'?'شقة فاضية':'شاليه فاضي'} الليلة، وما راح أجاملك. `}
const t=$('#hi .hit'),o=$('#hi .hio');if(!u){t.innerHTML='<b>الليلة كل شي محجوز</b><span>شف الأماكن المتاحة في تاريخ ثاني.</span>';o.innerHTML='<a class="b y" href="#guest">استكشف</a>';return $('#hi .hio a').focus()}
const b=np(u,today()),p=dp(u);t.innerHTML=`<b>${no?'أصدقك القول':'هذا اللي قلت لك عنه'}</b><span>${no}${no?'لكن هذا يستاهل:':p<b?`نزل ${R(b-p)} عن سعره اليوم.`:'فاضي الليلة، وسعره ينزل كل ساعة.'}</span>`;
o.innerHTML=`<div class="uqc"><a href="#unit-${u.id}">${ext(u,todOf(S.h))}<span><b>${E(u.name)}</b><small>${TY[u.k][0]}، ${place(u)}</small><span class="hir"><b>${R(p)}</b>${p<b?`<s class="mut">${N(b)}</s>`:''}</span></span></a></div><p class="mut">+ ${R(u.clean+Math.round((p+u.clean)*S.cfg.gfee/100))} تنظيف ورسوم. حجز الليلة لا يُسترد.</p><button class="b y" data-a="take" data-id="${u.id}">احجزها الليلة</button><a class="b o" href="#tonight">كل عروض الليلة</a>`;$('#hi .uqc a').focus()};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#hi').hidden)hiEnd()});
