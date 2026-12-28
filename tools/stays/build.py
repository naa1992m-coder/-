"""python build.py OUT.xlsx [--keep previous.xlsx]   builds the Saudi stays workbook; --keep carries over the user's status and notes."""
import argparse,datetime,sys
from concurrent.futures import ProcessPoolExecutor
from openpyxl import Workbook,load_workbook
from openpyxl.styles import Alignment,Border,Font,PatternFill,Side
from openpyxl.utils import get_column_letter as L
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
import places as P

KINDS=list(P.TERM);REG=['الرياض','مكة المكرمة','المدينة المنورة','الشرقية','القصيم','عسير','تبوك','حائل','جازان','نجران','الباحة','الجوف','الحدود الشمالية']
STAT=['لم يُتواصل','تم التواصل','مهتم','انضم','غير مهتم','رقم خاطئ']
HD=[('الاسم',38),('النوع',22),('مدة الإيجار',15),('مصدر المدة',17),('المنطقة',17),('المدينة',18),('العنوان',38),('الهاتف',14),('نوع الرقم',10),('هاتف آخر',14),('البريد',28),('الموقع الإلكتروني',28),('حساب التواصل',28),('الخريطة',12),('الثقة',9),('آخر تحديث للمصدر',15),('حالة التواصل',15),('ملاحظاتك',34),('البيانات من',18),('رقم السجل',38)]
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
        vals=[r['name'],r['kind'],r['term'],r['ts'],r['region'],r['city'],r['addr'],r['phone'],r['pt'],r['phone2'],r['mail'],r['web'],r['soc'],'افتح الخريطة',r['conf'],up,st,nt,r['src'],r['id']]
        for i,v in enumerate(vals,1):
            c=ws.cell(n,i);text(c,v or None);c.font=base;c.border=thin;c.alignment=ltr if i in(8,10,11,12,13,20) else al
        for i,u in((12,r['web']),(13,r['soc']),(14,f"https://www.google.com/maps/search/?api=1&query={r['lat']},{r['lon']}")):
            if u and len(u)<2000:ws.cell(n,i).hyperlink=u;ws.cell(n,i).font=link
        ws.cell(n,15).number_format='0%';ws.cell(n,16).number_format='yyyy-mm-dd'
        for i in(17,18):ws.cell(n,i).fill=PatternFill('solid',fgColor=SAND)
    e=max(2,len(rows)+1);ws.auto_filter.ref=f'A1:{L(len(hd))}{e}'
    dv=DataValidation(type='list',formula1='"'+','.join(STAT)+'"',allow_blank=True);dv.add(f'Q2:Q{e}');ws.add_data_validation(dv)
    for s,col in(('انضم','CDE8D5'),('مهتم','FBE3B5'),('غير مهتم','E4E1DA'),('رقم خاطئ','F3CFC9')):ws.conditional_formatting.add(f'Q2:Q{e}',FormulaRule(formula=[f'$Q2="{s}"'],fill=PatternFill('solid',bgColor=col)))
    ws.page_setup.orientation='landscape';ws.page_setup.fitToWidth=1;ws.page_setup.fitToHeight=0;ws.sheet_properties.pageSetUpPr.fitToPage=True;ws.print_title_rows='1:1'
    return ws
