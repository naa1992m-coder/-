"""Saudi stay businesses from Overture Maps (public, CDLA-Permissive-2.0): download, classify, clean, de-duplicate."""
import math,re,time,urllib.request
from concurrent.futures import ThreadPoolExecutor
import fsspec,pyarrow as pa,pyarrow.compute as pc,pyarrow.parquet as pq

BASE='https://overturemaps-us-west-2.s3.amazonaws.com/'
X0,X1,Y0,Y1=34.4,55.7,16.2,32.2
COLS=['id','names','taxonomy','confidence','websites','socials','emails','phones','addresses','operating_status','sources','bbox']
_get=lambda u:urllib.request.urlopen(u,timeout=60).read().decode()

def releases():
    return sorted(re.findall(r'release/(\d[^<]*?)/',_get(BASE+'?list-type=2&prefix=release/&delimiter=/')))

def download(rel):
    keys=re.findall(r'<Key>([^<]+)</Key>',_get(BASE+f'?list-type=2&prefix=release/{rel}/theme=places/type=place/'))
    if not keys:raise SystemExit(f'لا توجد ملفات أماكن في إصدار {rel}')
    fs=fsspec.filesystem('https',client_kwargs={'trust_env':True})
    def one(k):
        for n in range(4):
            try:return part(fs,k)
            except (OSError,TimeoutError) as e:
                if n==3:raise
                time.sleep(2**(n+1))
    with ThreadPoolExecutor(6) as ex:ts=[t for t in ex.map(one,keys) if t is not None]
    return pa.concat_tables(ts,promote_options='permissive').to_pylist()

def part(fs,k):
    p=pq.ParquetFile(fs.open(BASE+k,block_size=2**20,cache_type='readahead'),pre_buffer=True);m=p.metadata
    ix={m.schema.column(i).path:i for i in range(m.num_columns)};rg=[]
    for g in range(m.num_row_groups):
        s=lambda n:m.row_group(g).column(ix['bbox.'+n]).statistics
        if s('xmin').min<=X1 and s('xmax').max>=X0 and s('ymin').min<=Y1 and s('ymax').max>=Y0:rg.append(g)
    if not rg:return None
    t=p.read_row_groups(rg,columns=COLS)
    return t.filter(pc.equal(pc.struct_field(pc.list_element(pc.if_else(pc.greater(pc.list_value_length(t['addresses']),0),t['addresses'],None),0),'country'),'SA'))

# ---- classification -------------------------------------------------------------------------------------------
def norm(s):
    s=re.sub(r'[\u064b-\u0652\u0640\u200e\u200f\u202a-\u202e]','',s or '').lower()
    return re.sub('[أإآ]','ا',s).replace('ة','ه').replace('ى','ي')
R=lambda p:re.compile(p)
NOT=R(r'صب واي|بيرجر|برجر|استقدام|موظفين|for water|environmental|معبد|^(منزل|بيت|ديواني[هة]|مجلس|قبيله|عائله|حي|شارع|طريق) |كودو|هرفي|\bkudu\b|\bherfy\b|\bmeat\b|للحج|حجاج|nurse|housing compound|تحليه|\boud\b|يخوت|yacht|مطعم|كافيه|كوفي|قهوه|مقهي|مغسله|صيدلي|مدرس|جامعه|كليه|مستشفي|عياده|مستوصف|صراف|مسجد|جامع |بنك|سوبر|بقاله|تموينات|تنظيف|نقل عفش|مقاول|للصيانه|اثاث|مفروشات|حلاق|صالون|ملعب|محطه|خيول|فروسي|طلاب|حلويات|ورشه|مكيفات|سباك|مظلات|جهاز|هيئه|وزاره|اماره|بلديه|شرطه|القوات|مستودع|مواقف|سكن.{0,12}(موظف|عمال|جامع|طالبات)'
 r'|restaurant|cafe|coffee|kitchen|laundry|pharmacy|school|univers|college|hospital|clinic|\batm\b|bank\b|mosque|barber|salon|\bgym\b|\bspa\b|fitness|parking|mail room|aramco|halliburton|sinopec|\bstaff\b|student|\blabou?r|workers|\bmall\b|\bstore\b|meeting room|conference room|ballroom|\bairport\b|project site|training|embassy|ministry|warehouse|construction|\bbar\b|lounge|buffet|\bburger|furniture|cleaning|\bairlines?\b')
