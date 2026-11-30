-- Fix the schema-qualified pgcrypto function used by the Pro download-code trigger.
create or replace function public.orders_generate_pro_download_code()
returns trigger
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  enabled boolean;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  raw bytea;
  generated text := 'PRO-';
  i integer;
begin
  if new.package_tier <> 'pro' then
    new.download_code := null;
    return new;
  end if;

  select coalesce(download_enabled, false)
    into enabled
    from public.projects
   where id = new.project_id;

  if new.status in ('dibayar', 'selesai') and enabled then
    if new.download_code is null or btrim(new.download_code) = '' then
      raw := extensions.gen_random_bytes(10);
      for i in 0..9 loop
        generated := generated || substr(alphabet, (get_byte(raw, i) % length(alphabet)) + 1, 1);
      end loop;
      new.download_code := generated;
    end if;
  else
    new.download_code := null;
  end if;

  return new;
end;
$$;

revoke execute on function public.orders_generate_pro_download_code() from public, anon, authenticated;
