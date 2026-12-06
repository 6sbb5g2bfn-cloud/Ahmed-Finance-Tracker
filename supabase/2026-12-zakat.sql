-- Zakat page settings (one JSON per user)
alter table user_settings add column if not exists zakat jsonb;
