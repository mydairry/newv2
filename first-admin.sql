-- Run privately in Supabase SQL Editor. The single-use result expires in 15 minutes.
-- Only works before the first admin is created. Re-running invalidates the previous code.
with secret as materialized (select replace(gen_random_uuid()::text,'-','') as code),
saved as (
 insert into md.first_admin(singleton,digest,expires)
 select true,encode(sha256(convert_to(code,'UTF8')),'hex'),now()+interval '15 minutes'
 from secret where not exists(select 1 from md.profiles where admin)
 on conflict(singleton) do update set digest=excluded.digest,expires=excluded.expires
 returning singleton
)
select code as private_setup_code from secret,saved;
