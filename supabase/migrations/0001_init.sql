-- انجوي: الجداول والقواعد على الخادم. تطابق www/core.js، والخادم وحده مصدر السعر والوقت.
-- كل كتابة على الحجوزات والمحفظة تمر عبر الدوال أدناه، ولا يملك الجوال صلاحية كتابة مباشرة.
create extension if not exists btree_gist with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create function private.today() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Riyadh')::date $$;
create function private.hour() returns int language sql stable set search_path = '' as $$ select extract(hour from now() at time zone 'Asia/Riyadh')::int $$;

-- الجداول ------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  created_at timestamptz not null default now()
);
create table private.admins (user_id uuid primary key references auth.users on delete cascade);

create table public.config (
  one boolean primary key default true check (one),
  rate numeric not null default 8 check (rate between 0 and 30),
  sub int not null default 299 check (sub >= 0),
  ext int not null default 25 check (ext between 0 and 100),
  max_nights int not null default 29 check (max_nights between 1 and 29)
);
insert into public.config default values;

create table public.units (
  id bigint generated always as identity primary key,
  host uuid not null references auth.users,
  name text not null check (char_length(name) between 1 and 40),
  reg text not null, city text not null, pt text not null default '',
  kind text not null check (kind in ('sea','tower','mud','farm','camp','city','villa','hall')),
  price int not null check (price between 50 and 20000),
  wk int not null check (wk between 50 and 20000),
  clean int not null default 0 check (clean between 0 and 2000),
  deposit int not null default 300 check (deposit between 0 and 5000),
  cap int not null check (cap between 1 and 1000),
  beds int not null check (beds between 0 and 20),
  baths int not null check (baths between 1 and 20),
  check_in int not null default 15 check (check_in between 12 and 23),
  check_out int not null default 12 check (check_out between 7 and 16),
  pol text not null default 'flex' check (pol in ('flex','mod','strict')),
  amen text[] not null default '{}',
  about text not null default '' check (char_length(about) <= 400),
  rules text not null default '' check (char_length(rules) <= 300),
  near text not null default '',
  licence text not null, licence_exp date not null,
  status text not null default 'wait' check (status in ('wait','live','no','off')),
  why text not null default '',
  created_at timestamptz not null default now()
);
create index on public.units (host);
-- أقل سعر والموقع الدقيق: لا يصلان إلى الضيف
create table private.unit_secrets (
  unit_id bigint primary key references public.units on delete cascade,
  floor numeric not null default 1 check (floor between .5 and 1),
  address text not null default ''
);
create table public.unit_days (
  unit_id bigint references public.units on delete cascade,
  day date, price int check (price between 50 and 20000), closed boolean not null default false,
  primary key (unit_id, day)
);
create table public.renewals (
  unit_id bigint primary key references public.units on delete cascade,
  licence text not null, licence_exp date not null, created_at timestamptz not null default now()
);

create table public.bookings (
  id bigint generated always as identity (start with 2101) primary key,
  unit_id bigint not null references public.units,
  guest uuid not null references auth.users,
  a date not null, b date not null, guests int not null check (guests > 0),
  stage int not null default 0 check (stage between 0 and 3),
  status text not null default 'hold' check (status in ('hold','ok','x')),
  shares int not null default 1 check (shares between 1 and 12),
  hold_until timestamptz not null,
  -- نسخة ثابتة من السعر والشروط وقت الحجز
  nights int not null, dropped int not null, clean int not null, ext int not null,
  total int not null, wal int not null, rate numeric not null,
  deposit int not null, pol text not null, check_in int not null, check_out int not null,
  auto boolean not null default false,
  back int not null default 0, back_wallet int not null default 0, why text not null default '',
  created_at timestamptz not null default now(),
  check (b > a),
  -- التمديد يحجز ليلة الخروج أيضًا. هذا القيد يمنع الحجز المزدوج حتى لو وصل طلبان في اللحظة نفسها
  constraint no_double_booking exclude using gist (
    unit_id with =, daterange(a, case when ext > 0 then b + 1 else b end) with &&) where (status <> 'x')
);
create index on public.bookings (guest);
create index on public.bookings (hold_until) where status = 'hold';

