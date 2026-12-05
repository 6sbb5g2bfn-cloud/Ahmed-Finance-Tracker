-- Mega Ledger: regroup Ahmed's categories (Dec 2026). Run once. Safe to run again.
alter table categories add column if not exists exclude_from_spending boolean not null default false;

create or replace function pg_temp.ml_top(u uuid, n text, ic text) returns uuid language plpgsql as $f$
declare r uuid;
begin
  select id into r from categories where user_id = u and name = n and type = 'expense' and parent_id is null limit 1;
  if r is null then insert into categories (user_id, name, type, icon, core) values (u, n, 'expense', ic, false) returning id into r; end if;
  return r;
end $f$;

create or replace function pg_temp.ml_sub(u uuid, p uuid, n text, src uuid default null) returns uuid language plpgsql as $f$
declare r uuid;
begin
  if src is not null and exists (select 1 from categories where id = src and user_id = u) then
    update categories set name = n, parent_id = p where id = src;
    return src;
  end if;
  select id into r from categories where user_id = u and parent_id = p and name = n limit 1;
  if r is null then insert into categories (user_id, name, type, icon, core, parent_id) values (u, n, 'expense', 'MoreHorizontal', false, p) returning id into r; end if;
  return r;
end $f$;

create or replace function pg_temp.ml_merge(u uuid, old uuid, tgt uuid) returns void language plpgsql as $f$
begin
  if old = tgt or not exists (select 1 from categories where id = old and user_id = u) then return; end if;
  update transactions set category_id = tgt where category_id = old and user_id = u;
  update recurring_payments set category_id = tgt where category_id = old and user_id = u;
  update budgets set category_id = tgt where category_id = old and user_id = u;
  update installments set category_id = tgt where category_id = old and user_id = u;
  update categories set parent_id = null where parent_id = old;
  delete from categories where id = old;
end $f$;

do $$
declare
  u uuid := '4c904be6-506c-4548-a753-d715a6cfa210';
  g_home uuid; g_out uuid; g_tr uuid; g_car uuid; g_isr uuid; g_omar uuid; g_cl uuid; g_health uuid;
  g_fam uuid; g_give uuid; g_me uuid; g_travel uuid; g_comm uuid; g_save uuid; g_adj uuid;
  c_groc uuid; c_meat uuid; c_help uuid; c_rest uuid; c_cafe uuid; c_fuel uuid; c_cmaint uuid; c_lic uuid;
  c_omtoys uuid; c_gym uuid; c_mama uuid; c_gifts uuid; c_cairo uuid; c_tamweel uuid; c_elite uuid; c_carbuy uuid;
