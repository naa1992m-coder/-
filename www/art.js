/* Pictures. Every photo is AI-generated and shows no real property: a real listing must use the host's own photos. */
const PHU={1:'redsea',2:'fayfa',3:'asir',4:'studio',5:'farm',6:'camp',7:'living',8:'farm',9:'redsea',10:'khobar',11:'taif',12:'hail',13:'najd',14:'baha',15:'najran',16:'jouf'};
const PHK={sea:'redsea',tower:'asir',mud:'najd',farm:'farm',camp:'camp',city:'studio',villa:'villa',hall:'hall'};
/* where the subject sits, so a tall crop still shows the building */
const PHX={redsea:28,alula:12,camp:16,asir:82,fayfa:30,najran:30,baha:34,jouf:88,khobar:24,hail:14,najd:82,farm:88,riyadh:38,taif:48,uqar:50,villa:62,chalet:55,flat:50};
const todOf=h=>h<8?1:h<16?2:h<19?3:0;
const lazy=()=>document.body.classList.contains('home')?' loading="lazy"':'';
const photo=(n,alt='',sz='(max-width:700px) 100vw, 420px',c='')=>`<img class="sc ${c}" src="img/${n}-s.webp" srcset="img/${n}-s.webp 640w, img/${n}.webp 1280w" sizes="${sz}" alt="${alt}"${lazy()} style="object-position:${PHX[n]??50}% 50%">`;
const phOf=u=>u.img||u.name&&PHU[u.id]||PHK[u.k];
/* tod 0 is night: the same photo, dimmed */
function ext(u,tod=2,sz){const f=u.name&&typeof frontOf==='function'&&frontOf(u);if(f)return`<img class="sc ${tod===0?'nt0':''}" src="${f}" alt="${E(u.name)}">`;return photo(phOf(u),u.name?`صورة توضيحية لـ ${E(u.name)}`:'',sz,tod===0?'nt0':'')}
function room(u,t,broken){return photo(t==='majlis'&&broken?'majlis-x':t,'صورة توضيحية للغرفة')}