-- دفعة لكل نصيب. الصف يضيفه خطاف مزود الدفع فقط بمفتاح الخدمة
create table public.payments (
  id bigint generated always as identity primary key,
  booking_id bigint not null references public.bookings,
  share int not null, amount numeric not null check (amount >= 0),
  provider_ref text not null unique, created_at timestamptz not null default now(),
  unique (booking_id, share)
);
create table public.wallet_moves (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users, amount int not null check (amount <> 0),
  booking_id bigint references public.bookings, created_at timestamptz not null default now()
);
create index on public.wallet_moves (user_id);
create table public.traps (
  user_id uuid references auth.users on delete cascade,
  unit_id bigint references public.units on delete cascade,
  day date not null, target int not null check (target > 0), created_at timestamptz not null default now(),
  primary key (user_id, unit_id)
);
create table public.photos (
  booking_id bigint references public.bookings, phase text check (phase in ('in','out')),
  room int check (room between 0 and 3), path text not null, taken_at timestamptz not null default now(),
  primary key (booking_id, phase, room)
);
create table public.claims (
  id bigint generated always as identity primary key,
  booking_id bigint not null unique references public.bookings,
  room int not null check (room between 0 and 3), amount int not null check (amount > 0),
  why text not null check (char_length(why) between 1 and 200),
  awarded int check (awarded >= 0), ruling text, created_at timestamptz not null default now()
);
create table public.messages (
  id bigint generated always as identity primary key,
  booking_id bigint not null references public.bookings, sender uuid not null references auth.users default auth.uid(),
  body text not null check (char_length(body) between 1 and 400), created_at timestamptz not null default now()
);
create index on public.messages (booking_id);
create table public.reviews (
  booking_id bigint primary key references public.bookings, unit_id bigint not null references public.units,
  stars int not null check (stars between 1 and 5), body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);
create index on public.reviews (unit_id);
create table public.notes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade, kind text not null,
  booking_id bigint references public.bookings, unit_id bigint references public.units,
  read_at timestamptz, created_at timestamptz not null default now()
);
create index on public.notes (user_id);
create table private.log (id bigint generated always as identity primary key, at timestamptz not null default now(), who uuid, what text not null);

-- مساعدات الصلاحية ----------------------------------------------------------
create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from private.admins where user_id = (select auth.uid())) $$;
create function public.owns_unit(u bigint) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.units where id = u and host = (select auth.uid())) $$;
create function public.in_booking(k bigint) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.bookings b join public.units u on u.id = b.unit_id
   where b.id = k and (select auth.uid()) in (b.guest, u.host)) $$;

-- السعر --------------------------------------------------------------------
create function private.night_price(u public.units, d date) returns int language sql stable set search_path = '' as $$
  select coalesce((select price from public.unit_days where unit_id = u.id and day = d),
    case when extract(dow from d) in (4, 5) then u.wk else u.price end) $$;
create function private.live_price(u public.units) returns int language sql stable set search_path = '' as $$
  select (round(private.night_price(u, private.today())
    * (1 - (1 - coalesce((select floor from private.unit_secrets where unit_id = u.id), 1)) * least(private.hour(), 20) / 20.0) / 5) * 5)::int $$;
create function private.is_free(u public.units, d1 date, d2 date) returns boolean language sql stable set search_path = '' as $$
  select u.status = 'live' and d1 >= private.today() and d2 <= u.licence_exp
    and not exists (select 1 from public.unit_days where unit_id = u.id and closed and day >= d1 and day < d2)
    and not exists (select 1 from public.bookings k where k.unit_id = u.id and k.status <> 'x'
      and daterange(k.a, case when k.ext > 0 then k.b + 1 else k.b end) && daterange(d1, d2)) $$;

-- target: سعر الاصطياد، يمرره hunt فقط
create function private.quote(u public.units, d1 date, d2 date, want_ext boolean, target int default null)
returns table (nights int, dropped int, clean int, ext int, total int) language plpgsql stable set search_path = '' as $$
declare base int := private.night_price(u, d1);
begin
  select sum(private.night_price(u, g::date)) into nights from generate_series(d1, d2 - 1, interval '1 day') g;
  dropped := case when d1 = private.today() then base - coalesce(target, private.live_price(u)) else 0 end;
  clean := u.clean;
  ext := case when want_ext and u.check_out < 20 and private.is_free(u, d2, d2 + 1)
    then round(private.night_price(u, d2) * (select c.ext from public.config c) / 100.0) else 0 end;
  total := nights - dropped + clean + ext;
  return next;
