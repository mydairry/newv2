-- Database owner only. Replace this email with your existing Super Admin email ID.
-- This never grants admin privileges. Do not share the result.
with secret as materialized (select replace(gen_random_uuid()::text,'-','') as code),
target as (select id from md.profiles where admin and lower(email)=lower('YOUR_ADMIN_EMAIL') for update),
cancel as (update md.login_help set state='Replaced',digest=null where account in (select id from target) and state='Issued'),
saved as (
 insert into md.login_help(account,note,state,digest,expires)
 select id,'DB owner admin recovery','Issued',encode(sha256(convert_to(code,'UTF8')),'hex'),now()+interval '15 minutes' from target,secret
 returning id
)
select code as private_recovery_code from secret,saved;
