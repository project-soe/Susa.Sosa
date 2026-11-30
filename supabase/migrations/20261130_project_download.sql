-- Project download options (Regular / Pro)
alter table public.projects
  add column if not exists package_tier text not null default 'regular',
  add column if not exists download_enabled boolean not null default false,
  add column if not exists download_url text;

update public.projects set download_enabled = false, download_url = null where package_tier = 'regular';

alter table public.projects drop constraint if exists projects_package_tier_check;
alter table public.projects add constraint projects_package_tier_check check (package_tier in ('regular', 'pro'));
alter table public.projects drop constraint if exists projects_download_requires_pro_check;
alter table public.projects add constraint projects_download_requires_pro_check check (package_tier = 'pro' or (download_enabled = false and download_url is null));
alter table public.projects drop constraint if exists projects_download_url_required_check;
alter table public.projects add constraint projects_download_url_required_check check (download_enabled = false or (download_url is not null and btrim(download_url) <> ''));
