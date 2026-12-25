create schema md;
set search_path=md,public;
create role md_worker nologin;
grant md_worker to current_user;
grant usage on schema md to md_worker;
create table profiles(id uuid primary key,phone text unique not null,admin boolean default false);
create table dairies(id uuid primary key default gen_random_uuid(),name text not null,status text default 'Review' check(status in ('Active','Suspended','Review')),created timestamptz default now(),logo text,qr text);
create table dairy_members(dairy_id uuid references dairies,id uuid references profiles,role text check(role in ('DAIRY_OWNER','COUNTER_STAFF','CUSTOMER')),inventory boolean default false,primary key(dairy_id,id));
create table audit_logs(dairy_id uuid references dairies,id uuid,actor uuid references profiles,action text,detail jsonb,created timestamptz default now(),primary key(dairy_id,id));
alter table profiles enable row level security;
alter table dairies enable row level security;
alter table dairy_members enable row level security;
alter table audit_logs enable row level security;
create function tenant() returns uuid language sql stable as $$select current_setting('md.tenant',true)::uuid$$;
create function who() returns uuid language sql stable as $$select current_setting('md.actor',true)::uuid$$;
create function level_name() returns text language sql stable as $$select current_setting('md.access',true)$$;
create policy audit on audit_logs for insert to md_worker with check(dairy_id=tenant() and actor=who());
grant insert on audit_logs to md_worker;
create table customers(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),name text not null,phone text check(phone ~ '^91[6-9][0-9]{9}$'),address text,account uuid references profiles,unique(dairy_id,phone),unique(dairy_id,account),primary key(dairy_id,id));
alter table customers enable row level security;
grant select,insert,update on customers to md_worker;
create policy visible on customers for select to md_worker using(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or account=who()));
create policy create_row on customers for insert to md_worker with check(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or account=who()));
create policy change on customers for update to md_worker using(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or account=who())) with check(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or account=who()));
create table customer_requests(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),name text,phone text,address text,account uuid references profiles,status text default 'Pending',primary key(dairy_id,id));
alter table customer_requests enable row level security;
grant select,insert,update on customer_requests to md_worker;
create policy visible on customer_requests for select to md_worker using(dairy_id=tenant() and (level_name()='DAIRY_OWNER' or account=who()));
create policy create_row on customer_requests for insert to md_worker with check(dairy_id=tenant() and (level_name()='DAIRY_OWNER' or account=who()));
create policy change on customer_requests for update to md_worker using(dairy_id=tenant() and (level_name()='DAIRY_OWNER' or account=who())) with check(dairy_id=tenant() and (level_name()='DAIRY_OWNER' or account=who()));
create table products(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),name text,category text,unique(dairy_id,name),primary key(dairy_id,id));
alter table products enable row level security;
grant select,insert on products to md_worker;
create policy visible on products for select to md_worker using(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF')));
create policy create_row on products for insert to md_worker with check(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF')));
create table product_variants(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),product_id uuid not null,size text,sku text,price integer check(price>0),cost integer check(cost>=0),minimum integer check(minimum>=0),active boolean default true,unique(dairy_id,sku),foreign key(dairy_id,product_id) references products(dairy_id,id),primary key(dairy_id,id));
alter table product_variants enable row level security;
grant select,insert,update on product_variants to md_worker;
create policy visible on product_variants for select to md_worker using(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF')));
create policy create_row on product_variants for insert to md_worker with check(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF')));
create policy change on product_variants for update to md_worker using(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF'))) with check(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF')));
create table stock_movements(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),variant uuid not null,quantity int not null check(quantity<>0),kind text,source uuid,reason text,foreign key(dairy_id,variant) references product_variants(dairy_id,id),primary key(dairy_id,id));
alter table stock_movements enable row level security;
grant select,insert on stock_movements to md_worker;
create policy visible on stock_movements for select to md_worker using(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF')));
create policy create_row on stock_movements for insert to md_worker with check(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF')));
create unique index pending_request on customer_requests(dairy_id,account) where status='Pending';
grant select,insert,update,delete on dairy_members to md_worker;
create policy manage on dairy_members to md_worker using(dairy_id=tenant() and level_name()='DAIRY_OWNER' and role<>'DAIRY_OWNER') with check(dairy_id=tenant() and level_name()='DAIRY_OWNER' and role<>'DAIRY_OWNER');
create table sales(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),actor uuid references profiles,mode text check(mode in ('Credit','Cash','UPI')),total int check(total>0),status text check(status in ('Pending','Confirmed','Disputed','Cancelled')),posted timestamptz,reference text,tendered int,customer_id uuid,foreign key(dairy_id,customer_id) references customers(dairy_id,id),primary key(dairy_id,id));
alter table sales enable row level security;
grant select,insert,update on sales to md_worker;
create policy visible on sales for select to md_worker using(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or customer_id in (select id from customers where account=who())));
create policy create_row on sales for insert to md_worker with check(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or customer_id in (select id from customers where account=who())));
create policy change on sales for update to md_worker using(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or customer_id in (select id from customers where account=who()))) with check(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or customer_id in (select id from customers where account=who())));
create table sale_items(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),variant uuid,description text,quantity int check(quantity>0),price int,cost int,foreign key(dairy_id,variant) references product_variants(dairy_id,id),sale_id uuid,foreign key(dairy_id,sale_id) references sales(dairy_id,id),primary key(dairy_id,id));
alter table sale_items enable row level security;
grant select,insert on sale_items to md_worker;
create policy visible on sale_items for select to md_worker using(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or sale_id in (select id from sales)));
create policy create_row on sale_items for insert to md_worker with check(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or sale_id in (select id from sales)));
create table sale_confirmations(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),actor uuid references profiles,party text,answer boolean,unique(dairy_id,sale_id,actor),unique(dairy_id,sale_id,party),sale_id uuid,foreign key(dairy_id,sale_id) references sales(dairy_id,id),primary key(dairy_id,id));
alter table sale_confirmations enable row level security;
grant select,insert on sale_confirmations to md_worker;
create policy visible on sale_confirmations for select to md_worker using(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or sale_id in (select id from sales)));
create policy create_row on sale_confirmations for insert to md_worker with check(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or sale_id in (select id from sales)));
create table ledger_entries(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),amount int,kind text,reason text,sale_id uuid,foreign key(dairy_id,sale_id) references sales(dairy_id,id),customer_id uuid,foreign key(dairy_id,customer_id) references customers(dairy_id,id),unique(dairy_id,sale_id),primary key(dairy_id,id));
alter table ledger_entries enable row level security;
grant select,insert on ledger_entries to md_worker;
create policy visible on ledger_entries for select to md_worker using(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or customer_id in (select id from customers where account=who())));
create policy create_row on ledger_entries for insert to md_worker with check(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or customer_id in (select id from customers where account=who())));
create table payments(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),amount int check(amount>0),mode text check(mode in ('Cash','UPI')),reference text,unique(dairy_id,sale_id),sale_id uuid,foreign key(dairy_id,sale_id) references sales(dairy_id,id),customer_id uuid,foreign key(dairy_id,customer_id) references customers(dairy_id,id),primary key(dairy_id,id));
alter table payments enable row level security;
grant select,insert on payments to md_worker;
create policy visible on payments for select to md_worker using(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or customer_id in (select id from customers where account=who())));
create policy create_row on payments for insert to md_worker with check(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or customer_id in (select id from customers where account=who())));
create table cashbook_entries(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),amount int,kind text,source uuid,unique(dairy_id,source),primary key(dairy_id,id));
alter table cashbook_entries enable row level security;
grant select,insert on cashbook_entries to md_worker;
create policy visible on cashbook_entries for select to md_worker using(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF')));
create policy create_row on cashbook_entries for insert to md_worker with check(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF')));
create table notifications(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),message text,recipient uuid references profiles,sale_id uuid,foreign key(dairy_id,sale_id) references sales(dairy_id,id),primary key(dairy_id,id));
alter table notifications enable row level security;
grant select,insert on notifications to md_worker;
create policy visible on notifications for select to md_worker using(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or recipient=who()));
create policy create_row on notifications for insert to md_worker with check(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or recipient=who()));
create function confirm_credit(sid uuid) returns void language plpgsql security definer set search_path=md,pg_temp as $$
declare s sales%rowtype; i sale_items%rowtype;
begin
select * into strict s from sales where dairy_id=tenant() and id=sid and mode='Credit' and status='Pending' for update;
if not exists(select from customers c join sale_confirmations f on f.actor=c.account and f.dairy_id=c.dairy_id where c.id=s.customer_id and c.dairy_id=tenant() and f.sale_id=sid and f.answer and f.party='Customer' and c.account<>s.actor and who() in(c.account,s.actor))
or not exists(select from sale_confirmations where dairy_id=tenant() and sale_id=sid and actor=s.actor and party='Counter' and answer) then raise exception 'Votes required'; end if;
for i in select * from sale_items where dairy_id=tenant() and sale_id=sid loop
if coalesce((select sum(quantity) from stock_movements where dairy_id=tenant() and variant=i.variant),0)<i.quantity then raise exception 'Insufficient stock'; end if;
insert into stock_movements(dairy_id,variant,quantity,kind,source) values(tenant(),i.variant,-i.quantity,'Sale',sid);
end loop;
insert into ledger_entries(dairy_id,customer_id,amount,kind,sale_id) values(tenant(),s.customer_id,s.total,'Credit',sid);
update sales set posted=now(),status='Confirmed' where dairy_id=tenant() and id=sid;
end$$;
revoke all on function confirm_credit(uuid) from public;
grant execute on function confirm_credit(uuid) to md_worker;
create table suppliers(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),name text,phone text,primary key(dairy_id,id));
alter table suppliers enable row level security;
grant select,insert on suppliers to md_worker;
create policy visible on suppliers for select to md_worker using(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF')));
create policy create_row on suppliers for insert to md_worker with check(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF')));
create table purchases(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),supplier uuid not null,invoice text,unique(dairy_id,supplier,invoice),foreign key(dairy_id,supplier) references suppliers(dairy_id,id),primary key(dairy_id,id));
alter table purchases enable row level security;
grant select,insert on purchases to md_worker;
create policy visible on purchases for select to md_worker using(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF')));
create policy create_row on purchases for insert to md_worker with check(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF')));
create table purchase_items(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),purchase uuid,variant uuid,quantity int check(quantity>0),cost int check(cost>=0),foreign key(dairy_id,purchase) references purchases(dairy_id,id),foreign key(dairy_id,variant) references product_variants(dairy_id,id),primary key(dairy_id,id));
alter table purchase_items enable row level security;
grant select,insert on purchase_items to md_worker;
create policy visible on purchase_items for select to md_worker using(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF')));
create policy create_row on purchase_items for insert to md_worker with check(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF')));
create table stock_batches(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),item uuid,batch text,expiry date,foreign key(dairy_id,item) references purchase_items(dairy_id,id),primary key(dairy_id,id));
alter table stock_batches enable row level security;
grant select,insert on stock_batches to md_worker;
create policy visible on stock_batches for select to md_worker using(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF')));
create policy create_row on stock_batches for insert to md_worker with check(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF')));
create table supplier_payments(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),supplier uuid,amount int check(amount>0),mode text,foreign key(dairy_id,supplier) references suppliers(dairy_id,id),primary key(dairy_id,id));
alter table supplier_payments enable row level security;
grant select,insert on supplier_payments to md_worker;
create policy visible on supplier_payments for select to md_worker using(dairy_id=tenant() and (level_name()='DAIRY_OWNER'));
create policy create_row on supplier_payments for insert to md_worker with check(dairy_id=tenant() and (level_name()='DAIRY_OWNER'));
create table expenses(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),amount int check(amount>0),reason text,mode text,primary key(dairy_id,id));
alter table expenses enable row level security;
grant select,insert on expenses to md_worker;
create policy visible on expenses for select to md_worker using(dairy_id=tenant() and (level_name()='DAIRY_OWNER'));
create policy create_row on expenses for insert to md_worker with check(dairy_id=tenant() and (level_name()='DAIRY_OWNER'));
create table closings(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),day date default current_date,opening int,expected int,actual int,unique(dairy_id,day),primary key(dairy_id,id));
alter table closings enable row level security;
grant select,insert on closings to md_worker;
create policy visible on closings for select to md_worker using(dairy_id=tenant() and (level_name()='DAIRY_OWNER'));
create policy create_row on closings for insert to md_worker with check(dairy_id=tenant() and (level_name()='DAIRY_OWNER'));
create table invoices(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),number bigint generated always as identity,start_date date,end_date date,opening bigint,closing bigint,customer_id uuid,unique(dairy_id,customer_id,start_date,end_date),foreign key(dairy_id,customer_id) references customers(dairy_id,id),primary key(dairy_id,id));
alter table invoices enable row level security;
grant select,insert on invoices to md_worker;
create policy visible on invoices for select to md_worker using(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or customer_id in (select id from customers where account=who())));
create policy create_row on invoices for insert to md_worker with check(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or customer_id in (select id from customers where account=who())));
create table invoice_items(dairy_id uuid not null references dairies,id uuid default gen_random_uuid(),created timestamptz not null default now(),invoice uuid,snapshot jsonb,foreign key(dairy_id,invoice) references invoices(dairy_id,id),primary key(dairy_id,id));
alter table invoice_items enable row level security;
grant select,insert on invoice_items to md_worker;
create policy visible on invoice_items for select to md_worker using(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or invoice in (select id from invoices)));
create policy create_row on invoice_items for insert to md_worker with check(dairy_id=tenant() and (level_name() in ('DAIRY_OWNER','COUNTER_STAFF') or invoice in (select id from invoices)));
create function guard_close() returns trigger language plpgsql security definer set search_path=md,pg_temp as $$
begin
if exists(select from closings where dairy_id=new.dairy_id and day=current_date) then raise exception 'Day closed';end if;
return new;
end$$;
do $$declare t text; begin foreach t in array array['ledger_entries','cashbook_entries','sales','expenses','payments','supplier_payments'] loop
execute format('create trigger lock_day before insert or update on %I for each row execute function guard_close()',t);
end loop;end$$;
create unique index opening on cashbook_entries(dairy_id,((created at time zone 'Asia/Kolkata')::date)) where kind='Opening';
create table plans(name text primary key,fee integer check(fee>=0),trial int check(trial>=0),staff_limit int check(staff_limit>=0),features text);
insert into plans values('Starter',999,30,2,'Counter'),('Growth',1999,30,8,'Counter, inventory'),('Professional',2999,30,25,'All'),('Enterprise',null,30,null,'Custom');
alter table plans enable row level security;
create table subscriptions(dairy_id uuid primary key references dairies,plan text references plans,trial boolean,ends date);
alter table subscriptions enable row level security;
create table support(dairy_id uuid references dairies,id uuid primary key,actor uuid references profiles,message text,answer text,created timestamptz default now());
alter table support enable row level security;
create index stock_lookup on stock_movements(dairy_id,variant);
create index entries on ledger_entries(dairy_id,customer_id,created);
create index orders on sales(dairy_id,customer_id,created);
create index details on sale_items(dairy_id,sale_id);
create index members on dairy_members(id);
create table disputes(dairy_id uuid references dairies,id uuid default gen_random_uuid(),created timestamptz default now(),sale_id uuid,question text,answer text,primary key(dairy_id,id),unique(dairy_id,sale_id),foreign key(dairy_id,sale_id) references sales(dairy_id,id));
alter table disputes enable row level security;
grant select,insert,update on disputes to md_worker;
create policy inspect on disputes for select to md_worker using(dairy_id=tenant() and (level_name()='DAIRY_OWNER' or (level_name()='CUSTOMER' and sale_id in(select id from sales))));
create policy raise_issue on disputes for insert to md_worker with check(dairy_id=tenant() and level_name()='CUSTOMER' and sale_id in(select id from sales where status='Confirmed'));
create policy settle on disputes for update to md_worker using(dairy_id=tenant() and level_name()='DAIRY_OWNER');
create index audit_recent on audit_logs(dairy_id,created desc);
create index dispute_by_sale on disputes(dairy_id,sale_id);
create index invoice_detail on invoice_items(dairy_id,invoice);
create policy no_customer_sale on sales as restrictive for insert to md_worker with check(level_name()<>'CUSTOMER');
create policy customer_status on sales as restrictive for update to md_worker using(level_name()<>'CUSTOMER' or status='Pending') with check(level_name()<>'CUSTOMER' or status='Disputed');
create policy verify_actor on sale_confirmations as restrictive for insert to md_worker with check(actor=who() and exists(select from sales s where s.id=sale_id and s.status='Pending' and ((party='Counter' and s.actor=who() and level_name()<>'CUSTOMER') or (party='Customer' and s.actor<>who() and level_name()='CUSTOMER'))));
do $$declare t text;begin foreach t in array array['customers','sale_items','ledger_entries','payments','invoices','invoice_items','notifications','customer_requests'] loop
execute format('create policy staff_writes on %I as restrictive for insert to md_worker with check(level_name()<>''CUSTOMER'')',t);
end loop;end$$;
create policy owner_profiles on customers as restrictive for update to md_worker using(level_name()='DAIRY_OWNER');

create table platform_audit_logs(
 id uuid primary key,
 actor uuid not null references profiles(id),
 action text not null,
 detail jsonb not null,
 created timestamptz not null default clock_timestamp()
);
alter table platform_audit_logs enable row level security;
-- Apply once to existing MultiDairy cPanel v1. No demo data.
begin;
set local search_path=md,pg_catalog;
set local timezone='Asia/Kolkata';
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
commit;
-- For V2 only. Run once as the md schema owner.
begin;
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
commit;
