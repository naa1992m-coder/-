-- الحماية على الخادم: تشفير بيانات الصرف، وسجل لا يُعدّل، وحد للمحاولات، وحارس للمحادثات.
create extension if not exists pgcrypto with schema extensions;

-- المفتاح: يُحفظ في Supabase Vault باسم maqeel_payout، ولا يُكتب في الترحيل ولا في الكود.
-- select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'maqeel_payout');
create function private.payout_key() returns text language plpgsql stable security definer set search_path = '' as $$
declare k text;
begin
  select decrypted_secret into k from vault.decrypted_secrets where name = 'maqeel_payout';
  if k is null or char_length(k) < 32 then raise exception 'payout_key_missing'; end if;
  return k;
end $$;

-- سجل متسلسل: كل سطر يحمل بصمة ما قبله، فأي تعديل أو حذف ينكشف
create table private.audit (
  id bigint primary key, at timestamptz not null default clock_timestamp(), who uuid, what text not null check (char_length(what) between 1 and 300), prev text not null, hash text not null);
alter table private.audit enable row level security;
create function private.audit_hash(p_id bigint, p_at timestamptz, p_who uuid, p_what text, p_prev text) returns text language sql immutable set search_path = '' as
$$ select encode(extensions.digest(concat_ws('|', p_id, extract(epoch from p_at), coalesce(p_who::text, '-'), p_what, p_prev), 'sha256'), 'hex') $$;
create function private.audit(p_what text) returns void language plpgsql security definer set search_path = '' as $$
declare l private.audit; i bigint; t timestamptz := clock_timestamp();
begin
  perform pg_advisory_xact_lock(74201);
  select * into l from private.audit order by id desc limit 1;
  i := coalesce(l.id, 0) + 1;
  insert into private.audit values (i, t, auth.uid(), left(p_what, 300), coalesce(l.hash, ''), private.audit_hash(i, t, auth.uid(), left(p_what, 300), coalesce(l.hash, '')));
end $$;
create function private.no_change() returns trigger language plpgsql set search_path = '' as $$ begin raise exception 'append_only'; end $$;
create trigger audit_fixed before update or delete on private.audit for each row execute function private.no_change();
create trigger audit_kept before truncate on private.audit for each statement execute function private.no_change();
create trigger log_fixed before update or delete on private.log for each row execute function private.no_change();
create trigger log_kept before truncate on private.log for each statement execute function private.no_change();
-- يعيد رقم أول سطر مكسور، أو فراغًا إذا كان السجل سليمًا
create function public.audit_check() returns bigint language plpgsql stable security definer set search_path = '' as $$
declare r private.audit; p text := ''; n bigint := 0;
begin
  if not public.is_admin() then raise exception 'admin_only'; end if;
  for r in select * from private.audit order by id loop
    n := n + 1;
    if r.id <> n or r.prev <> p or r.hash <> private.audit_hash(r.id, r.at, r.who, r.what, r.prev) then return n; end if;
    p := r.hash;
  end loop;
  return null;
end $$;

-- حد المحاولات لكل مستخدم وعملية
create table private.rate (who uuid not null, what text not null, win timestamptz not null, n int not null, primary key (who, what));
alter table private.rate enable row level security;
create function private.limit_rate(p_what text, p_max int, p_every interval) returns void language plpgsql security definer set search_path = '' as $$
declare c int;
begin
  if auth.uid() is null then return; end if; -- مهام الخادم
  insert into private.rate values (auth.uid(), p_what, now(), 1)
  on conflict (who, what) do update set n = case when private.rate.win < now() - p_every then 1 else private.rate.n + 1 end,
    win = case when private.rate.win < now() - p_every then now() else private.rate.win end
  returning n into c;
  if c > p_max then raise exception 'too_many'; end if;
end $$;
create function private.rate_booking() returns trigger language plpgsql security definer set search_path = '' as $$ begin perform private.limit_rate('book', 10, '1 hour'); return new; end $$;
create trigger rate_booking before insert on public.bookings for each row execute function private.rate_booking();

-- حارس المحادثات: يحجب رقم الحساب دائمًا، ورقم الجوال قبل تأكيد الحجز
create table private.flags (id bigint generated always as identity primary key, booking_id bigint not null references public.bookings, sender uuid not null, why text not null, created_at timestamptz not null default now(), done_at timestamptz);
alter table private.flags enable row level security;
create function private.guard_message() returns trigger language plpgsql security definer set search_path = '' as $$
declare t text := translate(new.body, '٠١٢٣٤٥٦٧٨٩', '0123456789'); w text[] := '{}'; ok boolean;
begin
  perform private.limit_rate('message', 30, '1 minute');
  if t ~* '\mSA[ -]?(\d[ -]?){22}' then
    w := w || 'iban'::text; t := regexp_replace(t, '\mSA[ -]?(\d[ -]?){22}', '(رقم حساب محجوب)', 'gi'); new.body := left(t, 400); end if;
  select status = 'ok' into ok from public.bookings where id = new.booking_id;
  if not coalesce(ok, false) and t ~ '((\+|00)?9665|05)[0-9 -]{8,}' then
    w := w || 'phone'::text; new.body := left(regexp_replace(t, '((\+|00)?9665|05)[0-9 -]{8,}', '(رقم محجوب)', 'g'), 400); end if;
  if t ~* '(خارج التطبيق|حوال[ةه] بنكي[ةه]|تحويل مباشر|stc ?pay|بدون عمول[ةه])' then w := w || 'offsite'::text; end if;
  if cardinality(w) > 0 then insert into private.flags (booking_id, sender, why) values (new.booking_id, new.sender, array_to_string(w, ',')); end if;
  return new;
