-- نظام الأعمال: رسوم الضيف، الأوراق الرسمية، طلبات الملاك والعروض، البنرات، وإعدادات الواجهة.
-- لم يُنقل بعد: نقاط الجودة ومزاد الظهور (www/biz.js). حتى ذلك الحين العمولة هنا = الأساسية ناقص عرض الإدارة.
alter table public.config drop column sub,
  add column guest_fee numeric not null default 5 check (guest_fee between 0 and 20),
  add column banner_day int not null default 120 check (banner_day between 0 and 100000),
  add column goal int not null default 8000 check (goal > 0);
create table public.app_settings (one boolean primary key default true check (one), data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 60000), updated_at timestamptz not null default now());
insert into public.app_settings default values;

-- رسوم الضيف جزء من الإجمالي، وليست من مستحقات المضيف
alter table public.bookings add column fee int not null default 0 check (fee >= 0);
drop function public.quote(bigint, date, date, boolean);
drop function private.quote(public.units, date, date, boolean, int);
create function private.quote(u public.units, d1 date, d2 date, want_ext boolean, target int default null)
returns table (nights int, dropped int, clean int, ext int, fee int, total int) language plpgsql stable set search_path = '' as $$
declare base int := private.night_price(u, d1); c public.config;
begin
  select * into c from public.config;
  select sum(private.night_price(u, g::date)) into nights from generate_series(d1, d2 - 1, interval '1 day') g;
  dropped := case when d1 = private.today() then base - coalesce(target, private.live_price(u)) else 0 end;
  clean := u.clean;
  ext := case when want_ext and u.check_out < 20 and private.is_free(u, d2, d2 + 1) then round(private.night_price(u, d2) * c.ext / 100.0) else 0 end;
  fee := round((nights - dropped + clean + ext) * c.guest_fee / 100);
  total := nights - dropped + clean + ext + fee;
  return next;
end $$;
create function public.quote(p_unit bigint, p_a date, p_b date, p_ext boolean default false)
returns table (nights int, dropped int, clean int, ext int, fee int, total int) language plpgsql stable security definer set search_path = '' as $$
declare u public.units;
begin
  select * into u from public.units where id = p_unit and status = 'live';
  if u.id is null or p_b <= p_a or p_b - p_a > (select max_nights from public.config) then raise exception 'bad_dates'; end if;
  return query select * from private.quote(u, p_a, p_b, p_ext);
end $$;

-- عروض مقبولة تخفض العمولة لمدة
create table private.unit_deals (unit_id bigint primary key references public.units on delete cascade, off numeric not null check (off between 0 and 30), till date not null);
create function private.unit_rate(p_unit bigint) returns numeric language sql stable set search_path = '' as $$
  select greatest(0, c.rate - coalesce((select d.off from private.unit_deals d where d.unit_id = p_unit and d.till > private.today()), 0)) from public.config c $$;

