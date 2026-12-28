\set ON_ERROR_STOP on
\set QUIET on
create function pg_temp.fails(q text, want text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm not like '%' || want || '%' then raise exception 'توقعنا % وجاء: % في %', want, sqlerrm, q; end if; return;
  end;
  raise exception 'لم يُرفض: %', q;
end $$;
create function pg_temp.ok(c boolean, name text) returns void language plpgsql as $$ begin if c is not true then raise exception 'فشل: %', name; end if; raise notice 'نجح: %', name; end $$;
create function pg_temp.as_user(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', case when n = 0 then '' else ('00000000-0000-0000-0000-00000000000' || n) end, false) $$;
-- 1 مضيف، 2 و3 ضيفان، 9 إدارة
insert into auth.users select ('00000000-0000-0000-0000-00000000000' || n)::uuid from unnest(array[1,2,3,9]) n;
insert into private.admins values ('00000000-0000-0000-0000-000000000009');
select private.today() as t \gset

set role authenticated;
select pg_temp.as_user(1);
insert into public.units (host, name, reg, city, kind, price, wk, clean, deposit, cap, beds, baths, licence, licence_exp)
select auth.uid(), 'بيت ' || i, 'عسير', 'أبها', 'tower', 400, 400, 50, 300, 6, 2, 1, 'ت' || i, :'t'::date + 200 from generate_series(1, 2) i;
select pg_temp.fails('update public.units set status = ''live''', 'permission denied');
select pg_temp.fails('update public.units set licence_exp = ''2099-01-01''', 'permission denied');
select pg_temp.fails('select public.review_unit(1, true)', 'admin_only');
select public.set_floor(1, .5), public.set_floor(2, .5);
select pg_temp.fails('select public.submit_doc(1, ''id'', ''غيري/x.pdf'')', 'bad_path');
select public.submit_doc(i, k, auth.uid() || '/' || k || '.pdf') from generate_series(1, 2) i, unnest(array['id','own','lic','addr']) k;
select pg_temp.fails('select public.review_doc(1, ''id'', true)', 'admin_only');
select pg_temp.fails('update public.unit_docs set status = ''ok''', 'permission denied');
select pg_temp.as_user(2);
select pg_temp.fails('select public.submit_doc(1, ''iban'', ''x'')', 'not_found');
select pg_temp.ok((select count(*) = 0 from public.unit_docs), 'أوراق المالك لا يراها غيره');
select pg_temp.as_user(9);
select public.review_doc(i, k, true) from generate_series(1, 2) i, unnest(array['id','own','lic','addr']) k;
select pg_temp.fails('select public.review_unit(1, true)', 'docs_missing');
select pg_temp.as_user(1); select public.submit_doc(i, 'iban', auth.uid() || '/iban.pdf') from generate_series(1, 2) i;
select pg_temp.as_user(9); select public.review_doc(i, 'iban', true) from generate_series(1, 2) i;
select public.review_unit(1, true), public.review_unit(2, true);

select pg_temp.as_user(2);
select pg_temp.fails('select * from private.unit_secrets', 'permission denied');
select pg_temp.ok((select count(*) = 0 from public.my_floors()), 'الحد الأدنى لا يصل إلى الضيف');
select pg_temp.fails('select public.set_floor(1, 1)', 'not_found');
select pg_temp.fails('select public.record_payment(2101, 1, 1, ''x'')', 'permission denied');
select pg_temp.fails('select public.hunt()', 'permission denied');
select pg_temp.fails('insert into public.bookings (unit_id) values (1)', 'permission denied');
select pg_temp.fails('insert into public.wallet_moves (user_id, amount) values (auth.uid(), 999)', 'permission denied');

-- الحجز المزدوج
select id as k1, total as tot from public.book(1, :'t'::date + 20, :'t'::date + 22, 2) \gset
select pg_temp.ok(:tot = 893, 'الإجمالي مع رسوم الضيف يحسبه الخادم');
select pg_temp.as_user(3);
select pg_temp.fails(format('select public.book(1, %L, %L, 2)', :'t'::date + 21, :'t'::date + 23), 'not_available');
select pg_temp.fails(format('select public.book(1, %L, %L, 9)', :'t'::date + 40, :'t'::date + 41), 'bad_guests');
select pg_temp.fails(format('select public.book(1, %L, %L, 2)', :'t'::date + 199, :'t'::date + 202), 'not_available');
select pg_temp.fails(format('select public.book(1, %L, %L, 2)', :'t'::date + 40, :'t'::date + 70), 'not_available');
select pg_temp.ok((select count(*) = 0 from public.bookings), 'لا يرى الضيف حجوزات غيره');
select pg_temp.fails(format('select public.cancel_booking(%s)', :k1), 'not_found');
reset role;
select pg_temp.fails(format('insert into public.bookings (unit_id, guest, a, b, guests, hold_until, nights, dropped, clean, ext, total, wal, rate, deposit, pol, check_in, check_out) select unit_id, guest, a, b, 1, now(), 1, 0, 0, 0, 1, 0, 8, 0, pol, 15, 12 from public.bookings where id = %s', :k1), 'no_double_booking');

-- الدفع
select pg_temp.ok(not public.record_payment(:k1, 1, 1, 'r0'), 'مبلغ ناقص مرفوض');
select pg_temp.ok(public.record_payment(:k1, 1, 893, 'r1') and public.record_payment(:k1, 1, 893, 'r1'), 'إشعار الدفع المكرر آمن');
select pg_temp.ok((select status = 'ok' from public.bookings where id = :k1), 'الدفع يؤكد الحجز');

-- شروط الحجز ثابتة، والاسترداد
update public.units set pol = 'strict', deposit = 5000 where id = 1;
update public.bookings set a = :'t'::date + 3, b = :'t'::date + 5 where id = :k1;
set role authenticated; select pg_temp.as_user(2);
select pg_temp.ok((select back = 893 and back_wallet = 893 from public.cancel_booking(:k1, true)), 'استرداد كامل بسياسة وقت الحجز');
select pg_temp.fails(format('select public.cancel_booking(%s)', :k1), 'too_late');

-- المحفظة: الجزء المدفوع منها يعود إليها
select id as k2, wal as w2 from public.book(1, :'t'::date + 30, :'t'::date + 34, 2, 1, false, true) \gset
select pg_temp.ok(:w2 = 893, 'المحفظة تغطي جزءًا');
select pg_temp.ok((select sum(amount) = 0 from public.wallet_moves), 'الرصيد صُرف');
reset role; select public.record_payment(:k2, 1, (select total - wal from public.bookings where id = :k2), 'r2');
set role authenticated; select pg_temp.as_user(1);
select pg_temp.fails(format('select public.cancel_booking(%s)', :k2), 'reason_required');
select pg_temp.ok((select back = 1733 and back_wallet = 893 from public.cancel_booking(:k2, false, 'عطل')), 'إلغاء المضيف يعيد المبلغ كاملًا');

-- مجموعة لم تكتمل
select pg_temp.as_user(2);
select id as k3 from public.book(2, :'t'::date + 50, :'t'::date + 51, 3, 3) \gset
reset role;
select pg_temp.ok(public.record_payment(:k3, 2, 157.66, 'g2') and public.record_payment(:k3, 1, 157.68, 'g1'), 'دفعات المجموعة');
select pg_temp.ok(public.expire_holds() = 0, 'لا إلغاء قبل المهلة');
update public.bookings set hold_until = now() where id = :k3;
select pg_temp.ok(not public.record_payment(:k3, 3, 157.66, 'g3'), 'دفعة متأخرة مرفوضة');
select pg_temp.ok(public.expire_holds() = 1, 'انتهاء المهلة يلغي الحجز');
select pg_temp.ok((select status = 'x' and back = 315 from public.bookings where id = :k3), 'انتهاء المهلة يعيد المدفوع');

-- الاصطياد: الأسبق يفوز. نثبت الساعة لأن السعر يتبعها
create or replace function private.hour() returns int language sql stable as $$ select 10 $$;
set role authenticated; select pg_temp.as_user(3);
select pg_temp.ok((select price = 300 from public.tonight() where unit_id = 2), 'سعر الليلة ينزل مع الساعة');
select pg_temp.fails('select public.set_trap(2, 350)', 'bad_target');
select public.set_trap(2, 250);
reset role; update public.traps set created_at = now() - interval '1 hour';
set role authenticated; select pg_temp.as_user(2); select public.set_trap(2, 260);
reset role;
select pg_temp.ok(public.hunt() = 0, 'لا حجز قبل وصول السعر');
create or replace function private.hour() returns int language sql stable as $$ select 20 $$;
select pg_temp.ok(public.hunt() = 1, 'حجز واحد فقط');
select id as k4 from public.bookings where auto \gset
select pg_temp.ok((select guest::text like '%3' and nights - dropped = 250 from public.bookings where id = :k4), 'الأسبق يحجز بسعره نفسه');

-- الإقامة والمطالبة
select public.record_payment(:k4, 1, 315, 'h1');
update public.bookings set check_in = 0 where id = :k4;
set role authenticated;
select pg_temp.as_user(1); select pg_temp.fails(format('select public.advance(%s)', :k4), 'guest_only');
select pg_temp.as_user(3); select public.advance(:k4);
select public.add_photo(:k4, r, 'p') from generate_series(0, 3) r;
select pg_temp.fails(format('select public.add_photo(%s, 0, ''بديل'')', :k4), 'duplicate key');
select public.advance(:k4);
select pg_temp.as_user(1); select pg_temp.fails(format('select public.file_claim(%s, 0, 100, ''كسر'')', :k4), 'photos_missing');
select pg_temp.as_user(3); select public.add_photo(:k4, r, 'p') from generate_series(0, 3) r;
select pg_temp.as_user(1); select pg_temp.fails(format('select public.file_claim(%s, 0, 301, ''كسر'')', :k4), 'over_deposit');
select public.file_claim(:k4, 0, 100, 'كسر') as c \gset
select pg_temp.fails(format('select public.advance(%s)', :k4), 'open_claim');
select pg_temp.fails(format('select public.rule_claim(%s, 100, ''نعم'')', :c), 'admin_only');
select pg_temp.as_user(9); select public.rule_claim(:c, 80, 'مثبت بالصور');
select pg_temp.as_user(1); select pg_temp.ok(public.advance(:k4) = 3, 'تُغلق الرحلة بعد القرار');
select pg_temp.as_user(2);
select pg_temp.fails(format('insert into public.reviews (booking_id, unit_id, stars, body) values (%s, 2, 5, ''ممتاز'')', :k4), 'row-level security');
select pg_temp.as_user(3); insert into public.reviews (booking_id, unit_id, stars, body) values (:k4, 2, 5, 'ممتاز');
select pg_temp.fails(format('insert into public.messages (booking_id, body) values (%s, ''تطفل'')', :k3), 'row-level security');

-- تجديد الترخيص
select pg_temp.as_user(1); select public.submit_licence(1, 'جديد', :'t'::date + 500);
select pg_temp.ok((select licence = 'ت1' from public.units where id = 1), 'التجديد ينتظر الإدارة');
select pg_temp.as_user(9); select public.review_renewal(1, true);
select pg_temp.ok((select licence = 'جديد' and status = 'live' from public.units where id = 1), 'اعتماد التجديد');

-- العروض والطلبات والبنرات
select pg_temp.as_user(1);
select pg_temp.fails('select public.send_offer(array[1], 3, 30, current_date + 5)', 'admin_only');
insert into public.owner_requests (unit_id, kind, value, body) values (2, 'rate', 2, 'موسم هادئ');
select pg_temp.fails('update public.owner_requests set status = ''yes''', 'permission denied');
select pg_temp.fails('select public.answer_request(1, true)', 'admin_only');
select public.request_banner(1, 'إعلان', :'t'::date + 1, 7) as bn \gset
select pg_temp.as_user(9); select public.send_offer(array[1], 3, 30, :'t'::date + 5); select public.answer_request(1, true);
select pg_temp.as_user(2);
select pg_temp.fails('select public.answer_offer(1, true)', 'not_found');
select pg_temp.fails('insert into public.owner_requests (unit_id, kind, body) values (1, ''rate'', ''تطفل'')', 'row-level security');
select pg_temp.fails(format('select public.review_banner(%s, true)', :bn), 'admin_only');
update public.app_settings set data = '{"hack":1}';
select pg_temp.ok((select data = '{}' from public.app_settings), 'إعدادات الواجهة للإدارة فقط');
select pg_temp.as_user(1); select public.answer_offer(1, true);
select pg_temp.as_user(2);
select rate as r1 from public.book(1, :'t'::date + 60, :'t'::date + 61, 1) \gset
select rate as r2 from public.book(2, :'t'::date + 60, :'t'::date + 61, 1) \gset
select pg_temp.ok(:r1 = 5 and :r2 = 6, 'العرض والطلب المقبولان يخفضان العمولة');
select pg_temp.as_user(9); update public.app_settings set data = '{"t":{"h1":"جديد"}}'; select public.review_banner(:bn, true);

-- الحماية: التشفير والسجل والحد وحارس المحادثات
select pg_temp.as_user(2); select id as kb from public.book(1, :'t'::date + 90, :'t'::date + 91, 1) \gset
select pg_temp.as_user(1);
select pg_temp.fails('select public.set_payout(''SA0380000000608010167518'', ''سارة'')', 'bad_iban');
select public.set_payout('SA03 8000 0000 6080 1016 7519', 'سارة');
select pg_temp.ok((select last4 = '7519' and ready_at <= now() from public.my_payout()), 'المالك يحفظ الآيبان ويرى آخر أربعة أرقام');
select pg_temp.fails('select * from private.payouts', 'permission denied');
select pg_temp.fails('select private.payout_key()', 'permission denied');
select pg_temp.fails('select public.reveal_payout(auth.uid(), ''أريد رؤيته'')', 'admin_only');
select pg_temp.fails('select public.audit_check()', 'admin_only');
select pg_temp.as_user(2); select pg_temp.ok((select count(*) = 0 from public.my_payout()), 'لا يرى الضيف حساب غيره');
select pg_temp.as_user(9);
select pg_temp.fails('select public.reveal_payout(''00000000-0000-0000-0000-000000000001'', '''')', 'reason_required');
select pg_temp.ok((select iban = 'SA0380000000608010167519' and holder = 'سارة' from public.reveal_payout('00000000-0000-0000-0000-000000000001', 'صرف مستحقات ديسمبر')), 'الإدارة تكشف الآيبان للصرف بسبب مكتوب');
select pg_temp.as_user(1); select public.set_payout('SA0380000000608010167519', 'سارة');
select pg_temp.as_user(9); select pg_temp.fails('select public.reveal_payout(''00000000-0000-0000-0000-000000000001'', ''صرف مستحقات'')', 'not_ready');
select pg_temp.ok(public.audit_check() is null, 'السجل المتسلسل سليم');
reset role;
select pg_temp.ok((select position('SA03'::bytea in iban) = 0 and position(convert_to('سارة', 'UTF8') in holder) = 0 from private.payouts), 'الآيبان والاسم مشفران داخل الجدول');
select pg_temp.ok((select count(*) >= 3 from private.audit where what like 'payout%'), 'كل قراءة وتغيير للآيبان مسجل');
select pg_temp.fails('update private.audit set what = ''x''', 'append_only'); select pg_temp.fails('delete from private.log', 'append_only'); select pg_temp.fails('truncate private.audit', 'append_only');
alter table private.audit disable trigger audit_fixed; update private.audit set what = 'تلاعب' where id = 2; alter table private.audit enable trigger audit_fixed;
set role authenticated; select pg_temp.as_user(9); select pg_temp.ok(public.audit_check() = 2, 'التلاعب بالسجل ينكشف ويحدد مكانه');
select pg_temp.as_user(2);
insert into public.messages (booking_id, body) values (:kb, 'حول على SA03 8000 0000 6080 1016 7519 خارج التطبيق');
select pg_temp.ok((select body like '%محجوب%' and body not like '%6080%' from public.messages order by id desc limit 1), 'رقم الحساب يُحجب من المحادثة');
insert into public.messages (booking_id, body) values (:kb, 'جوالي 0551234567');
select pg_temp.ok((select body = 'جوالي (رقم محجوب)' from public.messages order by id desc limit 1), 'رقم الجوال يُحجب قبل الدفع');
reset role; select public.record_payment(:kb, 1, (select total - wal from public.bookings where id = :kb), 'sec1'); set role authenticated; select pg_temp.as_user(2);
insert into public.messages (booking_id, body) values (:kb, 'جوالي 0551234567');
select pg_temp.ok((select body like '%0551234567%' from public.messages order by id desc limit 1), 'رقم الجوال مسموح بعد تأكيد الحجز');
select pg_temp.fails('select public.flagged()', 'admin_only');
do $$ begin for i in 1..40 loop insert into public.messages (booking_id, body) select max(booking_id), 'تكرار' from public.messages where sender = auth.uid(); end loop; raise exception 'لم يُرفض'; exception when others then if sqlerrm <> 'too_many' then raise; end if; end $$;
select pg_temp.as_user(9); select pg_temp.ok((select string_agg(why, ';' order by id) = 'iban,offsite;phone' from public.flagged()), 'الرسالة المشبوهة تصل للإدارة');

-- الزائر
reset role; set role anon; select pg_temp.as_user(0);
select pg_temp.ok((select count(*) = 2 from public.units), 'الزائر يتصفح');
select pg_temp.ok((select data->'t'->>'h1' = 'جديد' from public.app_settings) and (select count(*) = 0 from public.banners), 'الزائر يقرأ الإعدادات والبنر في موعده فقط');
select pg_temp.fails('select * from public.unit_docs', 'permission denied');
select pg_temp.fails('select * from public.bookings', 'permission denied');
select pg_temp.fails('select public.set_payout(''SA0380000000608010167519'', ''x y'')', 'permission denied');
select pg_temp.fails('select public.book(1, current_date + 60, current_date + 61, 1)', 'permission denied');
reset role;
select pg_temp.ok((select count(*) = 0 from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname in ('public','private') and c.relkind = 'r' and not relrowsecurity), 'RLS على كل جدول');
\echo كل قواعد الخادم نجحت

-- الموافقة على سياسة الخصوصية
set role authenticated;
select pg_temp.as_user(2);
select public.give_consent('1'), public.give_consent('1');
select pg_temp.ok((select count(*) = 1 from public.consents), 'الموافقة تُسجل مرة واحدة لكل نسخة');
select pg_temp.fails('update public.consents set at = now()', 'permission denied');
select pg_temp.fails('delete from public.consents', 'permission denied');
select pg_temp.fails('insert into public.consents (user_id, ver) values (auth.uid(), ''2'')', 'permission denied');
select pg_temp.as_user(3);
select pg_temp.ok((select count(*) = 0 from public.consents), 'لا يرى أحد موافقة غيره');
reset role;
