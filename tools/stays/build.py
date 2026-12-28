"""python build.py OUT.xlsx [--keep previous.xlsx]   builds the Saudi stays workbook; --keep carries over the user's status and notes."""
import argparse,datetime,sys
from concurrent.futures import ProcessPoolExecutor
from openpyxl import Workbook,load_workbook
from openpyxl.styles import Alignment,Border,Font,PatternFill,Side
from openpyxl.utils import get_column_letter as L
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
import gmaps,osm,places as P

KINDS=['فندق','شقق مفروشة','شاليه','سكن عزاب','قاعة مناسبات','استراحة','منتجع','مكتب عقار وإدارة أملاك','مجمع سكني (كمباوند)','فيلا','وحدة إيجار يومي','مخيم','مزرعة أو كوخ'];REG=['الرياض','مكة المكرمة','المدينة المنورة','الشرقية','القصيم','عسير','تبوك','حائل','جازان','نجران','الباحة','الجوف','الحدود الشمالية']
STAT=['لم يُتواصل','تم التواصل','مهتم','انضم','غير مهتم','رقم خاطئ']
TAB={'فندق':'الفنادق','شقق مفروشة':'الشقق المفروشة','شاليه':'الشاليهات','سكن عزاب':'سكن العزاب','قاعة مناسبات':'القاعات','استراحة':'الاستراحات','منتجع':'المنتجعات','مكتب عقار وإدارة أملاك':'مكاتب العقار والأملاك','مجمع سكني (كمباوند)':'المجمعات السكنية','فيلا':'الفلل','وحدة إيجار يومي':'وحدات الإيجار اليومي','مخيم':'المخيمات','مزرعة أو كوخ':'المزارع والأكواخ'}
HD=[('الاسم',38),('النوع',22),('وسائل التواصل',30),('مدة الإيجار',15),('مصدر المدة',17),('المنطقة',17),('المدينة',18),('العنوان',38),('الهاتف',14),('نوع الرقم',10),('هاتف آخر',14),('البريد',28),('الموقع الإلكتروني',28),('حساب التواصل',28),('المنصة',12),('الخريطة',12),('الثقة',9),('آخر تحديث للمصدر',15),('حالة التواصل',15),('ملاحظاتك',34),('البيانات من',18),('رقم السجل',38)]
NAVY,SAND,INK='234766','FFF1E4','21303F';F=lambda **k:Font(name='Arial',size=k.pop('size',11),**k);thin=Border(bottom=Side(style='hair',color='C9C3B6'))
def load(rel):return rel,P.rows(P.download(rel))
def text(c,v):
    c.value=v
    if isinstance(v,str):c.data_type='s'      # a name that starts with = must stay text
def sheet(wb,title,rows,keep,track=True):
    ws=wb.create_sheet(title);ws.sheet_view.rightToLeft=True;hd=HD
    for i,(h,w) in enumerate(hd,1):
        c=ws.cell(1,i,h);c.font=F(bold=True,color='FFFFFF');c.fill=PatternFill('solid',fgColor=NAVY);c.alignment=Alignment(horizontal='center',vertical='center',wrap_text=True);ws.column_dimensions[L(i)].width=w
    ws.row_dimensions[1].height=32;ws.freeze_panes='B2';link=F(color='0563C1',underline='single');base=F();al=Alignment(vertical='center',horizontal='right');ltr=Alignment(vertical='center',horizontal='left',readingOrder=1)
    for n,r in enumerate(rows,2):
        st,nt=keep.get(r['id'],(STAT[0],''));up=datetime.date.fromisoformat(r['up']) if r['up'] else None
        vals=[r['name'],r['kind'],r['by'],r['term'],r['ts'],r['region'],r['city'],r['addr'],r['phone'],r['pt'],r['phone2'],r['mail'],r['web'],r['soc'],r['plat'],'افتح الخريطة',r['conf'],up,st,nt,r['src'],r['id']]
        for i,v in enumerate(vals,1):
            c=ws.cell(n,i);text(c,v or None);c.font=base;c.border=thin;c.alignment=ltr if i in(9,11,12,13,14,22) else al
        for i,u in((13,r['web']),(14,r['soc']),(16,f"https://www.google.com/maps/search/?api=1&query={r['lat']},{r['lon']}")):
            if u and len(u)<2000:ws.cell(n,i).hyperlink=u;ws.cell(n,i).font=link
        ws.cell(n,17).number_format='0%';ws.cell(n,18).number_format='yyyy-mm-dd'
        for i in(19,20):ws.cell(n,i).fill=PatternFill('solid',fgColor=SAND)
    e=max(2,len(rows)+1);ws.auto_filter.ref=f'A1:{L(len(hd))}{e}'
    dv=DataValidation(type='list',formula1='"'+','.join(STAT)+'"',allow_blank=True);dv.add(f'S2:S{e}');ws.add_data_validation(dv)
    for s,col in(('انضم','CDE8D5'),('مهتم','FBE3B5'),('غير مهتم','E4E1DA'),('رقم خاطئ','F3CFC9')):ws.conditional_formatting.add(f'S2:S{e}',FormulaRule(formula=[f'$S2="{s}"'],fill=PatternFill('solid',bgColor=col)))
    ws.page_setup.orientation='landscape';ws.page_setup.fitToWidth=1;ws.page_setup.fitToHeight=0;ws.sheet_properties.pageSetUpPr.fitToPage=True;ws.print_title_rows='1:1'
    return ws