create or replace function private.make_booking(who uuid, p_unit bigint, d1 date, d2 date, g int, n int, want_ext boolean, use_wallet boolean, target int)
returns public.bookings language plpgsql set search_path = '' as $$
declare u public.units; q record; cfg public.config; k public.bookings; w int := 0; t timestamptz := now(); arrive timestamptz;
begin
  select * into u from public.units where id = p_unit for update; -- يصف الطلبات على الوحدة نفسها
  select * into cfg from public.config;
  if u.id is null or d2 <= d1 or d2 - d1 > cfg.max_nights or not private.is_free(u, d1, d2) then raise exception 'not_available'; end if;
  if g < 1 or g > u.cap or n < 1 or n > least(12, u.cap) then raise exception 'bad_guests'; end if;
  select * into q from private.quote(u, d1, d2, want_ext, target);
  if use_wallet then
    perform pg_advisory_xact_lock(hashtextextended(who::text, 0)); -- لا يُصرف الرصيد مرتين
    select least(greatest(coalesce(sum(amount), 0), 0), q.total)::int into w from public.wallet_moves where user_id = who;
  end if;
  arrive := (d1 + make_interval(hours => u.check_in)) at time zone 'Asia/Riyadh';
  insert into public.bookings (unit_id, guest, a, b, guests, shares, hold_until, nights, dropped, clean, ext, fee, total, wal, rate, deposit, pol, check_in, check_out, auto, status)
  values (u.id, who, d1, d2, g, n,
    case when n = 1 then t + interval '15 minutes' else greatest(t + interval '1 hour', least(t + interval '24 hours', arrive)) end,
    q.nights, q.dropped, q.clean, q.ext, q.fee, q.total, w, private.unit_rate(u.id), u.deposit, u.pol, u.check_in, case when q.ext > 0 then 20 else u.check_out end,
    target is not null, case when w = q.total then 'ok' else 'hold' end) returning * into k;
  if w > 0 then insert into public.wallet_moves (user_id, amount, booking_id) values (who, -w, k.id); end if;
  delete from public.traps where user_id = who and unit_id = u.id;
  if k.status = 'ok' then insert into public.notes (user_id, kind, booking_id) values (who, 'confirmed', k.id), (u.host, 'new_booking', k.id); end if;
  insert into private.log (who, what) values (who, 'book ' || k.id);
  return k;
end $$;

-- الأوراق الرسمية: الملفات في مخزن خاص، وهنا مسارها وحالتها
create table public.doc_types (kind text primary key, title text not null, required boolean not null);
insert into public.doc_types values ('id','الهوية الوطنية أو الإقامة',true),('own','صك الملكية أو عقد إيجار موثق',true),('lic','ترخيص وزارة السياحة',true),
  ('addr','العنوان الوطني',true),('iban','شهادة الآيبان',true),('safe','متطلبات السلامة',false),('coop','موافقة الشركاء أو جمعية الملاك',false);
create table public.unit_docs (
  unit_id bigint not null references public.units on delete cascade, kind text not null references public.doc_types,
  path text not null check (char_length(path) between 1 and 300), status text not null default 'up' check (status in ('up','ok','no')),
  why text not null default '', updated_at timestamptz not null default now(), primary key (unit_id, kind));
create function private.docs_ok(p_unit bigint) returns boolean language sql stable set search_path = '' as $$
  select not exists (select 1 from public.doc_types t left join public.unit_docs d on d.kind = t.kind and d.unit_id = p_unit
    where (t.required or t.kind = 'lic' or d.kind is not null) and d.status is distinct from 'ok') $$;
