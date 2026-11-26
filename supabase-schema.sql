create table if not exists public.drop_posts (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    body text not null,
    drop_type text not null default 'post',
    media_url text,
    media_type text,
    likes integer not null default 0,
    created_at timestamptz not null default now()
);

alter table public.drop_posts add column if not exists drop_type text not null default 'post';
alter table public.drop_posts add column if not exists created_by uuid references auth.users(id);
create table if not exists public.drop_publishers (
    user_id uuid primary key references auth.users(id) on delete cascade,
    created_at timestamptz not null default now()
);

alter table public.drop_publishers enable row level security;

create or replace function public.is_drop_publisher()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
    select exists (select 1 from public.drop_publishers where user_id = auth.uid());
$$;

grant execute on function public.is_drop_publisher() to authenticated;

drop policy if exists "Anyone can post drope" on public.drop_posts;
drop policy if exists "Approved publishers can publish drops" on public.drop_posts;
drop policy if exists "Approved publishers must publish drops" on public.drop_posts;
create policy "Approved publishers can publish drops" on public.drop_posts
    for insert to authenticated
    with check (auth.uid() = created_by and public.is_drop_publisher());
create policy "Approved publishers must publish drops" on public.drop_posts
    as restrictive for insert to anon, authenticated
    with check (auth.uid() = created_by and public.is_drop_publisher());
revoke insert on public.drop_posts from public, anon, authenticated;
grant insert on public.drop_posts to authenticated;
drop policy if exists "Approved publishers can remove drops" on public.drop_posts;
create policy "Approved publishers can remove drops" on public.drop_posts
    for delete to authenticated
    using (auth.uid() = created_by and public.is_drop_publisher());

do $$
begin
    if not exists (
        select 1 from pg_constraint
        where conname = 'drop_posts_drop_type_check'
          and conrelid = 'public.drop_posts'::regclass
    ) then
        alter table public.drop_posts add constraint drop_posts_drop_type_check
            check (drop_type in ('clothing', 'post'));
    end if;
end $$;

create table if not exists public.drop_replies (
    id uuid primary key default gen_random_uuid(),
    post_id uuid not null references public.drop_posts(id) on delete cascade,
    name text not null,
    body text not null,
    created_at timestamptz not null default now()
);

alter table public.drop_posts enable row level security;
alter table public.drop_replies enable row level security;

drop policy if exists "Anyone can view drops" on public.drop_posts;
create policy "Anyone can view drops" on public.drop_posts for select using (true);
drop policy if exists "Anyone can post drope" on public.drop_posts;
drop policy if exists "Anyone can post drops" on public.drop_posts;

create table if not exists public.drop_subscriptions (
    user_id uuid primary key references auth.users(id) on delete cascade,
    email text not null,
    clothing_drops boolean not null default true,
    post_drops boolean not null default true,
    updated_at timestamptz not null default now()
);

alter table public.drop_subscriptions enable row level security;

drop policy if exists "Buyers can view their drop preferences" on public.drop_subscriptions;
create policy "Buyers can view their drop preferences" on public.drop_subscriptions
    for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Buyers can save their drop preferences" on public.drop_subscriptions;
create policy "Buyers can save their drop preferences" on public.drop_subscriptions
    for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Buyers can update their drop preferences" on public.drop_subscriptions;
create policy "Buyers can update their drop preferences" on public.drop_subscriptions
    for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Buyers can remove their drop preferences" on public.drop_subscriptions;
create policy "Buyers can remove their drop preferences" on public.drop_subscriptions
    for delete to authenticated using (auth.uid() = user_id);


create or replace function public.increment_drop_like(post_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
    update drop_posts set likes = likes + 1 where id = post_id;
$$;

grant execute on function public.increment_drop_like(uuid) to anon;

insert into storage.buckets (id, name, public)
values ('drop-media', 'drop-media', true)
on conflict (id) do nothing;

drop policy if exists "Anyone can view drop media" on storage.objects;
create policy "Anyone can view drop media" on storage.objects for select using (bucket_id = 'drop-media');
drop policy if exists "Anyone can upload drop media" on storage.objects;
drop policy if exists "Approved publishers can upload drop media" on storage.objects;
create policy "Approved publishers can upload drop media" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'drop-media' and public.is_drop_publisher());

create table if not exists public.store_orders (
    id uuid primary key default gen_random_uuid(),
    paystack_reference text not null unique,
    customer_email text not null,
    customer_name text not null,
    phone text not null,
    address text not null,
    city text not null,
    state text not null,
    country text not null default 'Nigeria',
    items jsonb not null check (jsonb_typeof(items) = 'array'),
    subtotal_ngn bigint not null check (subtotal_ngn > 0),
    delivery_fee_ngn bigint not null default 0 check (delivery_fee_ngn >= 0),
    amount_ngn bigint not null check (amount_ngn > 0),
    amount_kobo bigint not null check (amount_kobo = amount_ngn * 100),
    currency text not null default 'NGN' check (currency = 'NGN'),
    status text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
    paystack_transaction_id bigint unique,
    created_at timestamptz not null default now(),
    paid_at timestamptz
);

alter table public.store_orders enable row level security;
revoke all on table public.store_orders from anon, authenticated;
grant all on table public.store_orders to service_role;
create index if not exists store_orders_status_created_at_idx
    on public.store_orders (status, created_at desc);