begin
  update categories set name = 'خروجات وأكل بره' where user_id = u and parent_id is null and type = 'expense' and name = 'أكل وشرب';
  update categories set name = 'أحمد', icon = 'User' where user_id = u and parent_id is null and type = 'expense' and name = 'شغل واشتراكات';
  update categories set name = 'الأهل' where user_id = u and parent_id is null and type = 'expense' and name = 'العيلة';

  g_home := pg_temp.ml_top(u, 'البيت', 'Home');
  g_out := pg_temp.ml_top(u, 'خروجات وأكل بره', 'Utensils');
  g_tr := pg_temp.ml_top(u, 'مواصلات', 'Car');
  g_car := pg_temp.ml_top(u, 'العربية', 'Fuel');
  g_isr := pg_temp.ml_top(u, 'إسراء', 'Heart');
  g_omar := pg_temp.ml_top(u, 'عمر', 'Gift');
  g_cl := pg_temp.ml_top(u, 'لبس', 'Shirt');
  g_health := pg_temp.ml_top(u, 'صحة وعناية', 'Stethoscope');
  g_fam := pg_temp.ml_top(u, 'الأهل', 'Users');
  g_give := pg_temp.ml_top(u, 'عطاء', 'HandHeart');
  g_me := pg_temp.ml_top(u, 'أحمد', 'User');
  g_travel := pg_temp.ml_top(u, 'سفر', 'Plane');
  g_comm := pg_temp.ml_top(u, 'التزامات', 'CreditCard');
  g_save := pg_temp.ml_top(u, 'ادخار واستثمار', 'PiggyBank');
  g_adj := pg_temp.ml_top(u, 'تسويات', 'Repeat');
  update categories set icon = 'Users' where id = g_fam;
  update categories set icon = 'Utensils' where id = g_out;

  -- البيت
  c_groc := pg_temp.ml_sub(u, g_home, 'سوبر ماركت وتموين', '0ecf6347-a8c4-4122-a1f7-23061600aeb7');
  c_meat := pg_temp.ml_sub(u, g_home, 'لحوم وفراخ وسمك');
  perform pg_temp.ml_sub(u, g_home, 'منظفات وأدوات بيت');
  c_help := pg_temp.ml_sub(u, g_home, 'مساعدة وشحن', '5110449d-f256-4437-8373-984d346df569');
  perform pg_temp.ml_sub(u, g_home, 'كهرباء وميه وغاز', 'cb0dd56c-f721-4665-92ba-5be420bc78e2');
  perform pg_temp.ml_sub(u, g_home, 'إنترنت البيت');
  perform pg_temp.ml_sub(u, g_home, 'موبايلات');
  perform pg_temp.ml_sub(u, g_home, 'صيانة البيت');
  perform pg_temp.ml_merge(u, '20661264-4b9c-405c-a115-e4a2dcac3352', c_help);
  -- خروجات وأكل بره
  c_rest := pg_temp.ml_sub(u, g_out, 'مطاعم ودليفري', 'ac296f6a-a877-4fba-9938-a50bdf8cdb13');
  perform pg_temp.ml_merge(u, '10ccf7a6-e0f9-4a4e-b974-8894b1982cf4', c_rest);
  c_cafe := pg_temp.ml_sub(u, g_out, 'قهوة بره');
  perform pg_temp.ml_sub(u, g_out, 'ترفيه', 'aa110122-f2ed-4d25-ac96-c7f88d649144');
  -- مواصلات
  perform pg_temp.ml_sub(u, g_tr, 'تاكسي وأوبر', '2c2b94b4-1728-4c13-94f4-3c242f65056c');
  perform pg_temp.ml_sub(u, g_tr, 'مواصلات عامة', '368cb2e9-8967-4781-bda3-b7a1c6b40c38');
  -- العربية
  c_fuel := pg_temp.ml_sub(u, g_car, 'بنزين', 'ef3d83e2-f343-43ab-82ab-dff6a95d0a11');
  perform pg_temp.ml_merge(u, 'e62186fc-d073-480c-9ae3-45af85bbc14f', c_fuel);
  c_cmaint := pg_temp.ml_sub(u, g_car, 'صيانة العربية');
  c_lic := pg_temp.ml_sub(u, g_car, 'ترخيص ورخصة وتأمين');
  perform pg_temp.ml_sub(u, g_car, 'غسيل وإكسسوارات');
  -- إسراء
  perform pg_temp.ml_sub(u, g_isr, 'مصروف إسراء', '63e5ee23-d4d0-4e25-8a32-35ac0a77776d');
  perform pg_temp.ml_sub(u, g_isr, 'Israa Extra', 'a8c5e50d-5722-4086-8a33-352915baa347');
  -- عمر
  perform pg_temp.ml_sub(u, g_omar, 'عناية وحفاضات', 'f4503aad-5058-4eda-bf76-78b0513b2b70');
  perform pg_temp.ml_sub(u, g_omar, 'أكل ولبن');
  c_omtoys := pg_temp.ml_sub(u, g_omar, 'لعب وتعليم');
  perform pg_temp.ml_sub(u, g_omar, 'Omar Extra');
  -- لبس
  perform pg_temp.ml_sub(u, g_cl, 'لبس أحمد', '130a2319-f91a-479e-9ac3-91935675e87f');
  perform pg_temp.ml_sub(u, g_cl, 'لبس إسراء', '8486b41e-92b3-4e28-ba87-351c5571567d');
  perform pg_temp.ml_sub(u, g_cl, 'لبس عمر', 'bc9acd28-dd06-4800-b284-98e5025c32dc');
  -- صحة وعناية
  perform pg_temp.ml_sub(u, g_health, 'دكاترة وتحاليل', 'cb628a20-36da-405a-a513-c3db471fe072');
  perform pg_temp.ml_sub(u, g_health, 'صيدلية');
  perform pg_temp.ml_sub(u, g_health, 'حلاق وعناية شخصية', 'fa6fa748-9c02-431a-b703-61e22173dd03');
  c_gym := pg_temp.ml_sub(u, g_health, 'جيم ورياضة');
  -- الأهل
  perform pg_temp.ml_sub(u, g_fam, 'بابا', 'fd6c474c-6146-43dd-8826-9eaa887c9dad');
  c_mama := pg_temp.ml_sub(u, g_fam, 'ماما وزياد', '50296f8a-8b3e-4d76-bc12-32d8c364cc85');
  -- عطاء
  perform pg_temp.ml_sub(u, g_give, 'صدقة وزكاة', '7012d6b7-5f42-49d3-9f45-4bda43d0b8ab');
  c_gifts := pg_temp.ml_sub(u, g_give, 'نقوط وهدايا', 'ae17e913-dcf9-4085-9d87-9833c661996e');
  -- أحمد
  perform pg_temp.ml_sub(u, g_me, 'مستلزمات الشغل', 'eeb395d6-7df9-4d62-b4da-a3fdfb7c43ca');
  perform pg_temp.ml_sub(u, g_me, 'اشتراكات', '9caa5bcd-fa1d-4a5a-8343-b5cbecac5985');
  perform pg_temp.ml_sub(u, g_me, 'قهوة', 'e186f0d2-549f-47b4-88d2-7b66d18df154');
  perform pg_temp.ml_sub(u, g_me, 'Ahmed Extra');
  -- سفر
  perform pg_temp.ml_sub(u, g_travel, 'عمرة 2026', '8a00586d-562e-4cfd-bacd-8d7a3ccea07d');
  perform pg_temp.ml_sub(u, g_travel, 'مصيف ساتايا 26', '803c1774-3b93-41db-aad1-640bc6622b18');
  c_cairo := pg_temp.ml_sub(u, g_travel, 'سفرية القاهرة', 'db3a800d-96cc-41e0-b583-53971487c217');
  -- التزامات
  perform pg_temp.ml_sub(u, g_comm, 'إيجار الشقة', 'cd9d2a9a-2b7b-42d1-ada0-cd7482dc42bf');
  c_tamweel := pg_temp.ml_sub(u, g_comm, 'التمويل', 'b1ced662-fa66-4857-ba90-508ff96150eb');
  -- ادخار واستثمار (not counted as spending)
  perform pg_temp.ml_sub(u, g_save, 'جمعيات', '7c7f3041-a2cf-44e4-a740-e83a7653eb97');
  perform pg_temp.ml_sub(u, g_save, 'استثمار', '5c92a5d4-8391-4694-8b1a-1af8770727d3');
  c_elite := pg_temp.ml_sub(u, g_save, 'قسط إيليت', 'd5ea66fd-068b-4cae-a0aa-64118d9dbc4b');
  perform pg_temp.ml_sub(u, g_save, 'قسط برج العرب', 'fb8a4ff0-2318-47f8-b1a9-fcbae54c5e56');
  c_carbuy := pg_temp.ml_sub(u, g_save, 'شراء العربية', 'fe0e88af-414a-41e0-9df4-12131a7be7b5');
  -- تسويات (not counted as spending)
  perform pg_temp.ml_sub(u, g_adj, 'فروق عملة وتسويات', '1bfa77f9-e4a6-461c-8cb3-b435676657c4');

  update categories set exclude_from_spending = (id in (g_save, g_adj)) where user_id = u and parent_id is null and type = 'expense';
  update categories set exclude_from_spending = true where id in ('344f9b49-86bd-4311-ac38-984412a128d2', '711cf670-c0ef-4e88-976b-ab84584299be');

  -- recurring payments
  update recurring_payments set category_id = c_gym where id = '775a5a6e-7032-4882-b76a-d496f7076972';
  update recurring_payments set category_id = c_elite where id = 'ee4164e4-b33c-4537-9274-446f8d4f2014';
  update recurring_payments set category_id = c_tamweel where id = 'c6f83024-7880-4876-bcbb-15c38595323b';

  -- old transactions, re-filed by their notes
  update transactions set category_id = c_gym where id = 'fd655091-8da4-497d-9d3c-55e88c60364e';
  update transactions set category_id = c_cafe where id in ('cb0cd632-22a1-45b1-aa8c-200bc291966c','13ca132b-5062-4eec-9383-764ab4327079','69a73d24-5cd3-44ec-a885-1a53ae6782cf','9c3fe366-ea0d-483b-83d0-772b9290067c','764df08e-8893-47af-a8a3-7fb43ab14f4a','d6718625-8936-47bd-b37b-76003945aa42','702f9fcd-c674-4ead-a974-b1d7e9024a63','44445272-381d-478d-a5d1-3e0a3a09fe2f');
  update transactions set category_id = c_rest where id in ('57be4fa4-19e1-4567-94e6-6a4034880c4e','496d3da8-d5ff-4128-95ea-50e53a3c8855','d44c6818-5493-48c6-9cbb-30ed7e42672a','43a9bc5e-b8c0-469c-9879-4b8db1ac3238','bb690ead-b46d-4107-8bcb-69f47b507af2','4c4861da-dec7-45ad-97fd-30d3b1279fdc','6d3a10b9-9646-4183-96cf-3c76dc05db38');
  update transactions set category_id = c_groc where id in ('2eb1b24b-16b5-4197-a656-f313f2a1e84f','56d9effd-d856-4c25-9252-420924740a20');
  update transactions set category_id = c_meat where id = 'f49f6ad4-6073-450f-9350-50bcb1eb2e1a';
  update transactions set category_id = c_omtoys where id in ('10d3a547-90cd-4f30-ad2f-a55a2fc9e6de','b36d2efc-f15f-4fd7-9bc2-5be41161d081');
  update transactions set category_id = g_me where id in ('ceaeb4b1-fcc5-49f2-b729-a231d05d9897','35640d7e-c33e-47d2-8ca2-19e71908b61d');
  update transactions set category_id = c_cairo where id = '42fce619-0916-46b8-b50b-76b4a228701d';
  update transactions set category_id = c_gifts where id = '760dff59-2f96-4873-8c21-e6dcc3c384c0';
  update transactions set category_id = c_mama where id = 'd6130ec6-c2fe-42c8-be84-e62cace4a240';
  -- ندى (أخت أحمد) → الأهل
  update transactions set category_id = g_fam where id in ('b5fe0fc7-ab62-440e-9583-c2c4e9a59840','cdc70587-79b3-43d0-9e7d-0e7967db42b6','f6c5a6b8-0e50-470d-8a98-148397b353f8');
  -- the car: only the purchase stays in "شراء العربية"; the rest is car spending
  update transactions set category_id = g_car where category_id = c_carbuy and id not in ('54252a43-e117-4914-b796-904220b2a7b5','d66992cf-116d-46ef-a79c-cd53897356d2');
  update transactions set category_id = c_cmaint where id in ('feb5607a-f900-4b65-b9ef-c63d3688bc28','45928349-6be7-4156-9249-0205843b19d0','c24d34a5-37e4-41c0-9e1f-80e412697195','615246c8-45b0-44ff-905f-ea651c8f819d');
  update transactions set category_id = c_lic where id in ('3a2c1eee-7f88-4711-95f3-b2e8000d87fc','bb7955b4-8d78-43e8-b69a-8fdb36c636b2','6fdaba0f-d4a3-43b8-94c4-2627072af74f','b383d3d2-28f1-4bac-82e4-2c2036bdff0a','4c40215c-432f-49ec-8841-9cf12692e409','2444a5c9-c21d-40f8-b2a8-99a8a3220bda','201f506f-0051-4c7d-91fc-c2216db8c839','984ff0a3-3baf-4f7b-84d9-736fc6965262','0f9584cd-9ecc-4422-8c3e-a2ae00112554','260d34d3-1016-4bd7-bb8e-01ed9d81bd25','505a6a7f-f3b6-46d9-980f-da54928dc6db','154770ae-2c78-4936-95ef-4a16122e50fe','de0974b5-5640-40fe-a493-b249f9e1ff27','fbb10058-015a-43be-8bba-93909af89440');
  -- old mixed "Food" → restaurants & delivery; then gone
  perform pg_temp.ml_merge(u, 'e61447a3-a892-410b-8bf6-5132118ff648', c_rest);
  -- not needed any more
  perform pg_temp.ml_merge(u, '499e199c-f276-40ec-8e79-c5710146deff', g_home);
  delete from categories where id = 'd2d9b08d-a202-4665-8831-69f8f1adb6e7'
    and not exists (select 1 from transactions where category_id = 'd2d9b08d-a202-4665-8831-69f8f1adb6e7')
    and not exists (select 1 from recurring_payments where category_id = 'd2d9b08d-a202-4665-8831-69f8f1adb6e7');
  update categories set name = 'أخرى' where id = 'acf19ecf-a4ff-48ae-8b93-664a55b78702';
end $$;

-- result
select p.name as "group", string_agg(c.name, ' · ' order by c.name) as categories, bool_or(p.exclude_from_spending) as not_spending
from categories c join categories p on p.id = c.parent_id
group by p.name order by p.name;
