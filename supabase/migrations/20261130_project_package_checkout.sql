-- Separate package prices and protect project ZIP URLs from public catalog reads.
alter table public.projects
  add column if not exists price_regular bigint not null default 0,
  add column if not exists price_pro bigint not null default 0;

update public.projects
set price_regular = price,
    price_pro = price
where price_regular = 0 and price_pro = 0;

alter table public.projects drop constraint if exists projects_price_regular_nonnegative;
alter table public.projects add constraint projects_price_regular_nonnegative check (price_regular >= 0);
alter table public.projects drop constraint if exists projects_price_pro_nonnegative;
alter table public.projects add constraint projects_price_pro_nonnegative check (price_pro >= 0);

create table if not exists public.project_downloads (
  project_id uuid primary key references public.projects(id) on delete cascade,
  download_url text not null,
  updated_at timestamptz not null default now(),
  constraint project_downloads_https_url check (download_url ~ '^https://')
);

-- Migrate existing URLs before removing them from the publicly readable projects row.
do $do$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'projects' and column_name = 'download_url'
  ) then
    execute $copy$
      insert into public.project_downloads (project_id, download_url)
      select id, download_url from public.projects
      where download_url is not null and btrim(download_url) <> ''
      on conflict (project_id) do update
        set download_url = excluded.download_url, updated_at = now()
    $copy$;
  end if;
end $do$;

alter table public.projects drop constraint if exists projects_download_url_required_check;
alter table public.projects drop constraint if exists projects_download_requires_pro_check;
alter table public.projects drop constraint if exists projects_package_tier_check;
alter table public.projects drop column if exists download_url;
alter table public.projects drop column if exists package_tier;

alter table public.orders
  add column if not exists package_tier text not null default 'regular',
  add column if not exists download_code text;

alter table public.orders drop constraint if exists orders_package_tier_check;
alter table public.orders add constraint orders_package_tier_check check (package_tier in ('regular', 'pro'));
create unique index if not exists orders_download_code_unique on public.orders (download_code) where download_code is not null;

-- Price is selected by the database, never trusted from the browser.
create or replace function public.orders_before_insert() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  selected_price bigint;
begin
  if new.package_tier not in ('regular', 'pro') then
    raise exception 'Paket tidak valid';
  end if;

  select
    case when new.package_tier = 'pro' then price_pro else price_regular end
  into selected_price
  from public.projects
  where id = new.project_id and published;

  if selected_price is null then
    raise exception 'Proyek tidak valid atau tidak dipublikasikan';
  end if;

  new.amount := selected_price;
  new.status := 'menunggu';
  new.download_code := null;
  return new;
end;
$$;

drop trigger if exists orders_before_insert on public.orders;
create trigger orders_before_insert before insert on public.orders
  for each row execute function public.orders_before_insert();

alter table public.project_downloads enable row level security;
drop policy if exists "admin all project downloads" on public.project_downloads;
create policy "admin all project downloads" on public.project_downloads
  for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
