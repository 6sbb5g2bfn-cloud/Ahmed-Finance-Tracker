-- 1) Part of an order can be on someone's tab: the item carries who owes you for it,
--    and the debt remembers which purchase it came from.
-- 2) Someone who shares an account can let the other person fix a payment's category.
--    Off until the owner turns it on; only the category can change, and only to one of the owner's own.
-- Safe to run more than once.

alter table receipt_items add column if not exists owed_by text;
alter table debts add column if not exists transaction_id uuid references transactions(id) on delete set null;
create index if not exists debts_transaction_id_idx on debts (transaction_id) where transaction_id is not null;

alter table account_shares add column if not exists can_fix boolean not null default false;

create or replace function fix_shared_category(p_tx uuid, p_category uuid)
returns void language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  select t.user_id into o from transactions t
    join account_shares s on s.account_id = t.account_id and s.owner_id = t.user_id
   where t.id = p_tx and t.type = 'expense' and s.viewer_id = auth.uid() and s.can_fix;
  if o is null then raise exception 'Changing categories on this account isn''t turned on by its owner'; end if;
  if not exists (select 1 from categories c where c.id = p_category and c.user_id = o and c.type in ('expense', 'both')) then
    raise exception 'That category isn''t one of theirs';
  end if;
  update transactions set category_id = p_category where id = p_tx and user_id = o;
end $$;
revoke all on function fix_shared_category(uuid, uuid) from public, anon;
grant execute on function fix_shared_category(uuid, uuid) to authenticated;