end $$;
create function public.quote(p_unit bigint, p_a date, p_b date, p_ext boolean default false)
returns table (nights int, dropped int, clean int, ext int, total int) language plpgsql stable security definer set search_path = '' as $$
declare u public.units;
begin
  select * into u from public.units where id = p_unit and status = 'live';
  if u.id is null or p_b <= p_a or p_b - p_a > (select max_nights from public.config) then raise exception 'bad_dates'; end if;
  return query select * from private.quote(u, p_a, p_b, p_ext);
end $$;
create function public.tonight() returns table (unit_id bigint, base int, price int) language sql stable security definer set search_path = '' as $$
  select u.id, private.night_price(u, private.today()), private.live_price(u) from public.units u
  join private.unit_secrets s on s.unit_id = u.id
  where s.floor < 1 and private.is_free(u, private.today(), private.today() + 1) $$;

-- الحجز --------------------------------------------------------------------
create function private.make_booking(who uuid, p_unit bigint, d1 date, d2 date, g int, n int, want_ext boolean, use_wallet boolean, target int)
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
  insert into public.bookings (unit_id, guest, a, b, guests, shares, hold_until, nights, dropped, clean, ext, total, wal, rate, deposit, pol, check_in, check_out, auto, status)
  values (u.id, who, d1, d2, g, n,
    case when n = 1 then t + interval '15 minutes' else greatest(t + interval '1 hour', least(t + interval '24 hours', arrive)) end,
    q.nights, q.dropped, q.clean, q.ext, q.total, w, cfg.rate, u.deposit, u.pol, u.check_in, case when q.ext > 0 then 20 else u.check_out end,
    target is not null, case when w = q.total then 'ok' else 'hold' end) returning * into k;
  if w > 0 then insert into public.wallet_moves (user_id, amount, booking_id) values (who, -w, k.id); end if;
  delete from public.traps where user_id = who and unit_id = u.id;
  if k.status = 'ok' then insert into public.notes (user_id, kind, booking_id) values (who, 'confirmed', k.id), (u.host, 'new_booking', k.id); end if;
  insert into private.log (who, what) values (who, 'book ' || k.id);
  return k;
end $$;
create function public.book(p_unit bigint, p_a date, p_b date, p_guests int, p_shares int default 1, p_ext boolean default false, p_wallet boolean default false)
returns public.bookings language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign_in'; end if;
  return private.make_booking(auth.uid(), p_unit, p_a, p_b, p_guests, p_shares, p_ext, p_wallet, null);
end $$;

