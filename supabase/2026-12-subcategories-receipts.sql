-- ============================================================================
-- Mega Ledger — Dec 2026: sub-categories + receipt reading.
-- Run once in Supabase → SQL Editor → New query. Safe to run again.
-- ============================================================================

-- 1) Sub-categories: a category can sit under another one.
alter table categories add column if not exists parent_id uuid references categories(id) on delete set null;

-- 2) A transaction can keep the photo of its receipt / order screenshot.
alter table transactions add column if not exists receipt_path text;

-- 3) The items read from a receipt.
create table if not exists receipt_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  transaction_id uuid not null references transactions(id) on delete cascade,
  name text not null,
  quantity numeric,
  unit_price numeric,
  amount numeric not null,
  item_group text,
  created_at timestamptz not null default now()
);
create index if not exists receipt_items_tx_idx on receipt_items(transaction_id);
alter table receipt_items enable row level security;
drop policy if exists "owner_select" on receipt_items;
drop policy if exists "owner_insert" on receipt_items;
drop policy if exists "owner_update" on receipt_items;
drop policy if exists "owner_delete" on receipt_items;
create policy "owner_select" on receipt_items for select using (auth.uid() = user_id);
create policy "owner_insert" on receipt_items for insert with check (auth.uid() = user_id);
create policy "owner_update" on receipt_items for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "owner_delete" on receipt_items for delete using (auth.uid() = user_id);

-- 4) Private storage for receipt photos: each user only sees their own folder.
insert into storage.buckets (id, name, public) values ('receipts', 'receipts', false)
on conflict (id) do nothing;
drop policy if exists "receipts_owner_select" on storage.objects;
drop policy if exists "receipts_owner_insert" on storage.objects;
drop policy if exists "receipts_owner_delete" on storage.objects;
create policy "receipts_owner_select" on storage.objects for select
  using (bucket_id = 'receipts' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "receipts_owner_insert" on storage.objects for insert
  with check (bucket_id = 'receipts' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "receipts_owner_delete" on storage.objects for delete
  using (bucket_id = 'receipts' and auth.uid()::text = (storage.foldername(name))[1]);