create function public.submit_doc(p_unit bigint, p_kind text, p_path text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.owns_unit(p_unit) then raise exception 'not_found'; end if;
  if p_path not like auth.uid()::text || '/%' then raise exception 'bad_path'; end if; -- مجلد المالك فقط
  if exists (select 1 from public.unit_docs where unit_id = p_unit and kind = p_kind and status = 'ok') then raise exception 'already_ok'; end if;
  insert into public.unit_docs (unit_id, kind, path) values (p_unit, p_kind, p_path)
  on conflict (unit_id, kind) do update set path = excluded.path, status = 'up', why = '', updated_at = now();
end $$;
create function public.review_doc(p_unit bigint, p_kind text, p_ok boolean, p_why text default '') returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin_only'; end if;
  if not p_ok and char_length(trim(p_why)) = 0 then raise exception 'reason_required'; end if;
  update public.unit_docs set status = case when p_ok then 'ok' else 'no' end, why = case when p_ok then '' else p_why end, updated_at = now()
    where unit_id = p_unit and kind = p_kind and status = 'up';
  if not found then raise exception 'not_found'; end if;
  insert into public.notes (user_id, kind, unit_id) select host, case when p_ok then 'doc_ok' else 'doc_rejected' end, id from public.units where id = p_unit;
  insert into private.log (who, what) values (auth.uid(), 'doc ' || p_unit || ' ' || p_kind || ' ' || p_ok);
end $$;
create or replace function public.review_unit(p_unit bigint, p_ok boolean, p_why text default '') returns void language plpgsql security definer set search_path = '' as $$
declare u public.units;
begin
  if not public.is_admin() then raise exception 'admin_only'; end if;
  select * into u from public.units where id = p_unit for update;
  if u.id is null or (p_ok and u.status <> 'wait') then raise exception 'not_found'; end if;
  if p_ok and u.licence_exp <= private.today() then raise exception 'licence_expired'; end if;
  if p_ok and not private.docs_ok(u.id) then raise exception 'docs_missing'; end if;
  if not p_ok and char_length(trim(p_why)) = 0 then raise exception 'reason_required'; end if;
  update public.units set status = case when p_ok then 'live' else 'no' end, why = case when p_ok then '' else p_why end where id = u.id;
  insert into public.notes (user_id, kind, unit_id) values (u.host, case when p_ok then 'unit_live' else 'unit_rejected' end, u.id);
  insert into private.log (who, what) values (auth.uid(), 'review ' || u.id || ' ' || p_ok);
end $$;

-- طلبات الملاك وعروض الإدارة
create table public.owner_requests (
  id bigint generated always as identity primary key, unit_id bigint not null references public.units on delete cascade,
  kind text not null check (kind in ('rate','other')), value numeric not null default 0 check (value between 0 and 10),
  body text not null check (char_length(trim(body)) between 1 and 250), status text not null default 'wait' check (status in ('wait','yes','no')),
  reply text not null default '', created_at timestamptz not null default now());
create table public.offers (
  id bigint generated always as identity primary key, unit_id bigint not null references public.units on delete cascade,
  off numeric not null check (off between 1 and 8), days int not null check (days between 1 and 180), body text not null default '' check (char_length(body) <= 200),
  till date not null, status text not null default 'open' check (status in ('open','yes','no','off')), created_at timestamptz not null default now());
create index on public.owner_requests (unit_id); create index on public.offers (unit_id);
create function private.set_deal(p_unit bigint, p_off numeric, p_days int) returns void language sql set search_path = '' as $$
  insert into private.unit_deals values (p_unit, p_off, private.today() + p_days) on conflict (unit_id) do update set off = excluded.off, till = excluded.till $$;
create function public.answer_request(p_id bigint, p_ok boolean, p_reply text default '') returns void language plpgsql security definer set search_path = '' as $$
declare r public.owner_requests;
begin
  if not public.is_admin() then raise exception 'admin_only'; end if;
  if not p_ok and char_length(trim(p_reply)) = 0 then raise exception 'reason_required'; end if;
  update public.owner_requests set status = case when p_ok then 'yes' else 'no' end, reply = p_reply where id = p_id and status = 'wait' returning * into r;
  if r.id is null then raise exception 'not_found'; end if;
  if p_ok and r.kind = 'rate' then perform private.set_deal(r.unit_id, r.value, 30); end if;
  insert into public.notes (user_id, kind, unit_id) select host, 'request_answered', id from public.units where id = r.unit_id;
end $$;
create function public.send_offer(p_units bigint[], p_off numeric, p_days int, p_till date, p_body text default '') returns int language plpgsql security definer set search_path = '' as $$
declare c int;
begin
  if not public.is_admin() then raise exception 'admin_only'; end if;
  if p_till < private.today() then raise exception 'bad_dates'; end if;
  insert into public.offers (unit_id, off, days, till, body) select id, p_off, p_days, p_till, p_body from public.units where id = any(p_units) and status = 'live';
  get diagnostics c = row_count;
  insert into public.notes (user_id, kind, unit_id) select host, 'new_offer', id from public.units where id = any(p_units) and status = 'live';
  return c;
end $$;
create function public.answer_offer(p_id bigint, p_ok boolean) returns void language plpgsql security definer set search_path = '' as $$
declare o public.offers;
begin
  update public.offers set status = case when p_ok then 'yes' else 'no' end where id = p_id and status = 'open' and till >= private.today() and public.owns_unit(unit_id) returning * into o;
  if o.id is null then raise exception 'not_found'; end if;
  if p_ok then perform private.set_deal(o.unit_id, o.off, o.days); end if;
end $$;

-- بنر الواجهة: السعر يُنسخ وقت الطلب، والنشر بموافقة الإدارة، والحد ثلاثة في اليوم
create table public.banners (
  id bigint generated always as identity primary key, unit_id bigint not null references public.units on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 60), a date not null, b date not null check (b > a and b - a <= 30),
  day_price int not null, status text not null default 'wait' check (status in ('wait','on','no')), created_at timestamptz not null default now());