def summary(ws,rel,prev,n,new,gone):
    ws.title='الملخص';ws.sheet_view.rightToLeft=True;ws.sheet_view.showGridLines=False;Q="'السجلات'!";e=n+1;rg=lambda c:f'{Q}${c}$2:${c}${e}'
    ws['A1']='دليل أماكن السكن والضيافة في السعودية';ws['A1'].font=F(bold=True,size=18,color=NAVY);ws['A2']=f'إصدار البيانات {rel[:10]}، مقارنة بإصدار {prev[:10]}. أُنشئ الملف {datetime.date.today()}.';ws['A2'].font=F(color='5B6673')
    for i,(a,f) in enumerate([('كل السجلات',f'=COUNTA({rg("A")})'),('لها رقم هاتف',f'=COUNTIF({rg("H")},"?*")'),('منها جوال',f'=COUNTIF({rg("I")},"جوال")'),('لها بريد',f'=COUNTIF({rg("K")},"?*")'),('جديد في هذا الإصدار',f"=COUNTA('الجديد'!$A$2:$A${max(2,new+1)})"),('خرج من المصدر',f"=COUNTA('خرج من المصدر'!$A$2:$A${max(2,gone+1)})"),('تم التواصل معهم',f'=COUNTA({rg("Q")})-COUNTIF({rg("Q")},"{STAT[0]}")'),('انضموا',f'=COUNTIF({rg("Q")},"انضم")')],4):
        ws.cell(i,1,a).font=F();c=ws.cell(i,2,f);c.font=F(bold=True,color=NAVY);c.number_format='#,##0'
    h=14;ws.cell(h-1,1,'العدد حسب النوع والمنطقة').font=F(bold=True,size=13,color=NAVY)
    for i,x in enumerate(['النوع']+REG+['المجموع','لها هاتف'],1):
        c=ws.cell(h,i,x);c.font=F(bold=True,color='FFFFFF');c.fill=PatternFill('solid',fgColor=NAVY);c.alignment=Alignment(horizontal='center',vertical='center',wrap_text=True)
    ws.row_dimensions[h].height=34;t=len(REG)+2;end=h+len(KINDS)
    for j,k in enumerate(KINDS,h+1):
        ws.cell(j,1,k)
        for i in range(2,t):ws.cell(j,i,f'=COUNTIFS({rg("B")},$A{j},{rg("E")},{L(i)}${h})')
        ws.cell(j,t,f'=SUM(B{j}:{L(t-1)}{j})');ws.cell(j,t+1,f'=COUNTIFS({rg("B")},$A{j},{rg("H")},"?*")')
    ws.cell(end+1,1,'المجموع')
    for i in range(2,t+2):ws.cell(end+1,i,f'=SUM({L(i)}{h+1}:{L(i)}{end})')
    for row in ws.iter_rows(min_row=h+1,max_row=end+1,max_col=t+1):
        for c in row:
            tot=c.row==end+1 or c.column==t;c.font=F(bold=tot or c.column==1);c.border=thin
            if c.column>1:c.number_format='#,##0;-#,##0;-';c.alignment=Alignment(horizontal='center')
            if tot:c.fill=PatternFill('solid',fgColor=SAND)
    ws.column_dimensions['A'].width=30
    for i in range(2,t+2):ws.column_dimensions[L(i)].width=12
    ws.freeze_panes=None;ws.page_setup.orientation='landscape';ws.page_setup.fitToHeight=0;ws.sheet_properties.pageSetUpPr.fitToPage=True
