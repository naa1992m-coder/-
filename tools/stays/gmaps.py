"""Google Maps listings saved as JSON by a connected search tool (OpenSEO or an Apify export), turned into rows."""
import json,re
import places as P
def rows(path):
    d=json.load(open(path));out=[]
    for b in d.get('businesses',[]) if isinstance(d,dict) else d:
        loc=b.get('location') or {};lat,lon=b.get('latitude',loc.get('lat')),b.get('longitude',loc.get('lng'));name=P.clean(b.get('title'));pid=b.get('place_id') or b.get('placeId')
        if lat is None or not name or not pid or b.get('permanentlyClosed'):continue
        web=b.get('url') if 'cid' in b and 'check_url' in b else b.get('website');web=web if re.match('https?://',web or '') else ''
        ph=P.phone(b.get('phone'));cat=(b.get('category') or b.get('categoryName') or '').lower();n=P.norm(name)
        g='hotel' if re.search('hotel|hostel|inn|motel|lodging|فندق',cat) else 'resort' if re.search('resort|منتجع',cat) else 'service_apartment' if re.search('apartment|شقق',cat) else 'real_estate_agent' if re.search('real estate|property|عقار',cat) else 'event_venue' if re.search('hall|venue|wedding|قاعة',cat) else 'lodging'
        k=P.kind(name,g,bool(ph or web),1)
        if not k:continue
        c,r=P.city(b.get('city') or '',lat,lon);t,ts=P.term(name,k)
        out.append(dict(id='gmaps:'+pid,name=name,kind=k,term=t,ts=ts,region=r,city=c,addr=P.clean(b.get('address')),phone=ph[0] if ph else '',pt=ph[1] if ph else '',phone2='',mail='',web=web,soc='',lat=round(lat,6),lon=round(lon,6),conf=None,up='',src='Google Maps',code=None))
    return out