SKIP={'restaurant','cafe','coffee_shop','furniture_store','home_cleaning','home_service','shopping','clothing_store','gym','school','mosque','hospital','campus_building','college_university','car_rental_service','bank','atm','train_station','bus_station','airport','parking','pharmacy','funeral_service','ice_cream_shop','hookah_bar','travel_agency','hotel_supply_service','dairy_farm','poultry_farm','fish_farm','laundry_service','post_office','burger_restaurant','middle_eastern_restaurant','barbecue_restaurant','food_truck_stand','jewelry_store','eyewear_store','swimming_pool_cleaning','pool_cleaning','event_photography_service','zoo','museum','art_museum','community_and_government','library','government_office','bakery','supermarket','grocery_store','appraisal_service','media_service','breakfast_and_brunch_restaurant','fast_food_restaurant','flowers_and_gifts_shop','beauty_salon','spa','tour_operator','freight_and_cargo_service','it_service_and_computer_repair','educational_camp','antique_store','soccer_field','sport_or_fitness_facility'}
HOT={'hotel','motel','hostel','bed_and_breakfast','inn','guest_house','hotel_bar'};RES={'resort','beach_resort'};RENT={'holiday_rental_home','service_apartment','cottage','cabin','lodge'}
EST={'real_estate_service','real_estate_agent','property_management','commercial_real_estate','real_estate_investment','home_developer','corporate_or_business_office','condominium',None}
LEIS=RES|RENT|HOT|{'lodging','swimming_pool','beach','rv_park','campground','ski_chalet','water_park','farm','party_and_event_planning','event_venue','wedding_chapel','arts_and_entertainment','lounge','park','housing_or_property_service','amusement_park','social_or_community_service','condominium','real_estate_service','music_venue','rental_service','palace','mountain'}
HALL={'party_and_event_planning','event_venue','wedding_chapel','music_venue','wedding_planning','real_estate_service','nightlife_venue','arts_and_entertainment','social_or_community_service','palace','hotel','lodging','auditorium'}
N_BACH=R(r'عزاب|عزابي|bachelor|غرف.{0,12}(للايجار|مفروشه)|سكن (رجال|شباب|افراد)')
N_FURN=R(r'شقق|شقه|وحدات سكنيه|وحدات مفروشه|مخدوم|استوديو.{0,8}(ايجار|مفروش)|furnished|serviced apart|apart ?hotel|apartments?\b|\bflats?\b|residential units')
N_HOTEL=R(r'فندق|فنادق|نزل |موتيل|هوتيل|اجنحه|سويت|hotel|motel|\binn\b|suites?\b|hostel')
N_CHAL=R(r'شاليه|chalet|shaleh');N_REST=R(r'استراح|istirah|esteraha');N_CAMP=R(r'مخيم|كرفان|كشته|\bcamp\b|camping|glamping|caravan')
N_FARM=R(r'مزرع|مزارع|ريفي|\bfarm|كوخ|اكواخ|\bhut|cottage|cabin');N_RESORT=R(r'منتجع|resort')
N_HALL=R(r'(قاعه|قاعات|قصر|صاله|استراحه).{0,30}(احتفال|افراح|مناسبات|حفلات|اعراس|زواج|زفاف)|^(قاعه|قاعات) |(wedding|banquet|celebration|event|party)s? ?halls?|\bhall\b.{0,5}(wedding|قاعه)|\| ?قاعه|قاعه .*\bhall')
N_COMP=R(r'كمباوند|كومباوند|مجمع.{0,20}سكني|\bcompound|coumpound|residential (complex|village)');N_VILLA=R(r'^(فيلا|فلل)|\bvillas?\b')
N_EST=R(r'عقار|املاك|real ?-?estate|propert(y|ies)|realty')