GUIDE='''# كيف تستخدم الملف
ابدأ من ورقة «السجلات» وصفِّ حسب النوع والمنطقة والمدينة من أسهم الصف الأول.
اكتب في العمودين الملونين فقط: «حالة التواصل» و«ملاحظاتك». مثال: مهتم، «طلب اتصالًا يوم الأحد بعد العصر».
لا تغيّر «رقم السجل»، فبه تنتقل ملاحظاتك إلى النسخة التالية.
«الجديد» يعرض ما ظهر في هذا الإصدار، و«خرج من المصدر» ما اختفى منه. الاختفاء لا يعني الإغلاق، والظهور لا يعني افتتاحًا حديثًا: المصدر يوسّع تغطيته كل شهر.
# من أين البيانات
Overture Maps Foundation، بيانات أماكن مفتوحة تصدر كل شهر تقريبًا: https://overturemaps.org
تجمع من Meta وFoursquare وMicrosoft وAllThePlaces وغيرها، برخصتي CDLA-Permissive-2.0 وApache-2.0. اذكر المصدر إذا نشرت البيانات.
# حدود البيانات
هذه أماكن مسجلة في الخرائط العامة، وليست كل أماكن السكن في المملكة، وليست قائمة تراخيص وزارة السياحة.
النوع مستنتج آليًا من الاسم والنشاط، وقد يخطئ. تحقق قبل الاعتماد عليه.
«مدة الإيجار» تقدير حسب النوع، إلا إذا كتب عمود «مصدر المدة» أنها من الاسم.
المدينة والمنطقة محسوبتان من العنوان والإحداثيات، والأماكن بين مدينتين تُنسب إلى الأقرب.
«الثقة» درجة من المصدر على أن المكان موجود ويعمل. ما دون 50% يحتاج تحققًا.
سكن العزاب نادر في الخرائط العامة لأنه يُعرض غالبًا في إعلانات أفراد، ولم تُجمع بيانات أفراد هنا.
استُبعدت المنازل والاستراحات الخاصة التي لا تعرض نفسها للجمهور، والمساكن العمالية والجامعية.
# قبل التواصل
الرسائل التسويقية الجماعية دون موافقة مسبقة قد تخالف أنظمة الاتصالات وحماية البيانات الشخصية. الاتصال الفردي للتعريف بالخدمة أسلم، واحذف من يطلب عدم التواصل.'''
def main():
    a=argparse.ArgumentParser();a.add_argument('out');a.add_argument('--keep');a=a.parse_args();keep={}
    if a.keep:
        ob=load_workbook(a.keep,read_only=True)
        for s in('خرج من المصدر','السجلات'):
            if s not in ob.sheetnames:continue
            it=ob[s].iter_rows(values_only=True);h=list(next(it));q,n,i=(h.index(x) for x in('حالة التواصل','ملاحظاتك','رقم السجل'))
            keep.update({r[i]:(r[q] or STAT[0],r[n] or '') for r in it if r[i] and ((r[q] or STAT[0])!=STAT[0] or r[n])})
    rel=P.releases()[-2:]
    with ProcessPoolExecutor(2) as ex:d=dict(ex.map(load,rel))
    cur=d[rel[-1]];old=d[rel[0]] if len(rel)>1 else cur
    if len(cur)<3000 or len(cur)<.7*len(old):sys.exit(f'عدد السجلات {len(cur)} أقل من المتوقع (السابق {len(old)}). راجع المصدر قبل التسليم.')
    key=lambda r:(P.norm(r['name']),r['city']);sig=lambda l:({r['id'] for r in l},{key(r) for r in l})
    oi,ok=sig(old);ci,ck=sig(cur);new=[r for r in cur if r['id'] not in oi and key(r) not in ok];gone=[r for r in old if r['id'] not in ci and key(r) not in ck]
    order=lambda r:(REG.index(r['region']),r['city'],KINDS.index(r['kind']),r['name'])
    for l in(cur,new,gone):l.sort(key=order)
    wb=Workbook();s=wb.active;sheet(wb,'السجلات',cur,keep);sheet(wb,'الجديد',new,keep);sheet(wb,'خرج من المصدر',gone,keep);summary(s,rel[-1],rel[0],len(cur),len(new),len(gone))
    g=wb.create_sheet('الدليل');g.sheet_view.rightToLeft=True;g.sheet_view.showGridLines=False;g.column_dimensions['A'].width=120
    for i,l in enumerate(GUIDE.split('\n'),1):
        h=l.startswith('# ');c=g.cell(i,1,l[2:] if h else l);c.font=F(bold=h,size=13 if h else 11,color=NAVY if h else INK);c.alignment=Alignment(wrap_text=True,vertical='top',horizontal='right')
    wb.save(a.out);print(f'{rel[-1]}: {len(cur)} سجل، {len(new)} جديد، {len(gone)} خرج، ملاحظات منقولة {len(keep)}')
if __name__=='__main__':main()