def summary(ws,rel,prev,cnt,new,gone,added):
    ws.title='الملخص';ws.sheet_view.rightToLeft=True;ws.sheet_view.showGridLines=False;rg=lambda k,c:f"'{TAB[k]}'!${c}$2:${c}${max(2,cnt[k]+1)}"
    ws['A1']='دليل أماكن السكن والضيافة في السعودية';ws['A1'].font=F(bold=True,size=18,color=NAVY)
    ws['A2']=f'إصدار البيانات {rel[:10]}، مقارنة بإصدار {prev[:10]}. أُنشئ الملف {datetime.date.today()}.'+('' if added else ' تنبيه: تعذر جلب OpenStreetMap هذه المرة، فالقائمة أقصر.');ws['A2'].font=F(color='5B6673')
    ws['A3']='اضغط اسم النوع لتفتح ورقته. في كل ورقة تأتي الجهات التي لها وسيلة تواصل أولًا.';ws['A3'].font=F(color='5B6673')
    def table(h,title,heads,cell,total):
        ws.cell(h-1,1,title).font=F(bold=True,size=13,color=NAVY);w=len(heads)
        for i,x in enumerate(heads,1):
            c=ws.cell(h,i,x);c.font=F(bold=True,color='FFFFFF');c.fill=PatternFill('solid',fgColor=NAVY);c.alignment=Alignment(horizontal='center',vertical='center',wrap_text=True)
        ws.row_dimensions[h].height=34;end=h+len(KINDS)
        for j,k in enumerate(KINDS,h+1):
            c=ws.cell(j,1,TAB[k]);c.hyperlink=f"#'{TAB[k]}'!A1"
            for i in range(2,w+1):ws.cell(j,i,cell(k,i,j,h))
        ws.cell(end+1,1,'المجموع')
        for i in range(2,w+1):ws.cell(end+1,i,f'=SUM({L(i)}{h+1}:{L(i)}{end})')
        for row in ws.iter_rows(min_row=h+1,max_row=end+1,max_col=w):
            for c in row:
                tot=c.row==end+1 or c.column==total;c.border=thin;c.font=F(bold=True,color='0563C1',underline='single') if c.column==1 and not c.row==end+1 else F(bold=tot)
                if c.column>1:c.number_format='#,##0;-#,##0;-';c.alignment=Alignment(horizontal='center')
                if tot:c.fill=PatternFill('solid',fgColor=SAND)
        return end+1
    any_=lambda c:lambda k:f'=COUNTIF({rg(k,c)},"?*")'
    cols=[lambda k:f'=COUNTA({rg(k,"A")})',lambda k:f'=COUNTA({rg(k,"A")})-COUNTIF({rg(k,"C")},"لا يوجد")',any_('I'),lambda k:f'=COUNTIF({rg(k,"J")},"جوال")',any_('L'),any_('M'),any_('N'),lambda k:f'=COUNTIF({rg(k,"C")},"لا يوجد")',lambda k:f'=COUNTA({rg(k,"S")})-COUNTIF({rg(k,"S")},"{STAT[0]}")']
    e=table(6,'من لديه وسيلة تواصل',['النوع','العدد','لهم وسيلة تواصل','هاتف','منها جوال','بريد','موقع','حساب اجتماعي','بلا وسيلة','تواصلت معهم'],lambda k,i,j,h:cols[i-2](k),3)
    e=table(e+4,'العدد حسب المنطقة',['النوع']+REG+['المجموع'],lambda k,i,j,h:f'=SUM(B{j}:{L(len(REG)+1)}{j})' if i==len(REG)+2 else f'=COUNTIF({rg(k,"F")},{L(i)}${h})',len(REG)+2)
    for i,(t,n) in enumerate((('الجديد',new),('خرج من المصدر',gone)),e+3):
        ws.cell(i,1,t).font=F(bold=True);c=ws.cell(i,2,f"=COUNTA('{t}'!$A$2:$A${max(2,n+1)})");c.number_format='#,##0';c.font=F();c.alignment=Alignment(horizontal='center')
    ws.column_dimensions['A'].width=30
    for i in range(2,len(REG)+3):ws.column_dimensions[L(i)].width=12
    ws.page_setup.orientation='landscape';ws.page_setup.fitToHeight=0;ws.sheet_properties.pageSetUpPr.fitToPage=True