end $$;
create trigger guard_message before insert on public.messages for each row execute function private.guard_message();
create function public.flagged() returns table (id bigint, booking_id bigint, sender uuid, why text, created_at timestamptz) language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin_only'; end if;
  return query select f.id, f.booking_id, f.sender, f.why, f.created_at from private.flags f where f.done_at is null order by f.id desc limit 200;
end $$;

-- الآيبان: يُحفظ مشفرًا، ويرى صاحبه آخر أربعة أرقام، ولا يُكشف كاملًا إلا للصرف وبسطر في السجل
create table private.payouts (user_id uuid primary key references auth.users on delete cascade, iban bytea not null, last4 text not null, holder bytea not null, updated_at timestamptz not null default now(), ready_at timestamptz not null);
alter table private.payouts enable row level security;
create function private.iban_ok(v text) returns boolean language plpgsql immutable set search_path = '' as $$
declare r int := 0; c text;
begin
  if v !~ '^SA\d{22}$' then return false; end if;
  foreach c in array regexp_split_to_array(substr(v, 5) || '2810' || substr(v, 3, 2), '') loop r := (r * 10 + c::int) % 97; end loop;
  return r = 1;
end $$;
create function public.set_payout(p_iban text, p_holder text) returns text language plpgsql security definer set search_path = '' as $$
declare v text := upper(regexp_replace(p_iban, '[\s-]', '', 'g')); k text := private.payout_key(); old boolean;
begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  perform private.limit_rate('payout', 5, '1 day');
  if not private.iban_ok(v) then raise exception 'bad_iban'; end if;
  if char_length(trim(p_holder)) not between 2 and 80 then raise exception 'bad_name'; end if;
  select true into old from private.payouts where user_id = auth.uid();
  -- تغيير الحساب يوقف الصرف 48 ساعة، حتى يلحق صاحبه إذا سُرق حسابه
  insert into private.payouts values (auth.uid(), extensions.pgp_sym_encrypt(v, k, 'cipher-algo=aes256'), right(v, 4), extensions.pgp_sym_encrypt(trim(p_holder), k, 'cipher-algo=aes256'), now(), now())
  on conflict (user_id) do update set iban = excluded.iban, last4 = excluded.last4, holder = excluded.holder, updated_at = now(), ready_at = now() + interval '48 hours';
  perform private.audit(case when old then 'payout changed' else 'payout added' end);
  return right(v, 4);
end $$;
create function public.my_payout() returns table (last4 text, ready_at timestamptz) language sql stable security definer set search_path = '' as
$$ select last4, ready_at from private.payouts where user_id = (select auth.uid()) $$;
create function public.reveal_payout(p_user uuid, p_why text) returns table (iban text, holder text) language plpgsql security definer set search_path = '' as $$
declare k text;
begin
  if not public.is_admin() then raise exception 'admin_only'; end if;
  if char_length(trim(coalesce(p_why, ''))) < 5 then raise exception 'reason_required'; end if;
  if not exists (select 1 from private.payouts p where p.user_id = p_user and p.ready_at <= now()) then raise exception 'not_ready'; end if;
  k := private.payout_key();
  perform private.audit('payout read ' || p_user || ': ' || trim(p_why));
  return query select extensions.pgp_sym_decrypt(p.iban, k), extensions.pgp_sym_decrypt(p.holder, k) from private.payouts p where p.user_id = p_user;
end $$;

-- كل تغيير في صلاحيات الإدارة والإعدادات والأسعار العامة يدخل السجل
create function private.audit_row() returns trigger language plpgsql security definer set search_path = '' as $$
begin perform private.audit(tg_table_schema || '.' || tg_table_name || ' ' || lower(tg_op)); return coalesce(new, old); end $$;
create trigger audit_admins after insert or update or delete on private.admins for each row execute function private.audit_row();
create trigger audit_config after update on public.config for each row execute function private.audit_row();
create trigger audit_settings after insert or update on public.app_settings for each row execute function private.audit_row();

-- الدوال الجديدة مغلقة، ثم يُفتح المطلوب فقط
revoke execute on all functions in schema private from public, anon, authenticated;
revoke all on all tables in schema private from public, anon, authenticated;
revoke execute on function public.audit_check(), public.flagged(), public.set_payout(text, text), public.my_payout(), public.reveal_payout(uuid, text) from public, anon;
grant execute on function public.audit_check(), public.flagged(), public.set_payout(text, text), public.my_payout(), public.reveal_payout(uuid, text) to authenticated;