create index on public.banners (unit_id);
create function public.request_banner(p_unit bigint, p_title text, p_a date, p_days int) returns bigint language plpgsql security definer set search_path = '' as $$
declare r bigint;
begin
  if not public.owns_unit(p_unit) or not exists (select 1 from public.units where id = p_unit and status = 'live') then raise exception 'not_found'; end if;
  if p_a <= private.today() then raise exception 'bad_dates'; end if;
  perform pg_advisory_xact_lock(7001);
  if exists (select 1 from generate_series(p_a, p_a + p_days - 1, interval '1 day') d where (select count(*) from public.banners x where x.status <> 'no' and x.a <= d and x.b > d) >= 3) then raise exception 'full'; end if;
  insert into public.banners (unit_id, title, a, b, day_price) select p_unit, p_title, p_a, p_a + p_days, banner_day from public.config returning id into r;
  return r;
end $$;
create function public.review_banner(p_id bigint, p_ok boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin_only'; end if;
  update public.banners set status = case when p_ok then 'on' else 'no' end where id = p_id and status = 'wait';
  if not found then raise exception 'not_found'; end if;
end $$;

-- الصلاحيات
do $$ declare t text; begin
  foreach t in array array['app_settings','doc_types','unit_docs','owner_requests','offers','banners'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop; end $$;
alter table private.unit_deals enable row level security;
revoke all on private.unit_deals from public, anon, authenticated;
grant select on public.app_settings, public.doc_types, public.banners to anon;
grant update (data, updated_at) on public.app_settings to authenticated;
grant update (required) on public.doc_types to authenticated;
grant insert (unit_id, kind, value, body) on public.owner_requests to authenticated;
create policy read on public.app_settings for select using (true);
create policy admin_write on public.app_settings for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy read on public.doc_types for select using (true);
create policy admin_write on public.doc_types for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy read on public.unit_docs for select to authenticated using (public.owns_unit(unit_id) or (select public.is_admin()));
create policy read on public.owner_requests for select to authenticated using (public.owns_unit(unit_id) or (select public.is_admin()));
create policy ask on public.owner_requests for insert to authenticated with check (public.owns_unit(unit_id));
create policy read on public.offers for select to authenticated using (public.owns_unit(unit_id) or (select public.is_admin()));
create policy read_live on public.banners for select using (status = 'on' and a <= (now() at time zone 'Asia/Riyadh')::date and b > (now() at time zone 'Asia/Riyadh')::date);
create policy read_own on public.banners for select to authenticated using (public.owns_unit(unit_id) or (select public.is_admin()));
revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function public.quote(bigint, date, date, boolean), public.submit_doc(bigint, text, text), public.review_doc(bigint, text, boolean, text), public.answer_request(bigint, boolean, text),
  public.send_offer(bigint[], numeric, int, date, text), public.answer_offer(bigint, boolean), public.request_banner(bigint, text, date, int), public.review_banner(bigint, boolean) from public, anon, authenticated;
grant execute on function public.quote(bigint, date, date, boolean) to anon, authenticated;
grant execute on function public.submit_doc(bigint, text, text), public.review_doc(bigint, text, boolean, text), public.answer_request(bigint, boolean, text),
  public.send_offer(bigint[], numeric, int, date, text), public.answer_offer(bigint, boolean), public.request_banner(bigint, text, date, int), public.review_banner(bigint, boolean) to authenticated;