GUIDE='''# كيف تستخدم الملف
لكل نوع ورقة مستقلة. افتح النوع من الملخص، ثم صفِّ حسب المنطقة أو المدينة أو «وسائل التواصل» من أسهم الصف الأول.
اكتب في العمودين الملونين فقط: «حالة التواصل» و«ملاحظاتك». مثال: مهتم، «طلب اتصالًا يوم الأحد بعد العصر».
لا تغيّر «رقم السجل»، فبه تنتقل ملاحظاتك إلى النسخة التالية.
«الجديد» يعرض ما ظهر في إصدار Overture الأخير، و«خرج من المصدر» ما اختفى منه. الاختفاء لا يعني الإغلاق، والظهور لا يعني افتتاحًا حديثًا: المصدر يوسّع تغطيته كل شهر.
# من أين البيانات
Overture Maps Foundation، بيانات أماكن مفتوحة تصدر كل شهر تقريبًا: https://overturemaps.org
تجمع من Meta وFoursquare وMicrosoft وAllThePlaces وغيرها، برخصتي CDLA-Permissive-2.0 وApache-2.0. اذكر المصدر إذا نشرت البيانات.
OpenStreetMap، بيانات © المساهمين فيها برخصة ODbL: https://www.openstreetmap.org/copyright. إذا نشرت قائمة مبنية عليها فانشرها بالرخصة نفسها. استخدامك الداخلي لا يتأثر.
Google Maps، سجلات معدودة من بحث مباشر، وعمود «البيانات من» يميّزها. شروط Google تقيّد إعادة نشر بياناتها، فاستخدمها داخليًا فقط.
# حدود البيانات
وسائل التواصل منقولة كما نشرتها المصادر، وصيغة الأرقام مفحوصة. لم يُتصل بأي رقم ولم تُفتح الحسابات للتأكد أنها ما زالت تعمل، ووجود جوال لا يعني وجود واتساب عليه.
هذه أماكن مسجلة في الخرائط العامة، وليست كل أماكن السكن في المملكة، وليست قائمة تراخيص وزارة السياحة.
النوع مستنتج آليًا من الاسم والنشاط، وقد يخطئ. تحقق قبل الاعتماد عليه.
«مدة الإيجار» تقدير حسب النوع، إلا إذا كتب عمود «مصدر المدة» أنها من الاسم.
المدينة والمنطقة محسوبتان من العنوان والإحداثيات، والأماكن بين مدينتين تُنسب إلى الأقرب.
«الثقة» درجة من Overture على أن المكان موجود ويعمل. ما دون 50% يحتاج تحققًا. سجلات OpenStreetMap بلا درجة.
سكن العزاب مأخوذ في معظمه من بحث Google Maps في منطقة الرياض. بقية المدن ناقصة فيه.
استُبعدت المنازل والاستراحات الخاصة التي لا تعرض نفسها للجمهور، والمساكن العمالية والجامعية.
# قبل التواصل
الرسائل التسويقية الجماعية دون موافقة مسبقة قد تخالف أنظمة الاتصالات وحماية البيانات الشخصية. الاتصال الفردي للتعريف بالخدمة أسلم، واحذف من يطلب عدم التواصل.'''
def carried(path):
    """Google Maps rows of the previous workbook: they come from one-off searches, so a rebuild must not lose them"""
    b=load_workbook(path);out=[];sh={v:k for k,v in TAB.items()}
    for s in b.sheetnames:
        if s not in sh:continue
        ws=b[s];h={c.value:i for i,c in enumerate(ws[1])}
        for w in ws.iter_rows(min_row=2):
            v=lambda x:w[h[x]].value or ''
            if not str(v('رقم السجل')).startswith('gmaps:'):continue
            lat,lon=w[h['الخريطة']].hyperlink.target.rsplit('=',1)[1].split(',')
            out.append(dict(id=v('رقم السجل'),name=v('الاسم'),kind=v('النوع'),term=v('مدة الإيجار'),ts=v('مصدر المدة'),region=v('المنطقة'),city=v('المدينة'),addr=v('العنوان'),phone=str(v('الهاتف')),pt=v('نوع الرقم'),phone2=str(v('هاتف آخر')),mail=v('البريد'),web=v('الموقع الإلكتروني'),soc=v('حساب التواصل'),lat=float(lat),lon=float(lon),conf=None,up='',src=v('البيانات من'),code=None))
    return out