def kind(name,cat,contact,conf):
    n=norm(name)
    if NOT.search(n) or cat in SKIP or len(n)<3 or not re.search(r'[a-z\u0621-\u064a]{2}',n):return None
    if N_BACH.search(n):return'سكن عزاب'
    if N_HALL.search(n) and cat in HALL:return'قاعة مناسبات'
    if N_COMP.search(n) and cat not in HOT and (contact or cat in EST|{'lodging','rental_service','historic_site','housing_or_property_service'}):return'مجمع سكني (كمباوند)'
    if N_CHAL.search(n) and cat in LEIS:return'شاليه'
    # rest houses and farms are often private family places: keep only those that offer themselves to the public
    if N_REST.search(n) and cat in LEIS:return'استراحة' if contact or cat in RES|HOT|RENT or re.search('ايجار|تاجير|استراحات',n) else None
    if N_CAMP.search(n) and cat in {'campground','rv_park','lodging'}|RES|RENT and not re.search('شركه|engineering|catering|nesma|tamimi|eram|residential|jubail|juaymah|arcc|suwaidi|alrashed',n):return'مخيم' if contact or cat in RES|RENT or 'للايجار' in n else None
    if N_FARM.search(n) and cat in LEIS and (cat in RES|RENT|HOT or (contact and re.search('ايجار|ضياف|نزل|ريفي|كوخ|اكواخ|cottage|cabin|hut',n))):return'مزرعة أو كوخ'
    if N_FURN.search(n) and (cat in HOT|RES|RENT|{'lodging','historic_site','housing_or_property_service','apartment'} or (contact and cat in EST) or re.search('للشقق|مفروش|مخدوم',n)):return'شقق مفروشة'
    if N_RESORT.search(n) and cat in LEIS:return'منتجع'
    if cat in HOT and (N_HOTEL.search(n) or N_FURN.search(n) or contact or conf>=.8) and conf>=.4:return'شقق مفروشة' if N_FURN.search(n) else 'فندق'
    if N_HOTEL.search(n) and cat in {'lodging','real_estate_service','condominium','historic_site','party_and_event_planning','event_venue','home_developer','housing_or_property_service'}|RES|RENT:return'فندق'
    if N_VILLA.search(n) and (cat in RES|RENT or (contact and cat in {'lodging','housing_or_property_service','condominium'})):return'فيلا'
    if cat in RES and conf>=.5 and (contact or conf>=.8):return'منتجع'
    if cat in RENT and contact and not N_EST.search(n):return'وحدة إيجار يومي'
    if N_EST.search(n) and cat in EST and contact:return'مكتب عقار وإدارة أملاك'
    return None

TERM={'فندق':'يومي','منتجع':'يومي','شاليه':'يومي','استراحة':'يومي','مخيم':'يومي','مزرعة أو كوخ':'يومي','فيلا':'يومي','وحدة إيجار يومي':'يومي','شقق مفروشة':'يومي وشهري','سكن عزاب':'شهري وسنوي','مجمع سكني (كمباوند)':'سنوي','قاعة مناسبات':'بالمناسبة','مكتب عقار وإدارة أملاك':'شهري وسنوي'}
def term(name,k):
    n=norm(name);w=[a for a,p in(('يومي','يومي|daily'),('شهري','شهري|monthly'),('سنوي','سنوي|yearly|annual')) if re.search(p,n)]
    return (' و'.join(w),'من الاسم') if w else (TERM[k],'تقدير حسب النوع')

