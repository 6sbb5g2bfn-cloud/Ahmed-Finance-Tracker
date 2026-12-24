-- A transfer's fee is an expense of its own, tied to its transfer: deleting the transfer deletes the fee too.
-- Safe to run more than once. Nothing already saved changes.
alter table transactions add column if not exists fee_for uuid references transactions(id) on delete cascade;
create index if not exists transactions_fee_for_idx on transactions (fee_for) where fee_for is not null;
