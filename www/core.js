/* State, dates, pricing and booking rules. No drawing here. */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const N=n=>Math.round(n).toLocaleString('en'),R=n=>N(n)+' ريال',RS=n=>(Number.isInteger(n)?N(n):n.toFixed(2))+' ريال',I=(k,s=20)=>`<svg class="i" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]||''}</svg>`;
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const D=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)},add=(s,n)=>{const d=D(s);d.setDate(d.getDate()+n);return iso(d)},diff=(a,b)=>Math.round((D(b)-D(a))/864e5),today=()=>iso(new Date());
const LOC='ar-SA-u-ca-gregory-nu-latn',F=(s,o={day:'numeric',month:'long'})=>D(s).toLocaleDateString(LOC,o),FW=s=>F(s,{weekday:'long',day:'numeric',month:'long'}),now=()=>new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const pl=(n,one,two,few,many)=>n===1?one:n===2?two:n>2&&n<11?`${n} ${few}`:`${n} ${many}`;
const nightsT=n=>pl(n,'ليلة واحدة','ليلتان','ليالٍ','ليلة'),hoursT=n=>pl(n,'ساعة واحدة','ساعتان','ساعات','ساعة'),guestsT=n=>pl(n,'ضيف واحد','ضيفان','ضيوف','ضيفًا'),daysT=n=>pl(n,'يوم واحد','يومين','أيام','يومًا');
const T=h=>h===0?'12 منتصف الليل':h===12?'12 ظهرًا':(h%12)+(h<12?' صباحًا':' مساءً');
const EXT_H=20,END_H=20;
let S,undoS=null;
const U=id=>S.units.find(u=>u.id===+id),B=id=>S.books.find(b=>b.id===+id);
/* pricing */
const np=(u,d)=>u.px[d]??([4,5].includes(D(d).getDay())?u.wk:u.price);
const dpAt=(u,h)=>{const p=np(u,today());return Math.round(p*(1-(1-u.fl)*Math.min(h,END_H)/END_H)/5)*5},dp=u=>dpAt(u,S.h);
const taken=(u,d)=>S.books.some(b=>b.u===u.id&&b.st!=='x'&&d>=b.a&&(d<b.b||b.q.ext&&d===b.b));
const free=(u,d)=>d>=today()&&d<u.exp&&!u.bl.includes(d)&&!taken(u,d);
const span=(u,a,b)=>{for(let d=a;d<b;d=add(d,1))if(!free(u,d))return false;return true};
const canExt=(u,b)=>on('ext')&&free(u,b)&&u.o<EXT_H;
function quote(u,a,b,o={},s=S){const n=diff(a,b),c=o.nod?null:cpOf(o.cp,u,s),lp=o.live&&a===today()&&u.fl<1?np(u,a)-(o.tp??dp(u)):0;let nights=0,drop=0,dis=0;const why=new Set;
for(let d=a;d<b;d=add(d,1)){const p=np(u,d),[pc,w]=o.nod?[0]:nightCut(u,d,n,c,s),x=Math.round(p*pc/100);nights+=p;if(d===a&&lp>0&&(o.tp!==undefined||lp>=x))drop=lp;else if(x){dis+=x;why.add(w)}}
const xl=(o.xs||[]).map(i=>u.xs?.find(x=>x.id===i)).filter(Boolean).map(x=>({id:x.id,n:x.n,p:x.p})),xt=xl.reduce((t,x)=>t+x.p,0),fd=why.has(FLW)?flashOf(u,s).id:0;
const ext=o.ext?Math.round(np(u,b)*s.cfg.ext/100):0,sub=nights-drop-dis+u.clean+ext+xt,fee=Math.round(sub*(s.cfg.gfee||0)/100),cpv=c&&!c.host?Math.min(Math.round(sub*c.pc/100),c.cap||1e9):0,total=sub+fee-cpv,wal=Math.min(o.wal?s.wallet:0,total);
return{n,nights,drop,dis,why:[...why].join(' و'),cpv,code:c?c.code:'',clean:u.clean,xs:xl.map(x=>x.id),xl,xt,fd,ext,fee,total,wal,due:total-wal,hours:24*n-u.i+u.o+(ext?EXT_H-u.o:0),out:ext?EXT_H:u.o}}
const paidAmt=b=>b.q.wal!==undefined?b.q.wal+b.q.due*b.paid/b.n:b.q.total;
function refund(b){const d=b.tm.d??POL[b.tm.pol].d,x=diff(today(),b.a),pc=b.stage>0?0:b.paid<b.n?100:x<=0?0:x>=d?100:50;return{pc,amt:Math.round(paidAmt(b)*pc/100)}}
/* the guest fee is the platform's; the host's share is what remains after commission and any ad */
/* a platform coupon never lowers the host's share */
const net=b=>(b.q.total-(b.q.fee||0)+(b.q.cpv||0))*(1-(b.rate+(b.ad||0))/100);
const stat=b=>b.st==='x'?['ملغي','x']:b.paid<b.n?['بانتظار الدفعات','w']:[['مؤكد','ok'],['إقامة جارية','in'],['بانتظار الإغلاق','w'],['مكتمل','dn']][b.stage];
const evid=b=>ROOMS.every((_,i)=>b.pi[i]&&b.po[i]);
const mineU=()=>S.units.filter(u=>u.host==='me'),live=()=>S.units.filter(u=>u.st==='live'&&u.exp>today());
/* reviews the public can see */
const rvs=u=>u.rv.filter(r=>!r.hid);
/* the rights line under every screen and dialog */
const OWNER='للانطلاقة للتجارة الإلكترونية';
const rights=()=>`<div class="cpr"><a href="#home" aria-label="Maqeel">${BRAND.logo()}</a><small>© ${new Date().getFullYear()} جميع الحقوق محفوظة ${OWNER}</small></div>`;
/* writes */
const KEY='maqeel-proto-6',OLDKEYS=['maqeel-proto-5','maqeel-proto-4','maqeel-proto-3'];let full=0;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));full=0}catch{if(!full){full=1;toast('امتلأت ذاكرة المتصفح، ولن تُحفظ التغييرات الجديدة')}}};
const mark=()=>{undoS=JSON.stringify(S)},log=(who,t)=>{S.log.unshift({at:now(),who,t});S.log.length=Math.min(S.log.length,80)};
const say=(b,f,t)=>(S.msgs[b]??=[]).push({f,t,at:now()});
/* what the guest agreed to: later edits to the unit never change an existing booking */
const terms=(u,c=S.cfg)=>({dep:u.dep,pol:u.pol,i:u.i,d:c['d'+u.pol],rules:u.rules});
const polOf=u=>({n:POL[u.pol].n,d:S.cfg['d'+u.pol]});
/* group hold: 24 hours, never past check-in, never less than an hour */
const holdEnd=(u,a,t=Date.now())=>{const c=D(a);c.setHours(u.i);return Math.max(t+36e5,Math.min(t+864e5,+c))};
const when=ms=>{const d=new Date(ms);return F(iso(d))+' الساعة '+d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})};
/* notifications: to is guest, host or admin */
const note=(to,t,h)=>{S.notes.unshift({id:S.nn++,to,t,h,d:today(),at:now(),r:0});S.notes.length=Math.min(S.notes.length,80)};
const noteHost=(u,t,h)=>{if(u.host==='me')note('host',t,h)},noteGuest=(b,t)=>{if(b.me)note('guest',t,'trip-'+b.id)};
/* the wallet part always goes back to the wallet, the rest follows the guest's choice */
function cancelB(b,amt,to,why=''){const p=paidAmt(b),w=to==='wallet'?amt:p?Math.round((b.q.wal||0)*amt/p):0,c=b.q.code&&S.cps.find(x=>x.code===b.q.code);if(c&&c.used)c.used--;{const x=b.q.fd&&S.fd.find(x=>x.id===b.q.fd);if(x&&x.used)x.used--}Object.assign(b,{st:'x',back:amt,bw:w,why});if(b.me&&w){S.wallet+=w;S.wl.unshift({t:`استرداد الحجز ${b.id}`,v:w})}}
function expire(t=Date.now()){const l=S.books.filter(b=>b.st!=='x'&&b.paid<b.n&&b.hold<=t);for(const b of l){const u=U(b.u);cancelB(b,Math.round(paidAmt(b)),'card','انتهت مهلة الدفع قبل اكتمال المبلغ');say(b.id,'s','انتهت مهلة الدفع وأُلغي الحجز.');log('النظام',`انتهت مهلة الحجز ${b.id}`);noteGuest(b,`انتهت مهلة حجز ${u.name}، وعاد لكل شخص ما دفعه.`);noteHost(u,`عادت أيام ${u.name} متاحة، لم تكتمل دفعات الحجز ${b.id}.`,'host-booking-'+b.id)}return l}
/* v3 to v4: keep what the person already has */
function upgrade(o){if(o?.v===3)o=up4(o);if(o?.v===4)o=up5(o);if(o?.v===5)o=up6(o);return o}
/* v5 to v6: seasons, coupons, loyalty, leads and contracts */
function up6(o){const z=seed();o.v=6;o.cfg={...z.cfg,...o.cfg};if(!o.app.sec.includes('deals'))o.app.sec.unshift('deals');o.q.c='';if(o.q.max>=1200)o.q.max=QMAX;for(const u of z.units)if(u.id>16&&!o.units.some(x=>x.name===u.name))o.units.push({...u,id:Math.max(...o.units.map(x=>x.id))+1});o.app.so??={};o.app.co??={};if(['#2a6b6d','#a9613b'].includes(o.app.c.sea))o.app.c.sea=z.app.c.sea;return tourSeed(growSeed(o))}
/* v4 to v5: guest fee, goals, ads and official documents. Units already live keep their approval */
function up5(o){const z=seed();o.v=5;delete o.cfg.sub;delete o.calc;o.cfg={...z.cfg,...o.cfg};o.ads=[];o.app=z.app;o.offers=[];o.reqs=[];o.hgoal=z.hgoal;for(const u of o.units){u.docs=allDocs(u.st==='wait'||u.st==='no'?'up':'ok',today());u.bid=z.units.find(x=>x.id===u.id&&x.host!=='me')?.bid||0}return o}
function up4(o){o.v=4;o.notes=[];o.nn=1;for(const b of o.books){{const u=o.units.find(u=>u.id===b.u);b.tm={dep:u.dep,pol:u.pol,i:u.i}};if(b.st==='x'){b.bw=b.to==='wallet'?b.back:0;b.why=''}else if(b.paid<b.n)b.hold=Date.now()+864e5}o.inbox=(o.inbox||[]).map((m,i,l)=>({id:l.length-i,b:'',d:today(),at:'',...m}));return o}
function book(u,a,b,o={}){const g=o.g||Math.min(S.q.g,u.cap);if(u.st!=='live'||diff(a,b)<1||diff(a,b)>S.cfg.max||g>u.cap||!span(u,a,b)||!minOk(u,a,b))return null;const q=quote(u,a,b,o),k={id:S.next++,u:u.id,a,b,g,tm:terms(u),who:'أنت',me:1,stage:0,st:'ok',n:o.n||1,paid:1,pi:{},po:{},rate:rateOf(u),ad:o.ad||0,by:today(),dep:'held',q,auto:!!o.auto,sg:u.host==='me'?{}:{h:{n:u.hn,at:today()}}};{const c=q.code&&S.cps.find(x=>x.code===q.code);if(c)c.used++;const x=q.fd&&S.fd.find(x=>x.id===q.fd);if(x)x.used++}leadWon(k);S.fun.b++;if(k.n>1)k.hold=holdEnd(u,a);
if(q.wal){S.wallet-=q.wal;S.wl.unshift({t:`استخدام في الحجز ${k.id}`,v:-q.wal})}S.books.push(k);S.traps=S.traps.filter(x=>x.u!==u.id||!taken(u,today()));log('الضيف',`حجز ${k.id} في ${u.name} بـ ${R(q.total)}`);say(k.id,'s',k.n>1?'حُجزت الأيام بانتظار دفعات المجموعة.':'تأكد الحجز.');
if(k.auto)noteGuest(k,`وصل سعر ${u.name} إلى ${R(q.nights-q.drop)} وحُجزت لك الليلة.`);if(k.n<2)noteHost(u,`حجز جديد في ${u.name} من ${F(a)} إلى ${F(b)}. صافيك ${R(net(k))}.`,'host-booking-'+k.id);auSay(k,'bk');return k}
function hunt(){if(!on('tonight'))return[];const hit=[];for(const x of[...S.traps]){const u=U(x.u);if(u.st==='live'&&free(u,today())&&dp(u)<=x.t){const k=book(u,today(),add(today(),1),{live:1,tp:x.t,auto:1});if(k)hit.push(k)}}return hit}
