-- ============================================================================
-- Optional, one time: put existing categories into the groups agreed in Dec 2026.
-- Run AFTER 2026-12-subcategories-receipts.sql. Matches by category name, only
-- moves categories that aren't grouped yet, and never creates a group twice.
-- Categories not listed here (Entertainment, Other, General Delivery, …) stay
-- as they are — group them later from Settings → Categories.
-- ============================================================================
create temp table if not exists cat_map (parent text, icon text, child text);
truncate cat_map;
insert into cat_map (parent, icon, child) values
  ('البيت', 'Home', 'مصاريف البيت'),
  ('البيت', 'Home', 'Housekeeping'),
  ('البيت', 'Home', 'Bills'),
  ('البيت', 'Home', 'ايجار الشقة'),
  ('البيت', 'Home', 'Housing'),
  ('أكل وشرب', 'Utensils', 'Food'),
  ('أكل وشرب', 'Utensils', 'Coffee'),
  ('أكل وشرب', 'Utensils', 'Food Delivery'),
  ('أكل وشرب', 'Utensils', 'Restaurants'),
  ('مواصلات', 'Car', 'Transportation'),
  ('مواصلات', 'Car', 'Fuel'),
  ('مواصلات', 'Car', 'Taxi'),
  ('مواصلات', 'Car', 'دوس بنزين'),
  ('مواصلات', 'Car', 'Car'),
  ('العيلة', 'Users', 'مصروف إسراء'),
  ('العيلة', 'Users', 'Israa Extra'),
  ('العيلة', 'Users', 'Omar Body Care'),
  ('العيلة', 'Users', 'Baba'),
  ('لبس', 'Shirt', 'Ahmed’s clothes'),
  ('لبس', 'Shirt', 'Israa’s Clothes'),
  ('لبس', 'Shirt', 'Omar’s Clothes'),
  ('صحة وعناية', 'Stethoscope', 'Healthcare'),
  ('صحة وعناية', 'Stethoscope', 'Barber ✂️'),
  ('عطاء', 'HandHeart', 'Sadaqa'),
  ('عطاء', 'HandHeart', 'Noqoot'),
  ('شغل واشتراكات', 'Briefcase', 'Subscriptions'),
  ('شغل واشتراكات', 'Briefcase', 'طلبات للشغل'),
  ('سفر', 'Plane', 'Umrah 2026'),
  ('سفر', 'Plane', 'Summer 26 - Sataya'),
  ('سفر', 'Plane', 'سفرية القاهرة'),
  ('سفر', 'Plane', 'Umrah Mama - Zeyad'),
  ('التزامات', 'CreditCard', 'Elite Home'),
  ('التزامات', 'CreditCard', 'Borg Elarab'),
  ('التزامات', 'CreditCard', 'Expenses - Credit 💳'),
  ('ادخار واستثمار', 'PiggyBank', 'Money loops'),
  ('ادخار واستثمار', 'PiggyBank', 'Investment');

-- 1) create each group once per user who has at least one of its categories
insert into categories (user_id, name, type, icon, core)
select distinct c.user_id, m.parent, 'expense', m.icon, false
from cat_map m
join categories c on c.name = m.child and c.type = 'expense'
where not exists (
  select 1 from categories p where p.user_id = c.user_id and p.name = m.parent and p.type = 'expense'
);

-- 2) put each listed category under its group
update categories ch
set parent_id = p.id
from cat_map m
join categories p on p.name = m.parent and p.type = 'expense'
where ch.name = m.child and ch.type = 'expense'
  and p.user_id = ch.user_id and ch.parent_id is null and p.id <> ch.id;

drop table cat_map;

-- what got grouped (for a quick look)
select p.name as "group", string_agg(c.name, ' · ' order by c.name) as categories
from categories c join categories p on p.id = c.parent_id
group by p.name order by p.name;
