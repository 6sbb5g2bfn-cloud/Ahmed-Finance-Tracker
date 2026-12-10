-- Shared accounts (Dec 2026): someone (Israa) lets someone else (Ahmed) SEE
-- chosen accounts of hers — their balance, every payment on them and her
-- categories. Read-only: nothing here lets the viewer change anything.
-- Run once in Supabase → SQL editor.

create table if not exists account_shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references accounts(id) on delete cascade,
  viewer_id uuid not null references auth.users(id) on delete cascade,
  owner_name text,
  viewer_email text,
  created_at timestamptz not null default now(),
  unique (account_id, viewer_id)
);
alter table account_shares enable row level security;

drop policy if exists "share_owner_all" on account_shares;
drop policy if exists "share_viewer_select" on account_shares;
create policy "share_owner_all" on account_shares for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "share_viewer_select" on account_shares for select using (auth.uid() = viewer_id);

-- the viewer may read the shared account, payments on it, and the owner's category names
drop policy if exists "shared_select" on accounts;
drop policy if exists "shared_select" on transactions;
drop policy if exists "shared_select" on categories;
create policy "shared_select" on accounts for select using (
  exists (select 1 from account_shares s where s.account_id = accounts.id and s.viewer_id = auth.uid()));
create policy "shared_select" on transactions for select using (
  exists (select 1 from account_shares s where s.viewer_id = auth.uid()
          and (s.account_id = transactions.account_id or s.account_id = transactions.to_account_id)));
create policy "shared_select" on categories for select using (
  exists (select 1 from account_shares s where s.viewer_id = auth.uid() and s.owner_id = categories.user_id));

-- share by email (finds the other person's account without exposing anyone's email list)
create or replace function share_account_with(p_account uuid, p_email text, p_name text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid; sid uuid;
begin
  if not exists (select 1 from accounts where id = p_account and user_id = auth.uid()) then
    raise exception 'That account is not yours';
  end if;
  select id into v from auth.users where lower(email) = lower(trim(p_email));
  if v is null then raise exception 'No Mega Ledger account uses that email'; end if;
  if v = auth.uid() then raise exception 'That is your own email'; end if;
  insert into account_shares (owner_id, account_id, viewer_id, owner_name, viewer_email)
  values (auth.uid(), p_account, v, p_name, lower(trim(p_email)))
  on conflict (account_id, viewer_id) do update set owner_name = excluded.owner_name
  returning id into sid;
  return sid;
end $$;
revoke all on function share_account_with(uuid, text, text) from public;
grant execute on function share_account_with(uuid, text, text) to authenticated;

-- (part 2) the viewer can put money INTO a shared account — e.g. Ahmed sends
-- the home money. It lands on Israa's side as money in, dated and noted.
create or replace function send_to_shared(p_account uuid, p_amount numeric, p_date date, p_note text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare o uuid; tid uuid;
begin
  select s.owner_id into o from account_shares s where s.account_id = p_account and s.viewer_id = auth.uid();
  if o is null then raise exception 'That account is not shared with you'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Amount must be more than 0'; end if;
  insert into transactions (user_id, type, amount, category_id, account_id, date, notes)
  values (o, 'income', p_amount, null, p_account, coalesce(p_date, current_date), coalesce(nullif(trim(p_note), ''), 'Home money'))
  returning id into tid;
  return tid;
end $$;
revoke all on function send_to_shared(uuid, numeric, date, text) from public;
grant execute on function send_to_shared(uuid, numeric, date, text) to authenticated;
