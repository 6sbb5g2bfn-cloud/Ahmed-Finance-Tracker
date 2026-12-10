-- Small per-user settings (card billing cycles, tour, achievements) and the
-- personal key used by the iPhone Shortcut that logs bank SMS.
alter table user_settings add column if not exists extras jsonb;
alter table user_settings add column if not exists api_token text;
create unique index if not exists user_settings_api_token_key on user_settings (api_token) where api_token is not null;
