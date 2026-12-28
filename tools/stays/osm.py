"""Extra places from OpenStreetMap (ODbL), merged into the Overture rows."""
import json,re,sys,urllib.parse,urllib.request
import places as P
HOSTS=['overpass-api.de','overpass.kumi.systems','overpass.private.coffee']
Q='''[out:json][timeout:90];area["ISO3166-1"="SA"][admin_level=2]->.a;(nwr["tourism"~"^(hotel|motel|hostel|guest_house|apartment|chalet|camp_site|caravan_site|resort)$"]["name"](area.a);nwr["amenity"="events_venue"]["name"](area.a);nwr["leisure"="resort"]["name"](area.a);nwr["office"="estate_agent"]["name"](area.a);nwr["landuse"="residential"]["name"~"compound|كمباوند",i](area.a););out center tags meta;'''
K={'hotel':'فندق','motel':'فندق','hostel':'فندق','guest_house':'فندق','apartment':'شقق مفروشة','chalet':'شاليه','camp_site':'مخيم','caravan_site':'مخيم','resort':'منتجع','events_venue':'قاعة مناسبات','estate_agent':'مكتب عقار وإدارة أملاك','residential':'مجمع سكني (كمباوند)'}
def fetch(path=None):
    if path:return json.load(open(path))['elements']
    for h in HOSTS*2:
        try:
            q=urllib.request.Request(f'https://{h}/api/interpreter',urllib.parse.urlencode({'data':Q}).encode(),{'User-Agent':'stays-directory/1.0'})
            d=json.load(urllib.request.urlopen(q,timeout=100))
            if not d.get('remark') and len(d['elements'])>500:return d['elements']
        except (OSError,ValueError) as e:print('OpenStreetMap',h,type(e).__name__,file=sys.stderr)
    return None
def kind(n,g):
    s=P.norm(n);t=K[g]
    if P.NOT.search(s) or len(s)<3 or re.search(r'\d+ ?- ?\d+|تنظيم|ساحه|ميدان|\bpmu\b|nmeis',s) or not GEN.sub('',s).strip(' 0123456789|-.'):return None      # numbered Hajj camps, nameless points
    if t in('مخيم',):return t if P.N_CAMP.search(s) and not re.search('شركه|company|aramco',s) else None      # many camp_site points are picnic spots
    for p,k in((P.N_BACH,'سكن عزاب'),(P.N_CHAL,'شاليه'),(P.N_FURN,'شقق مفروشة'),(P.N_RESORT,'منتجع')):
        if t!='مكتب عقار وإدارة أملاك' and p.search(s):return k
    if P.N_REST.search(s):return 'استراحة' if t!='مكتب عقار وإدارة أملاك' else None
    return t
def rows(els):
    out=[]
    for e in els:
        t=e.get('tags',{});g=next((t.get(k) for k in('tourism','amenity','leisure','office','landuse') if t.get(k) in K),None)
        if not g or any(k.startswith(('disused','abandoned','demolished')) for k in t) or t.get('access')=='private':continue
        ar,en=P.clean(t.get('name:ar')),P.clean(t.get('name:en'));name=P.clean(t.get('name'))
        if not name:continue
        if ar and P.norm(ar) not in P.norm(name):name=f'{ar} | {name}'
        elif en and en.lower() not in name.lower():name=f'{name} | {en}'
        k=kind(name,g)
        if not k:continue
        c=e.get('center',e);lat,lon=c['lat'],c['lon'];raw=';'.join(t.get(x,'') for x in('phone','contact:phone','mobile','contact:mobile'))
        ph=list(dict.fromkeys(x for x in map(P.phone,re.split('[;,/]',raw)) if x));web=t.get('website') or t.get('contact:website') or '';soc=t.get('contact:instagram') or t.get('contact:facebook') or ''
        ci,rg=P.city(t.get('addr:city',''),lat,lon);tm,ts=P.term(name,k)
        if not(ph or web or soc) and (k=='استراحة' or re.search('مزرع|مخيم',P.norm(name))):continue      # likely private
        out.append(dict(id=f"osm:{e['type']}/{e['id']}",name=name,kind=k,term=tm,ts=ts,region=rg,city=ci,addr=P.clean('، '.join(x for x in(t.get('addr:street'),t.get('addr:district') or t.get('addr:suburb')) if x)),phone=ph[0][0] if ph else '',pt=ph[0][1] if ph else '',phone2=ph[1][0] if len(ph)>1 else '',mail=t.get('email') or t.get('contact:email') or '',web=web if re.match('https?://',web) else '',soc=soc if re.match('https?://',soc) else '',lat=round(lat,6),lon=round(lon,6),conf=None,up=(e.get('timestamp') or '')[:10],src='OpenStreetMap',code=None))
    return out
GEN=re.compile(r'\b(ال)?(فندق|فنادق|شقق|مفروشه|للشقق|المفروشه|للاجنحه|الفندقيه|اجنحه|شاليه|شاليهات|منتجع|استراحه|قاعه|للاحتفالات|hotel|hotels|suites?|apartments?|furnished|resort|the|al|by|chalets?|compound|for|and|units|makkah|riyadh|jeddah|madinah)\b')
def keys(n):return {x for x in(re.sub(r'[^a-z0-9\u0621-\u064a]','',GEN.sub(' ',P.norm(p))) for p in re.split(r'[|()/]| - ',n)) if len(x)>2}
def merge(base,extra):
    """same distinctive name within 400 m is one place: fill its gaps, otherwise add it"""
    grid={}
    cell=lambda r:(round(r['lat']*100),round(r['lon']*100))
    add=lambda r:grid.setdefault(cell(r),[]).append((r,keys(r['name'])))
    for r in base:add(r)
    out=list(base);hit=0
    for r in extra:
        k=keys(r['name']);a,b=cell(r);m=None
        for x in(a-1,a,a+1):
            for y in(b-1,b,b+1):
                for q,kk in grid.get((x,y),[]):
                    if P.km(r['lat'],r['lon'],q['lat'],q['lon'])<.4 and (k&kk or any(len(i)>4 and len(j)>4 and (i in j or j in i) for i in k for j in kk) or P.norm(q['name'])==P.norm(r['name'])):m=q
        if m:
            hit+=1
            if not m['phone'] and r['phone']:m.update(phone=r['phone'],pt=r['pt'],phone2=r['phone2'])
            for f in('mail','web','soc','addr'):m[f]=m[f] or r[f]
            if r['src'] not in m['src']:m['src']+='، '+r['src']
        else:out.append(r);add(r)
    return out,hit
