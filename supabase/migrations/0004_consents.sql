-- سجل موافقة المستخدم على سياسة الخصوصية وحفظ بياناته. لا يُعدّل ولا يُحذف منه إلا بحذف الحساب
create table public.consents (
  user_id uuid not null references auth.users on delete cascade,
  ver text not null check (char_length(ver) between 1 and 20),
  at timestamptz not null default now(),
  primary key (user_id, ver)
);
alter table public.consents enable row level security;
revoke all on public.consents from public, anon, authenticated;
grant select on public.consents to authenticated;
create policy consents_own on public.consents for select to authenticated using (user_id = (select auth.uid()));

-- الوقت من الخادم، والموافقة الأولى على كل نسخة هي التي تبقى
create function public.give_consent(p_ver text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  insert into public.consents (user_id, ver) values (auth.uid(), p_ver) on conflict do nothing;
end $$;
revoke execute on function public.give_consent(text) from public, anon;
grant execute on function public.give_consent(text) to authenticated;
