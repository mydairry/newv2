-- Completely fictional local-development fixtures. Telephone values are generated test identifiers, never contacted.
insert into profiles values('10000000-0000-4000-8000-000000000001',concat('91','6',repeat('0',8),'0'),true),('10000000-0000-4000-8000-000000000002',concat('91','6',repeat('0',8),'1'),false),('10000000-0000-4000-8000-000000000003',concat('91','6',repeat('0',8),'2'),false);
insert into dairies(id,name,status) values('20000000-0000-4000-8000-000000000001','Fictional Demo Dairy','Active');
insert into dairy_members select (select id from dairies),id,case right(phone,1) when '0' then 'DAIRY_OWNER' when '1' then 'CUSTOMER' else 'COUNTER_STAFF' end,false from profiles;
insert into customers(dairy_id,name,phone,account,address) select (select id from dairies),'Demo Customer A',phone,id,'Example address' from profiles where phone=concat('91','6',repeat('0',8),'1');
insert into subscriptions select id,'Professional',true,current_date+29 from dairies;