# ---- cities: name, region, lat, lon ---------------------------------------------------------------------------
CT=[l.split(',') for l in '''الرياض,الرياض,24.71,46.68
الدرعية,الرياض,24.75,46.54
الخرج,الرياض,24.15,47.31
المزاحمية,الرياض,24.47,46.27
الدوادمي,الرياض,24.51,44.39
المجمعة,الرياض,25.90,45.35
الزلفي,الرياض,26.30,44.80
شقراء,الرياض,25.24,45.25
القويعية,الرياض,24.05,45.27
وادي الدواسر,الرياض,20.49,44.80
الأفلاج,الرياض,22.29,46.73
حوطة بني تميم,الرياض,23.52,46.85
عفيف,الرياض,23.91,42.92
السليل,الرياض,20.46,45.57
حريملاء,الرياض,25.13,46.12
رماح,الرياض,25.56,47.16
ثادق,الرياض,25.29,45.87
الغاط,الرياض,26.03,44.96
ضرماء,الرياض,24.60,46.13
جدة,مكة المكرمة,21.54,39.17
مكة المكرمة,مكة المكرمة,21.42,39.83
الطائف,مكة المكرمة,21.28,40.42
الشفا والهدا,مكة المكرمة,21.10,40.31
رابغ,مكة المكرمة,22.80,39.03
مدينة الملك عبدالله الاقتصادية,مكة المكرمة,22.41,39.13
ذهبان,مكة المكرمة,21.95,39.03
خليص,مكة المكرمة,22.15,39.32
القنفذة,مكة المكرمة,19.13,41.08
الليث,مكة المكرمة,20.15,40.27
الجموم,مكة المكرمة,21.62,39.70
تربة,مكة المكرمة,21.21,41.63
الخرمة,مكة المكرمة,21.91,42.05
رنية,مكة المكرمة,21.26,42.85
المدينة المنورة,المدينة المنورة,24.47,39.61
ينبع,المدينة المنورة,24.09,38.06
العلا,المدينة المنورة,26.61,37.92
بدر,المدينة المنورة,23.78,38.79
خيبر,المدينة المنورة,25.68,39.29
المهد,المدينة المنورة,23.50,40.86
الحناكية,المدينة المنورة,24.86,40.51
الدمام,الشرقية,26.42,50.09
الخبر,الشرقية,26.22,50.20
العزيزية ونصف القمر,الشرقية,26.10,50.10
الظهران,الشرقية,26.29,50.11
القطيف,الشرقية,26.56,50.00
الجبيل,الشرقية,27.01,49.62
الأحساء,الشرقية,25.38,49.59
حفر الباطن,الشرقية,28.43,45.96
الخفجي,الشرقية,28.44,48.49
رأس تنورة,الشرقية,26.71,50.06
بقيق,الشرقية,25.94,49.67
النعيرية,الشرقية,27.47,48.49
قرية العليا,الشرقية,27.55,47.70
بريدة,القصيم,26.33,43.97
عنيزة,القصيم,26.09,43.99
الرس,القصيم,25.87,43.50
البكيرية,القصيم,26.14,43.66
البدائع,القصيم,25.98,43.73
المذنب,القصيم,25.86,44.22
رياض الخبراء,القصيم,26.05,43.56
حائل,حائل,27.52,41.69
بقعاء,حائل,27.92,42.39
الغزالة,حائل,26.80,41.31
تبوك,تبوك,28.38,36.57
الوجه,تبوك,26.23,36.47
ضباء,تبوك,27.35,35.70
أملج,تبوك,25.02,37.27
حقل,تبوك,29.29,34.94
البدع ونيوم,تبوك,28.40,35.00
تيماء,تبوك,27.63,38.55
أبها,عسير,18.22,42.50
خميس مشيط,عسير,18.31,42.73
النماص,عسير,19.12,42.13
بيشة,عسير,20.00,42.60
محايل عسير,عسير,18.55,42.05
رجال ألمع,عسير,18.20,42.28
تنومة,عسير,18.93,42.18
سراة عبيدة,عسير,18.09,43.13
أحد رفيدة,عسير,18.21,42.86
ظهران الجنوب,عسير,17.66,43.52
البرك,عسير,18.21,41.54
بلقرن,عسير,19.70,41.90
تثليث,عسير,19.54,43.52
جازان,جازان,16.89,42.56
صبيا,جازان,17.15,42.63
أبو عريش,جازان,16.97,42.83
صامطة,جازان,16.60,42.94
فيفا,جازان,17.25,43.10
بيش,جازان,17.37,42.60
الدرب,جازان,17.72,42.25
فرسان,جازان,16.70,42.12
نجران,نجران,17.55,44.23
شرورة,نجران,17.48,47.10
الباحة,الباحة,20.01,41.47
بلجرشي,الباحة,19.86,41.56
المندق,الباحة,20.16,41.28
المخواة,الباحة,19.78,41.43
سكاكا,الجوف,29.97,40.20
دومة الجندل,الجوف,29.81,39.87
القريات,الجوف,31.33,37.34
طبرجل,الجوف,30.50,38.22
عرعر,الحدود الشمالية,30.98,41.02
رفحاء,الحدود الشمالية,29.63,43.49
طريف,الحدود الشمالية,31.67,38.66'''.split('\n')]
CT=[(a,b,float(c),float(d)) for a,b,c,d in CT]
ALIAS={'riyadh':'الرياض','jeddah':'جدة','jiddah':'جدة','makkah':'مكة المكرمة','mecca':'مكة المكرمة','مكه':'مكة المكرمة','medina':'المدينة المنورة','madinah':'المدينة المنورة','المدينه':'المدينة المنورة','dammam':'الدمام','al khobar':'الخبر','khobar':'الخبر','al khubar':'الخبر','dhahran':'الظهران','taif':'الطائف','at taif':'الطائف','buraydah':'بريدة','unaizah':'عنيزة','hail':'حائل',"ha'il":'حائل','tabuk':'تبوك','abha':'أبها','khamis mushait':'خميس مشيط','jubail':'الجبيل','al jubail':'الجبيل','الجبيل الصناعيه':'الجبيل','yanbu':'ينبع','ينبع الصناعيه':'ينبع','الهفوف':'الأحساء','المبرز':'الأحساء','al hofuf':'الأحساء','al hufuf':'الأحساء','al mubarraz':'الأحساء','jazan':'جازان','jizan':'جازان','جيزان':'جازان','najran':'نجران','qatif':'القطيف','al qatif':'القطيف','سيهات':'القطيف','al ula':'العلا','alula':'العلا','al bahah':'الباحة','al baha':'الباحة','sakaka':'سكاكا','arar':'عرعر'}
ALIAS.update({norm(c[0]):c[0] for c in CT})
def km(a,b,c,d):
    p=math.radians;h=math.sin(p(c-a)/2)**2+math.cos(p(a))*math.cos(p(c))*math.sin(p(d-b)/2)**2
    return 12742*math.asin(math.sqrt(h))
