-- Existing MultiDairy V1 or V2 project only. Back up first.
begin;
set local search_path=md,pg_catalog;
set local timezone='Asia/Kolkata';
do $upgrade$
begin
if to_regclass('md.platform_audit_logs') is null then raise exception 'Expected MultiDairy cPanel database'; end if;
if to_regclass('md.current_access') is null then

alter table profiles alter column phone drop not null, add column email text;
create unique index profile_email on profiles(lower(email));
alter table plans add column yearly integer check(yearly>0), add column customer_limit int check(customer_limit>0);
update plans set fee=v.price,yearly=v.annual,customer_limit=v.customers,staff_limit=v.staff,features=v.description from (values
 ('Starter',499,4999,150,1,'Counter, bills and basic stock'),
 ('Growth',999,9999,500,5,'Purchases, supplier accounts, branding and profit reports'),
 ('Professional',1999,19999,null,15,'Growth with unlimited customers and 15 staff')
) v(label,price,annual,customers,staff,description) where name=v.label;
create table plan_requests(
 dairy_id uuid references dairies, id uuid, actor uuid not null references profiles,
 plan text not null references plans,months int not null check(months in (1,12)),
 contact text not null,created timestamptz default now(),status text default 'Pending' check(status in ('Pending','Assigned','Declined')),
 reply text,primary key(dairy_id,id));
create unique index one_request on plan_requests(dairy_id) where status='Pending';
alter table plan_requests enable row level security;
create table offline_payments(
 dairy_id uuid references dairies,id uuid,request_id uuid not null,actor uuid not null references profiles,
 plan text not null references plans,months int not null check(months in (1,12)),amount int not null check(amount>0),
 method text not null check(method in ('Cash','UPI','Bank transfer')),receipt text not null unique,
 starts date not null,ends date not null check(ends>=starts),created timestamptz default now(),
 primary key(dairy_id,id),foreign key(dairy_id,request_id) references plan_requests(dairy_id,id),
 unique(dairy_id,request_id),unique(dairy_id,starts));
alter table offline_payments enable row level security;
create view current_access with (security_invoker=true) as
 select s.dairy_id,coalesce(o.plan,s.plan) plan,(o.id is null and s.trial) trial,coalesce(o.ends,s.ends) ends,
 o.amount,o.months from subscriptions s left join lateral
 (select * from offline_payments where dairy_id=s.dairy_id and starts<=current_date order by starts desc limit 1) o on true;
revoke all on current_access from public;

end if;
if to_regclass('md.local_accounts') is null then

create table md.local_accounts (
 id uuid primary key references md.profiles(id), salt text not null, verifier text not null
);
create table md.login_sessions (
 digest text primary key, account uuid not null references md.local_accounts(id), expires timestamptz not null
);
create index on md.login_sessions(account);
create table md.login_limits (bucket text primary key, attempts int not null, expires timestamptz not null);
create table md.login_help (
 id uuid primary key default gen_random_uuid(),account uuid not null references md.profiles(id),
 note text not null, created timestamptz default now(), handled_by uuid references md.profiles(id),
 state text default 'Pending', digest text unique, expires timestamptz
);
create unique index login_pending on md.login_help(account) where state='Pending';
create table md.first_admin (singleton boolean primary key default true check(singleton),digest text not null,expires timestamptz not null);
alter table md.first_admin enable row level security;
alter table md.local_accounts enable row level security;
alter table md.login_sessions enable row level security;
alter table md.login_limits enable row level security;
alter table md.login_help enable row level security;
revoke all on md.first_admin,md.local_accounts,md.login_sessions,md.login_limits,md.login_help from public,md_worker;

end if;
end $upgrade$;
commit;
