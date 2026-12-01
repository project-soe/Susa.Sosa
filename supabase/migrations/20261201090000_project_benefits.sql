-- Per-project benefit lists shown on the public benefits page.
alter table public.projects
  add column if not exists benefits jsonb not null default '[]'::jsonb;

alter table public.projects
  drop constraint if exists projects_benefits_is_array;

alter table public.projects
  add constraint projects_benefits_is_array
  check (jsonb_typeof(benefits) = 'array');
