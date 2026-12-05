-- Each receipt item can have its own category (purchase split across categories).
alter table receipt_items add column if not exists category_id uuid references categories(id) on delete set null;

-- Ahmed: money handed to Israa for the house (she breaks it down in her own account).
insert into categories (user_id, name, type, icon, core)
select '4c904be6-506c-4548-a753-d715a6cfa210', 'فلوس البيت مع إسراء', 'expense', 'Wallet', false
where not exists (
  select 1 from categories where user_id = '4c904be6-506c-4548-a753-d715a6cfa210' and name = 'فلوس البيت مع إسراء'
);