def city(loc,lat,lon):
    near=min(CT,key=lambda c:km(lat,lon,c[2],c[3]));k=ALIAS.get(norm(loc).strip())
    if k:
        c=next(c for c in CT if c[0]==k)
        if km(lat,lon,c[2],c[3])<75:return c[0],c[1]
    return near[0],near[1]

# ---- cleaning --------------------------------------------------------------------------------------------------
def phone(p):
    d=re.sub(r'\D','',p or '');d=re.sub('^00','',d);d=re.sub('^966','',d).lstrip('0')
    if re.fullmatch(r'5\d{8}',d):return'0'+d,'جوال'
    if re.fullmatch(r'1\d{8}',d):return'0'+d,'ثابت'
    if re.fullmatch(r'(9200\d{5}|800\d{7})',d):return d,'موحد'
    return None
def clean(s):return re.sub(r'\s+',' ',re.sub(r'[\u0000-\u001f\u200b-\u200f\u202a-\u202e\ufeff]',' ',s or '')).strip()

def rows(raw):
    out=[]
    for r in raw:
        if (r['operating_status'] or 'open')!='open':continue
        name=clean(r['names']['primary']);cat=(r['taxonomy'] or {}).get('primary');conf=r['confidence'] or 0
        ph=list(dict.fromkeys(x for x in map(phone,r['phones'] or []) if x));web=next((w for w in r['websites'] or [] if re.match('https?://',w)),'')
        soc=next((w for w in r['socials'] or [] if re.match('https?://',w)),'');mail=(r['emails'] or [''])[0]
        k=kind(name,cat,bool(ph or web or mail),conf)
        if not k or conf<.3:continue
        b=r['bbox'];lat,lon=(b['ymin']+b['ymax'])/2,(b['xmin']+b['xmax'])/2;a=r['addresses'][0];c,g=city(a['locality'],lat,lon);t,ts=term(name,k)
        src=[s for s in r['sources'] if s['dataset']!='Overture'];up=max((s['update_time'] or '' for s in src),default='')[:10]
        out.append(dict(id=r['id'],name=name,kind=k,term=t,ts=ts,region=g,city=c,addr=clean(a['freeform']),phone=ph[0][0] if ph else '',pt=ph[0][1] if ph else '',phone2=ph[1][0] if len(ph)>1 else '',mail=mail,web=web,soc=soc,lat=round(lat,6),lon=round(lon,6),conf=round(conf,2),up=up,src='، '.join(sorted({s['dataset'] for s in src})),code=a['region']))
    return dedupe(out)

def dedupe(l):
    """same cleaned name within 300 m, or same name and phone in one city, is one business; the fuller record stays"""
    l.sort(key=lambda r:(-(bool(r['phone'])*2+bool(r['web'])+bool(r['mail'])),-r['conf'],r['id']));seen={};ph=set();keep=[]
    for r in l:
        n=re.sub(r'[^a-z0-9\u0621-\u064a]','',norm(r['name']));p=(n,r['phone'],r['city'])
        if r['phone'] and p in ph or any(km(r['lat'],r['lon'],a,b)<.3 for a,b in seen.get(n,[])):continue
        ph.add(p);seen.setdefault(n,[]).append((r['lat'],r['lon']));keep.append(r)
    return keep

SOC=[('إنستغرام','instagram.com'),('فيسبوك','facebook.com|fb.com|fb.me'),('إكس','(^|[/.])(x|twitter)[.]com'),('سناب شات','snapchat.com'),('تيك توك','tiktok.com'),('واتساب','wa.me|whatsapp.com'),('يوتيوب','youtube.com'),('لينكدإن','linkedin.com')]
def platform(u):return next((n for n,p in SOC if re.search(p,(u or '').lower())),'')
def contacts(r):
    """a website that is really a social page moves to the social column; then list what this place can be reached by"""
    if platform(r['web']):r['soc'],r['web']=r['soc'] or r['web'],''
    p=platform(r['soc']);r['by']=' + '.join(x for x in(r['pt'] and {'جوال':'جوال','ثابت':'هاتف ثابت','موحد':'رقم موحد'}[r['pt']],'بريد' if r['mail'] else '','موقع' if r['web'] else '',(p or 'حساب') if r['soc'] else '') if x) or 'لا يوجد'
    r['plat']=p or ('أخرى' if r['soc'] else '');return r