def main():
    a=argparse.ArgumentParser();a.add_argument('out');a.add_argument('--keep');a.add_argument('--osm',help='saved Overpass JSON, used instead of a live query');a.add_argument('--google',help='JSON of Google Maps listings');a=a.parse_args();keep={}
    if a.keep:
        ob=load_workbook(a.keep,read_only=True)
        for s in ob.sheetnames:
            it=ob[s].iter_rows(values_only=True);h=list(next(it,()))
            if 'رقم السجل' not in h:continue
            q,n,i=(h.index(x) for x in('حالة التواصل','ملاحظاتك','رقم السجل'))
            keep.update({r[i]:(r[q] or STAT[0],r[n] or '') for r in it if r[i] and ((r[q] or STAT[0])!=STAT[0] or r[n])})
    rel=P.releases()[-2:]
    with ProcessPoolExecutor(2) as ex:d=dict(ex.map(load,rel))
    cur=d[rel[-1]];old=d[rel[0]] if len(rel)>1 else cur
    if len(cur)<3000 or len(cur)<.7*len(old):sys.exit(f'عدد السجلات {len(cur)} أقل من المتوقع (السابق {len(old)}). راجع المصدر قبل التسليم.')
    key=lambda r:(P.norm(r['name']),r['city']);sig=lambda l:({r['id'] for r in l},{key(r) for r in l})
    oi,ok=sig(old);ci,ck=sig(cur);new=[r for r in cur if r['id'] not in oi and key(r) not in ok];gone=[r for r in old if r['id'] not in ci and key(r) not in ck]
    els=osm.fetch(a.osm);n0=len(cur);extra=osm.rows(els) if els else [];cur,hit=osm.merge(cur,extra);added=len(cur)-n0
    gr={r['id']:r for r in (carried(a.keep) if a.keep else [])+(gmaps.rows(a.google) if a.google else [])}
    if gr:cur,gh=osm.merge(cur,list(gr.values()));print('Google Maps:',len(cur)-n0-added,'مضاف و',gh,'مدموج')
    for l in(cur,new,gone):[P.contacts(r) for r in l]
    order=lambda r:(r['by']=='لا يوجد',REG.index(r['region']),r['city'],KINDS.index(r['kind']),r['name'])
    for l in(cur,new,gone):l.sort(key=order)
    wb=Workbook();s=wb.active;g={k:[r for r in cur if r['kind']==k] for k in KINDS};[sheet(wb,TAB[k],g[k],keep) for k in KINDS];sheet(wb,'الجديد',new,keep);sheet(wb,'خرج من المصدر',gone,keep);summary(s,rel[-1],rel[0],{k:len(v) for k,v in g.items()},len(new),len(gone),added)
    g=wb.create_sheet('الدليل');g.sheet_view.rightToLeft=True;g.sheet_view.showGridLines=False;g.column_dimensions['A'].width=120
    for i,l in enumerate(GUIDE.split('\n'),1):
        h=l.startswith('# ');c=g.cell(i,1,l[2:] if h else l);c.font=F(bold=h,size=13 if h else 11,color=NAVY if h else INK);c.alignment=Alignment(wrap_text=True,vertical='top',horizontal='right')
    wb.save(a.out);print(f'{rel[-1]}: {len(cur)} سجل، {len(new)} جديد، {len(gone)} خرج، ملاحظات منقولة {len(keep)}، من OpenStreetMap {added} مضاف و{hit} مدموج'+('' if els else ' -- تعذر جلب OpenStreetMap'))
if __name__=='__main__':main()