-- يستدعيه خطاف الدفع بعد التحقق من توقيع المزود. يعيد false إذا وصلت الدفعة متأخرة، فتُرد من المزود
create function public.record_payment(p_booking bigint, p_share int, p_amount numeric, p_ref text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare k public.bookings; due numeric;
begin
  if exists (select 1 from public.payments where provider_ref = p_ref) then return true; end if; -- إشعار مكرر
  select * into k from public.bookings where id = p_booking for update;
  if k.id is null or k.status <> 'hold' or k.hold_until <= now() or p_share not between 1 and k.shares
    or exists (select 1 from public.payments where booking_id = k.id and share = p_share) then return false; end if;
  -- فرق التقريب يتحمله النصيب الأول
  due := trunc((k.total - k.wal)::numeric / k.shares, 2);
  if p_share = 1 then due := k.total - k.wal - due * (k.shares - 1); end if;
  if p_amount <> due then return false; end if;
  insert into public.payments (booking_id, share, amount, provider_ref) values (k.id, p_share, p_amount, p_ref);
  if (select count(*) from public.payments where booking_id = k.id) = k.shares then
    update public.bookings set status = 'ok' where id = k.id;
    insert into public.notes (user_id, kind, booking_id) values (k.guest, 'confirmed', k.id), ((select host from public.units where id = k.unit_id), 'new_booking', k.id);
  end if;
  return true;
end $$;

-- الإلغاء ------------------------------------------------------------------
create function private.paid(k public.bookings) returns numeric language sql stable set search_path = '' as
$$ select k.wal + coalesce((select sum(amount) from public.payments where booking_id = k.id), 0) $$;
create function private.refund_pc(k public.bookings) returns int language sql stable set search_path = '' as $$
  select case when k.stage > 0 then 0 when k.status = 'hold' then 100 when k.a <= private.today() then 0
    when k.a - private.today() >= case k.pol when 'flex' then 2 when 'mod' then 4 else 10 end then 100 else 50 end $$;
-- back - back_wallet هو ما يُرد عبر مزود الدفع
create function private.close_booking(k public.bookings, pc int, to_wallet boolean, reason text) returns public.bookings
language plpgsql set search_path = '' as $$
declare p numeric := private.paid(k); amt int := round(p * pc / 100); w int;
begin
  w := case when to_wallet then amt when p > 0 then round(k.wal * amt / p) else 0 end;
  update public.bookings set status = 'x', back = amt, back_wallet = w, why = reason where id = k.id returning * into k;
  if w > 0 then insert into public.wallet_moves (user_id, amount, booking_id) values (k.guest, w, k.id); end if;
  insert into public.notes (user_id, kind, booking_id) values (k.guest, 'cancelled', k.id), ((select host from public.units where id = k.unit_id), 'cancelled', k.id);
  insert into private.log (who, what) values (auth.uid(), 'cancel ' || k.id || ' ' || pc || '%');
  return k;
end $$;
create function public.cancel_booking(p_id bigint, p_to_wallet boolean default false, p_reason text default '') returns public.bookings
language plpgsql security definer set search_path = '' as $$
declare k public.bookings; h uuid;
begin
  select * into k from public.bookings where id = p_id for update;
  select host into h from public.units where id = k.unit_id;
  if k.id is null or auth.uid() is null or auth.uid() not in (k.guest, h) then raise exception 'not_found'; end if;
  if k.status = 'x' or k.stage > 0 then raise exception 'too_late'; end if;
  if auth.uid() = k.guest then
    -- مجموعة لم تكتمل: كل دفعة تعود لصاحبها، لا إلى محفظة منظم الحجز
    return private.close_booking(k, private.refund_pc(k), p_to_wallet and k.shares = 1, '');
  end if;
  if char_length(trim(p_reason)) = 0 then raise exception 'reason_required'; end if;
  return private.close_booking(k, 100, false, left(p_reason, 200)); -- إلغاء المضيف: المبلغ كاملًا
end $$;

-- مهام مجدولة (pg_cron): expire_holds كل دقيقة، وhunt أول كل ساعة ----------------
create function public.expire_holds() returns int language plpgsql security definer set search_path = '' as $$
declare k public.bookings; c int := 0;
begin
  for k in select * from public.bookings where status = 'hold' and hold_until <= now() for update skip locked loop
    perform private.close_booking(k, 100, false, 'انتهت مهلة الدفع'); c := c + 1;
  end loop;
  return c;
end $$;
-- الأسبق في تحديد السعر يفوز. الحجز يبقى 15 دقيقة حتى يخصم الخادم من البطاقة المحفوظة
create function public.hunt() returns int language plpgsql security definer set search_path = '' as $$
declare t record; c int := 0;
begin
  delete from public.traps where day < private.today();
  for t in select x.*, u.cap from public.traps x join public.units u on u.id = x.unit_id
    where x.day = private.today() and private.is_free(u, x.day, x.day + 1) and private.live_price(u) <= x.target order by x.created_at loop
    begin
      perform private.make_booking(t.user_id, t.unit_id, t.day, t.day + 1, least(2, t.cap), 1, false, false, t.target); c := c + 1;
    exception when raise_exception or exclusion_violation then null; -- سبقه غيره
    end;
  end loop;
  return c;
end $$;
create function public.set_trap(p_unit bigint, p_target int) returns void language plpgsql security definer set search_path = '' as $$
declare u public.units;
begin
  if auth.uid() is null then raise exception 'sign_in'; end if;
  select * into u from public.units where id = p_unit;
  if u.id is null or not private.is_free(u, private.today(), private.today() + 1) then raise exception 'not_available'; end if;
  if p_target < private.night_price(u, private.today()) * .5 or p_target >= private.live_price(u) then raise exception 'bad_target'; end if;
  insert into public.traps (user_id, unit_id, day, target) values (auth.uid(), p_unit, private.today(), p_target)
  on conflict (user_id, unit_id) do update set target = excluded.target, day = excluded.day, created_at = now();
end $$;

-- الإقامة والتأمين -----------------------------------------------------------
create function public.advance(p_id bigint) returns int language plpgsql security definer set search_path = '' as $$
declare k public.bookings; h uuid;
begin
  select * into k from public.bookings where id = p_id for update;
  select host into h from public.units where id = k.unit_id;
  if k.id is null or auth.uid() is null or auth.uid() not in (k.guest, h) then raise exception 'not_found'; end if;
  if k.status <> 'ok' or k.stage > 2 then raise exception 'bad_stage'; end if;
  if k.stage < 2 and auth.uid() <> k.guest then raise exception 'guest_only'; end if;
  if k.stage = 0 and now() < (k.a + make_interval(hours => k.check_in)) at time zone 'Asia/Riyadh' then raise exception 'too_early'; end if;
  if k.stage = 2 and exists (select 1 from public.claims where booking_id = k.id and awarded is null) then raise exception 'open_claim'; end if;
  -- الضيف لا يغلق الرحلة: يغلقها المضيف حتى لا يفوته حق المطالبة
  if k.stage = 2 and auth.uid() <> h then raise exception 'host_only'; end if;
  update public.bookings set stage = stage + 1 where id = k.id;
  return k.stage + 1;
end $$;
create function public.add_photo(p_id bigint, p_room int, p_path text) returns void language plpgsql security definer set search_path = '' as $$
declare k public.bookings;
begin
  select * into k from public.bookings where id = p_id and guest = auth.uid() and status = 'ok' and stage in (1, 2);
  if k.id is null then raise exception 'not_allowed'; end if;
  -- لا استبدال بعد الرفع، والوقت من الخادم
  insert into public.photos (booking_id, phase, room, path) values (k.id, case k.stage when 1 then 'in' else 'out' end, p_room, p_path);
end $$;
create function public.file_claim(p_id bigint, p_room int, p_amount int, p_why text) returns bigint language plpgsql security definer set search_path = '' as $$
declare k public.bookings; c bigint;
begin
  select b.* into k from public.bookings b join public.units u on u.id = b.unit_id where b.id = p_id and u.host = auth.uid() for update of b;
  if k.id is null or k.stage <> 2 then raise exception 'not_allowed'; end if;
  if (select count(*) from public.photos where booking_id = k.id) < 8 then raise exception 'photos_missing'; end if;
  if p_amount > k.deposit then raise exception 'over_deposit'; end if;
  insert into public.claims (booking_id, room, amount, why) values (k.id, p_room, p_amount, p_why) returning id into c;
  insert into public.notes (user_id, kind, booking_id) values (k.guest, 'claim', k.id);
  return c;
end $$;
create function public.rule_claim(p_claim bigint, p_awarded int, p_ruling text) returns void language plpgsql security definer set search_path = '' as $$
declare k public.bookings;
begin
  if not public.is_admin() then raise exception 'admin_only'; end if;
  select b.* into k from public.claims c join public.bookings b on b.id = c.booking_id where c.id = p_claim and c.awarded is null for update of c;
  if k.id is null or p_awarded not between 0 and k.deposit or char_length(trim(p_ruling)) = 0 then raise exception 'bad_ruling'; end if;
  update public.claims set awarded = p_awarded, ruling = p_ruling where id = p_claim;
  insert into public.notes (user_id, kind, booking_id) values (k.guest, 'ruling', k.id), ((select host from public.units where id = k.unit_id), 'ruling', k.id);
  insert into private.log (who, what) values (auth.uid(), 'ruling ' || p_claim || ' ' || p_awarded);
end $$;

-- الوحدات ------------------------------------------------------------------
create function public.set_floor(p_unit bigint, p_floor numeric) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.owns_unit(p_unit) then raise exception 'not_found'; end if;
  insert into private.unit_secrets (unit_id, floor) values (p_unit, p_floor) on conflict (unit_id) do update set floor = excluded.floor;
end $$;
create function public.my_floors() returns table (unit_id bigint, floor numeric) language sql stable security definer set search_path = '' as
$$ select s.unit_id, s.floor from private.unit_secrets s join public.units u on u.id = s.unit_id where u.host = (select auth.uid()) $$;
create function public.set_receiving(p_unit bigint, p_on boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.units set status = case when p_on then 'live' else 'off' end where id = p_unit and host = auth.uid() and status in ('live', 'off');
  if not found then raise exception 'not_found'; end if;
end $$;
-- المرفوضة وقيد المراجعة تُعدل مباشرة، والمنشورة تبقى بترخيصها حتى تعتمد الإدارة التجديد
create function public.submit_licence(p_unit bigint, p_licence text, p_exp date) returns void language plpgsql security definer set search_path = '' as $$
declare u public.units;
begin
  select * into u from public.units where id = p_unit and host = auth.uid() for update;
  if u.id is null then raise exception 'not_found'; end if;
  if p_exp <= private.today() or char_length(trim(p_licence)) = 0 then raise exception 'bad_licence'; end if;
  if u.status in ('no', 'wait') then update public.units set licence = p_licence, licence_exp = p_exp, status = 'wait', why = '' where id = u.id;
  else insert into public.renewals (unit_id, licence, licence_exp) values (u.id, p_licence, p_exp)
    on conflict (unit_id) do update set licence = excluded.licence, licence_exp = excluded.licence_exp, created_at = now(); end if;
end $$;
create function public.review_unit(p_unit bigint, p_ok boolean, p_why text default '') returns void language plpgsql security definer set search_path = '' as $$
declare u public.units;
begin
  if not public.is_admin() then raise exception 'admin_only'; end if;
  select * into u from public.units where id = p_unit for update;
  if u.id is null or (p_ok and u.status <> 'wait') then raise exception 'not_found'; end if;
  if p_ok and u.licence_exp <= private.today() then raise exception 'licence_expired'; end if;
  if not p_ok and char_length(trim(p_why)) = 0 then raise exception 'reason_required'; end if;
  update public.units set status = case when p_ok then 'live' else 'no' end, why = case when p_ok then '' else p_why end where id = u.id;
  insert into public.notes (user_id, kind, unit_id) values (u.host, case when p_ok then 'unit_live' else 'unit_rejected' end, u.id);
  insert into private.log (who, what) values (auth.uid(), 'review ' || u.id || ' ' || p_ok);
end $$;
create function public.review_renewal(p_unit bigint, p_ok boolean) returns void language plpgsql security definer set search_path = '' as $$
declare r public.renewals;
begin
  if not public.is_admin() then raise exception 'admin_only'; end if;
  delete from public.renewals where unit_id = p_unit returning * into r;
  if r.unit_id is null then raise exception 'not_found'; end if;
  if p_ok and r.licence_exp <= private.today() then raise exception 'licence_expired'; end if;
  if p_ok then update public.units set licence = r.licence, licence_exp = r.licence_exp where id = p_unit; end if;
  insert into public.notes (user_id, kind, unit_id) select host, case when p_ok then 'renewal_ok' else 'renewal_no' end, id from public.units where id = p_unit;
end $$;

-- الصلاحيات: كل شيء مغلق، ثم يُفتح ما يلزم فقط --------------------------------------
revoke all on all tables in schema public from public, anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
do $$ declare t text; begin
  foreach t in array array['profiles','config','units','unit_days','renewals','bookings','payments','wallet_moves','traps','photos','claims','messages','reviews','notes']
  loop execute format('alter table public.%I enable row level security', t); end loop;
end $$;
alter table private.admins enable row level security;
alter table private.unit_secrets enable row level security;
alter table private.log enable row level security;

grant select on public.config, public.units, public.unit_days, public.reviews to anon, authenticated;
grant select on public.profiles, public.renewals, public.bookings, public.payments, public.wallet_moves, public.traps, public.photos, public.claims, public.messages, public.notes to authenticated;
grant insert (id, name), update (name) on public.profiles to authenticated;
grant insert (host, name, reg, city, pt, kind, price, wk, clean, deposit, cap, beds, baths, check_in, check_out, pol, amen, about, rules, near, licence, licence_exp) on public.units to authenticated;
grant update (price, wk, clean, deposit, check_in, check_out, pol, amen, about, rules, near) on public.units to authenticated;
grant insert, update, delete on public.unit_days to authenticated;
grant delete on public.traps to authenticated;
grant insert (booking_id, body) on public.messages to authenticated;
grant insert (booking_id, unit_id, stars, body) on public.reviews to authenticated;
grant update (read_at) on public.notes to authenticated;
grant update on public.config to authenticated;

create policy read on public.config for select using (true);
create policy admin_write on public.config for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy own on public.profiles for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
create policy own_insert on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy own_update on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy read on public.units for select using (status = 'live' or host = (select auth.uid()) or (select public.is_admin()));
create policy host_insert on public.units for insert to authenticated with check (host = (select auth.uid()));
create policy host_update on public.units for update to authenticated using (host = (select auth.uid())) with check (host = (select auth.uid()));
create policy read on public.unit_days for select using (true);
create policy host_insert on public.unit_days for insert to authenticated with check (public.owns_unit(unit_id));
create policy host_update on public.unit_days for update to authenticated using (public.owns_unit(unit_id)) with check (public.owns_unit(unit_id));
create policy host_delete on public.unit_days for delete to authenticated using (public.owns_unit(unit_id));
create policy read on public.renewals for select to authenticated using (public.owns_unit(unit_id) or (select public.is_admin()));
create policy read on public.bookings for select to authenticated using (guest = (select auth.uid()) or public.owns_unit(unit_id) or (select public.is_admin()));
create policy read on public.payments for select to authenticated using (public.in_booking(booking_id) or (select public.is_admin()));
create policy read on public.wallet_moves for select to authenticated using (user_id = (select auth.uid()));
create policy read on public.traps for select to authenticated using (user_id = (select auth.uid()));
create policy remove on public.traps for delete to authenticated using (user_id = (select auth.uid()));
create policy read on public.photos for select to authenticated using (public.in_booking(booking_id) or (select public.is_admin()));
create policy read on public.claims for select to authenticated using (public.in_booking(booking_id) or (select public.is_admin()));
create policy read on public.messages for select to authenticated using (public.in_booking(booking_id) or (select public.is_admin()));
create policy send on public.messages for insert to authenticated with check (sender = (select auth.uid()) and public.in_booking(booking_id));
create policy read on public.reviews for select using (true);
create policy add on public.reviews for insert to authenticated with check (exists (select 1 from public.bookings b
  where b.id = booking_id and b.unit_id = reviews.unit_id and b.guest = (select auth.uid()) and b.stage = 3 and b.status = 'ok'));
create policy read on public.notes for select to authenticated using (user_id = (select auth.uid()));
create policy mark_read on public.notes for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- الأيام المشغولة دون كشف صاحب الحجز
create function public.busy_days(p_unit bigint) returns table (a date, b date) language sql stable security definer set search_path = '' as $$
  select k.a, case when k.ext > 0 then k.b + 1 else k.b end from public.bookings k where k.unit_id = p_unit and k.status <> 'x' and k.b >= private.today() $$;
revoke execute on function public.busy_days(bigint) from public;

grant execute on function public.is_admin(), public.owns_unit(bigint), public.in_booking(bigint), public.quote(bigint, date, date, boolean), public.tonight(), public.busy_days(bigint) to anon, authenticated;
grant execute on function public.book(bigint, date, date, int, int, boolean, boolean), public.cancel_booking(bigint, boolean, text), public.set_trap(bigint, int), public.advance(bigint), public.add_photo(bigint, int, text),
  public.file_claim(bigint, int, int, text), public.rule_claim(bigint, int, text), public.set_floor(bigint, numeric), public.my_floors(), public.set_receiving(bigint, boolean), public.submit_licence(bigint, text, date),
  public.review_unit(bigint, boolean, text), public.review_renewal(bigint, boolean) to authenticated;
grant execute on function public.record_payment(bigint, int, numeric, text), public.expire_holds(), public.hunt() to service_role;
