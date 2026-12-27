-- MENUKAR schema for any Postgres (Neon free plan is enough).
-- db/setup.mjs runs this on every deploy, so every statement must be safe to repeat.

create table if not exists users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique check (email = lower(email) and char_length(email) <= 254),
  password_hash text not null,
  created_at    timestamptz not null default now()
);

-- only a hash of the session token is stored, so a leaked table cannot sign anyone in
create table if not exists sessions (
  token_hash text primary key,
  user_id    uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null
);

-- failed sign-ins, used to slow down password guessing
create table if not exists login_failures (
  email text not null,
  at    timestamptz not null default now()
);
create index if not exists idx_login_failures on login_failures(email, at);
create index if not exists idx_sessions_user on sessions(user_id);

-- one-time links for people who forgot their password; again only a hash is kept
create table if not exists password_resets (
  token_hash text primary key,
  user_id    uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists idx_resets_user on password_resets(user_id);

-- counts sign-ups and reset requests per visitor, to stop floods
create table if not exists hits (
  key text not null,
  at  timestamptz not null default now()
);
create index if not exists idx_hits on hits(key, at);

-- ---------- tables ----------

-- an account is the billing/brand root: one independent restaurant,
-- or one hotel that owns several outlets underneath it
create table if not exists accounts (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 1 and 80),
  kind         text not null default 'restaurant' check (kind in ('restaurant','hotel')),
  is_suspended boolean not null default false,
  created_at   timestamptz not null default now()
);

-- who can act on an account, and how much they can do
create table if not exists memberships (
  account_id  uuid not null references accounts(id) on delete cascade,
  user_id     uuid not null references users(id) on delete cascade,
  role        text not null default 'owner' check (role in ('owner','manager','staff')),
  created_at  timestamptz not null default now(),
  primary key (account_id, user_id)
);

-- platform team, not tenant staff — grants access to /admin
create table if not exists platform_admins (
  user_id    uuid primary key references users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists restaurants (
  id          uuid primary key default gen_random_uuid(),
  account_id  uuid not null references accounts(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  slug        text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  tagline     text check (char_length(tagline) <= 120),
  address     text check (char_length(address) <= 200),
  phone       text check (char_length(phone) <= 20),
  template    text not null default 'tiffin' check (template in ('tiffin','slate')),
  is_open     boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists categories (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 60),
  note          text check (char_length(note) <= 60),
  position      int  not null default 0,
  created_at    timestamptz not null default now()
);

create table if not exists items (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  category_id   uuid not null references categories(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 80),
  description   text check (char_length(description) <= 160),
  -- price stored in paise: integer maths, no floating point money bugs
  price_paise   int  not null check (price_paise >= 0 and price_paise <= 10000000),
  is_veg        boolean not null default true,
  is_available  boolean not null default true,
  position      int  not null default 0,
  created_at    timestamptz not null default now()
);

create table if not exists banners (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 60),
  subtitle      text check (char_length(subtitle) <= 120),
  style         text not null default 'a' check (style in ('a','b','c')),
  is_active     boolean not null default true,
  position      int  not null default 0,
  created_at    timestamptz not null default now()
);

-- lightweight scan counter; one row per restaurant per day
create table if not exists scans (
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  day           date not null default current_date,
  count         int  not null default 0,
  primary key (restaurant_id, day)
);

create index if not exists idx_items_restaurant   on items(restaurant_id);
create index if not exists idx_items_category     on items(category_id);
create index if not exists idx_categories_rest    on categories(restaurant_id);
create index if not exists idx_banners_rest       on banners(restaurant_id);
create index if not exists idx_restaurants_slug   on restaurants(slug);
create index if not exists idx_restaurants_acct   on restaurants(account_id);
create index if not exists idx_memberships_user   on memberships(user_id);

create or replace function touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_restaurants_touch on restaurants;
create trigger trg_restaurants_touch
  before update on restaurants
  for each row execute function touch_updated_at();
