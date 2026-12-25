export type Query = (sql: string, args?: any[]) => Promise<any[]>;
export function check(ok: unknown, msg = "Access denied") {
  if (!ok) throw new Error(msg);
}
export async function run(q: Query, user: string, b: any): Promise<any> {
  const one = async (s: string, a: any[] = []) => (await q(s, a))[0];
  await q("set local search_path=md,public");
  await q("set local timezone='Asia/Kolkata'");
  const profile = await one("select * from profiles where id=$1", [user]);
  check(profile);
  const { action: a, dairy_id: d, key: k } = b;
  const memberships = await q(
    "select d.*,m.role,m.inventory from dairies d join dairy_members m on m.dairy_id=d.id where m.id=$1",
    [user],
  );
  if (a === "home")
    return {
      profile,
      memberships,
      directory: await q("select id,name from dairies where status='Active'"),
    };
  const str = (v: any) => {
    check(typeof v === "string" && v.trim() && v.length <= 500, "Invalid text");
    return v.trim();
  };
  const audit = async (id = d) =>
    q("insert into audit_logs values($1,$2,$3,$4,$5,clock_timestamp())", [
      id,
      k,
      user,
      a,
      JSON.stringify(b),
    ]);
  const catalog = () =>
    q("select * from plans where yearly is not null order by fee");
  const history =
    "select *,starts::text as first,ends::text as last from offline_payments";
  if (a === "assign" || a === "decline") {
    check(profile.admin);
    check(
      await one(
        "select id from dairies where id=$1 and status='Active' for update",
        [d],
      ),
    );
    const request = await one(
      "select * from plan_requests where dairy_id=$1 and id=$2 and status='Pending' for update",
      [d, b.id],
    );
    check(request, "Request already processed");
    if (a === "assign") {
      const plan = await one("select * from plans where name=$1 for share", [
        request.plan,
      ]);
      const price = request.months === 12 ? plan.yearly : plan.fee;
      check(
        b.confirm === "Received" && Number(b.amount) === price && price > 0,
        "Confirm receipt of the exact plan price",
      );
      const payment = await one(
        `with term as (select greatest(current_date,s.ends+1,(select max(ends)+1 from offline_payments where dairy_id=$1)) as start_day from subscriptions s where dairy_id=$1)
 insert into offline_payments(dairy_id,id,request_id,actor,plan,months,amount,method,receipt,starts,ends)
 select $1,$2,$3,$4,$5,$6,$7,$8,$9,start_day,(start_day+make_interval(months=>$6))::date-1 from term returning id`,
        [
          d,
          k,
          request.id,
          user,
          plan.name,
          request.months,
          price,
          str(b.method),
          str(b.receipt).toUpperCase(),
        ],
      );
      check(payment);
    }
    await q(
      "update plan_requests set status=$1,reply=$2 where dairy_id=$3 and id=$4",
      [
        a === "assign" ? "Assigned" : "Declined",
        a === "assign" ? "Payment recorded" : str(b.reason),
        d,
        b.id,
      ],
    );
    await audit();
    return;
  }

  if (a === "platform") {
    check(profile.admin);
    return {
      loginHelp: await q(
        "select h.id,h.created,h.note,p.email,(select string_agg(d.name||' · '||m.role,', ') from dairy_members m join dairies d on d.id=m.dairy_id where m.id=p.id) as memberships from login_help h join profiles p on p.id=h.account where not p.admin and h.state='Pending' order by h.created",
      ),
      plans: await catalog(),
      orders: await q(
        "select r.*,d.name from plan_requests r join dairies d on d.id=r.dairy_id order by r.created desc",
      ),
      receipts: await q(history + " order by created desc"),
      tickets: await q("select * from support"),
      shops: await q(
        "select d.*,s.plan,s.ends::text,s.trial,s.ends<current_date expired,coalesce(round(s.amount::numeric/s.months),p.fee)::int fee,(select count(*)::int from sales where dairy_id=d.id) usage_count from dairies d left join current_access s on s.dairy_id=d.id left join plans p on p.name=s.plan order by d.created desc",
      ),
    };
  }
  if (a === "subscription" || a === "plan" || a === "answer") {
    check(profile.admin);
    if (a === "subscription") {
      const dairy = await one("select * from dairies where id=$1 for update", [
        d,
      ]);
      check(dairy);
      check(["Active", "Suspended"].includes(b.status));
      if (b.status === "Active")
        await q(
          "insert into subscriptions(dairy_id,plan,trial,ends) values($1,'Professional',true,current_date+29) on conflict do nothing",
          [d],
        );
      await q("update dairies set status=$1 where id=$2", [b.status, d]);
    }
    if (a === "answer")
      await q("update support set answer=$1 where id=$2 and dairy_id=$3", [
        str(b.answer),
        b.id,
        d,
      ]);
    if (a === "plan") {
      check(+b.fee > 0 && +b.yearly > 0);
      check(
        await one(
          "update plans set fee=$1,yearly=$2,staff_limit=$3,features=$4,customer_limit=$6 where name=$5 and yearly is not null returning name",
          [
            b.fee,
            b.yearly,
            b.limit || null,
            str(b.features),
            str(b.name),
            b.customers || null,
          ],
        ),
      );
    }
    if (a === "plan")
      await q(
        "insert into platform_audit_logs(id,actor,action,detail) values($1,$2,$3,$4)",
        [k, user, a, JSON.stringify(b)],
      );
    else await audit();
    return;
  }
  if (a === "register") {
    await q("insert into dairies(id,name) values($1,$2)", [k, str(b.name)]);
    await q("insert into dairy_members values($1,$2,'DAIRY_OWNER',true)", [
      k,
      user,
    ]);
    await audit(k);
    return;
  }
  if (a === "join") {
    check(
      profile.phone || /^[6-9]\d{9}$/.test(str(b.phone)),
      "Enter 10 digit mobile",
    );
    check(
      !memberships.some((m) => m.id === d) &&
        (await one("select id from dairies where id=$1 and status='Active'", [
          d,
        ])),
    );
    await q(
      "insert into customer_requests(dairy_id,name,phone,address,account) values($1,$2,$3,$4,$5)",
      [
        d,
        str(b.name),
        profile.phone || "91" + str(b.phone),
        str(b.address),
        user,
      ],
    );
    await audit();
    return;
  }
  check(
    await one(
      "select id from dairies where id=$1 and status='Active' " +
        (a === "read" ? "for share" : "for update"),
      [d],
    ),
  );
  const member = await one(
    "select * from dairy_members where dairy_id=$1 and id=$2",
    [d, user],
  );
  check(member);
  const owner = member.role === "DAIRY_OWNER",
    staff = owner || member.role === "COUNTER_STAFF";
  const subscription = await one(
    "select s.*,s.ends::text as until_day, s.ends-current_date+1 as days,case when not s.trial then p.staff_limit end staff_limit,case when not s.trial then p.customer_limit end customer_limit,p.features,s.ends<current_date expired from current_access s join plans p on p.name=s.plan where dairy_id=$1",
    [d],
  );
  if (a === "requestPlan") {
    check(owner);
    check((await catalog()).some((x) => x.name === b.plan));
    await q(
      "insert into plan_requests(dairy_id,id,actor,plan,months,contact) values($1,$2,$3,$4,$5,$6)",
      [d, k, user, b.plan, b.months, str(b.contact)],
    );
    await audit();
    return;
  }
  if (a === "support") {
    await q(
      "insert into support(dairy_id,id,actor,message) values($1,$2,$3,$4)",
      [d, k, user, str(b.message)],
    );
    await audit();
    return;
  }
  if (a !== "read")
    check(
      subscription && !subscription.expired,
      "Read only · contact admin to renew",
    );
  const basic = subscription?.plan === "Starter" && !subscription.trial;
  if (basic)
    check(
      !["supplier", "purchase", "supplierPay", "brand"].includes(a),
      "Growth or Professional required",
    );
  if (subscription?.customer_limit && (a === "customer" || a === "approve")) {
    const x = await one(
      "select count(*)::int n from customers where dairy_id=$1",
      [d],
    );
    check(
      x.n < subscription.customer_limit ||
        (a === "approve" &&
          (await one(
            "select c.id from customers c join customer_requests r using(dairy_id,phone) where dairy_id=$1 and r.id=$2",
            [d, b.id],
          ))),
      "Customer limit reached",
    );
  }
  if (a === "brand") {
    check(owner);
    await q("update dairies set name=$1,logo=$2,qr=$3 where id=$4", [
      str(b.name),
      b.logo || null,
      b.qr || null,
      d,
    ]);
    await audit();
    return;
  }
  const revision =
    a === "read"
      ? (
          await one(
            "select md5(coalesce((select id::text from audit_logs where dairy_id=$1 order by created desc,id desc limit 1),'')||current_date::text||coalesce((select string_agg(row_to_json(p)::text,'' order by name) from plans p),'')||coalesce((select string_agg(id::text,',' order by id) from sales where dairy_id=$1 and status='Pending' and now()>created+interval '2 minutes'),'')) as hash",
            [d],
          )
        ).hash
      : null;
  if (a === "read" && revision === b.revision) return { unchanged: true };
  const signups = owner
    ? await q(
        "select r.*,p.email from customer_requests r join profiles p on p.id=r.account where r.dairy_id=$1 and r.status='Pending'",
        [d],
      )
    : [];
  const offers = owner ? await catalog() : [];
  const orders = owner
    ? await q(
        "select * from plan_requests where dairy_id=$1 order by created desc",
        [d],
      )
    : [];
  const receipts = owner
    ? await q(history + " where dairy_id=$1 order by created desc", [d])
    : [];
  const team = owner
    ? await q(
        "select m.*,p.phone,p.email from dairy_members m join profiles p on p.id=m.id where dairy_id=$1 and role='COUNTER_STAFF'",
        [d],
      )
    : [];
  const tickets = await q(
    "select * from support where dairy_id=$1 and actor=$2",
    [d, user],
  );
  const target =
    a === "staff"
      ? b.email
        ? await one("select id from profiles where lower(email)=lower($1)", [
            str(b.email),
          ])
        : await one("select id from profiles where phone=$1", [
            "91" + str(b.phone).slice(-10),
          ])
      : null;
  await q(
    "select set_config('md.actor',$1,true),set_config('md.tenant',$2,true),set_config('md.access',$3,true)",
    [user, d, member.role],
  );
  await q("set local role md_worker");
  if (a !== "read") await audit();
  const money = (v: any) => {
    check(
      /^\d+(\.\d{1,2})?$/.test(String(v)) && Number(v) <= 10000000,
      "Invalid rupee amount",
    );
    return Math.round(Number(v) * 100);
  };
  const qty = (v: any) => {
    check(
      Number.isSafeInteger(+v) && +v > 0 && +v <= 1000000,
      "Invalid quantity",
    );
    return +v;
  };
  const phone = () => {
    const n = String(b.phone).replace(/^(\+?91)(?=\d{10}$)/, "");
    check(/^[6-9]\d{9}$/.test(n), "Invalid mobile");
    return "91" + n;
  };
  const move = async (variant: string, n: number, kind: string, source = k) =>
    q(
      "insert into stock_movements(dairy_id,variant,quantity,kind,source,reason) values($1,$2,$3,$4,$5,$6)",
      [d, variant, n, kind, source, b.reason || null],
    );
  const variants = () =>
    q(
      "select v.*,p.name,p.category,coalesce((select sum(quantity)::int from stock_movements where variant=v.id),0) stock from product_variants v join products p on p.id=v.product_id order by v.created",
    );
  if (a === "customer") {
    check(owner);
    await q(
      "insert into customers(dairy_id,id,name,phone,address) values($1,$2,$3,$4,$5)",
      [d, k, str(b.name), phone(), b.address || ""],
    );
    return;
  }
  if (a === "approve" || a === "reject") {
    check(owner);
    const r = await one(
      "update customer_requests set status=$1 where id=$2 and status='Pending' returning *",
      [a === "approve" ? "Approved" : "Rejected", b.id],
    );
    check(r);
    if (a === "approve") {
      await q("insert into dairy_members values($1,$2,'CUSTOMER',false)", [
        d,
        r.account,
      ]);
      check(
        await one(
          "insert into customers(dairy_id,name,phone,address,account) values($1,$2,$3,$4,$5) on conflict(dairy_id,phone) do update set account=excluded.account where customers.account is null returning id",
          [d, r.name, r.phone, r.address, r.account],
        ),
      );
    }
    return;
  }
  if (a === "product") {
    check(owner);
    await q(
      "insert into products(dairy_id,name,category) values($1,$2,$3) on conflict do nothing",
      [d, str(b.name), str(b.category)],
    );
    await q(
      "insert into product_variants(dairy_id,id,product_id,size,sku,price,cost,minimum) select $1,$2,id,$3,$4,$5,$6,$7 from products where name=$8",
      [
        d,
        k,
        str(b.size),
        str(b.sku),
        money(b.price),
        money(b.cost),
        Number(b.minimum),
        str(b.name),
      ],
    );
    if (+b.quantity) await move(k, qty(b.quantity), "Opening");
    return;
  }
  if (a === "edit") {
    check(owner);
    check(
      await one(
        "update product_variants set price=$1,cost=$2,active=$3,minimum=$4 where id=$5 returning id",
        [
          money(b.price),
          money(b.cost),
          b.active === "Yes",
          Number(b.minimum),
          b.id,
        ],
      ),
    );
    return;
  }
  if (a === "read")
    return {
      team,
      offers,
      orders,
      receipts,
      basic,
      tickets,
      subscription,
      revision,
      disputes: await q("select * from disputes order by created desc"),
      monthly: await q(
        "select customer_id,to_char(created,'YYYY-MM') as month,sum(amount)::float8 as change,sum(sum(amount)) over(partition by customer_id order by to_char(created,'YYYY-MM'))::float8 as balance from ledger_entries group by customer_id,to_char(created,'YYYY-MM') order by month desc",
      ),
      today: (await one("select current_date::text as day")).day,
      customers: await q("select * from customers order by name"),
      products: staff ? await variants() : [],
      requests: signups,
      // data
      expenses: owner
        ? await q(
            "select *,created::date::text as day from expenses order by created desc",
          )
        : [],
      closings: owner
        ? await q("select *,day::text as date from closings order by day desc")
        : [],
      invoices: await q(
        "select i.*,number::text as no,start_date::text as first,end_date::text as last,opening::float8 as previous,closing::float8 as balance,(select json_agg(snapshot) from invoice_items where invoice=i.id) lines from invoices i order by created desc",
      ),
      suppliers: staff && !basic ? await q("select * from suppliers") : [],
      supplierPayments:
        owner && !basic ? await q("select * from supplier_payments") : [],
      purchases:
        staff && !basic
          ? await q(
              "select p.*,p.created::date::text as day,s.name,i.variant,i.quantity,i.cost,b.batch,b.expiry::text from purchases p join suppliers s on s.id=p.supplier join purchase_items i on i.purchase=p.id join stock_batches b on b.item=i.id order by p.created desc",
            )
          : [],
      movements: staff
        ? await q("select * from stock_movements order by created desc")
        : [],
      sales: await q(
        "select s.*,c.name,coalesce(s.posted,s.created)::date::text as day, s.status='Pending' and now()>s.created+interval '2 minutes' overdue,exists(select from payments where sale_id=s.id) received,(select json_agg(case when level_name()='CUSTOMER' then to_jsonb(i)-'cost' else to_jsonb(i) end) from sale_items i where sale_id=s.id) items,(select json_agg(f) from sale_confirmations f where sale_id=s.id) votes from sales s left join customers c on c.id=s.customer_id order by s.created desc",
      ),
      ledger: await q(
        "select *,created::date::text as day from ledger_entries order by created desc",
      ),
      payments: await q(
        "select *,created::date::text as day from payments order by created desc",
      ),
      cash: owner
        ? await q(
            "select *,created::date::text as day from cashbook_entries order by created desc",
          )
        : [],
    };
  const cash = async (n: number, kind: string, source = k) =>
    q(
      "insert into cashbook_entries(dairy_id,amount,kind,source) values($1,$2,$3,$4)",
      [d, n, kind, source],
    );
  const ledger = async (
    c: string,
    n: number,
    kind: string,
    sale: string | null = null,
  ) =>
    q(
      "insert into ledger_entries(dairy_id,customer_id,amount,kind,sale_id,reason) values($1,$2,$3,$4,$5,$6)",
      [d, c, n, kind, sale, b.reason || null],
    );
  const pay = async (
    c: string | null,
    n: number,
    mode: string,
    sale: string | null = null,
    ref = b.reference || null,
  ) => {
    await q(
      "insert into payments(dairy_id,id,customer_id,amount,mode,sale_id,reference) values($1,$2,$3,$4,$5,$6,$7)",
      [d, k, c, n, mode, sale, ref],
    );
    if (mode === "Cash") await cash(n, "Received");
    if (!sale && c) await ledger(c, -n, mode + " payment");
  };
  const post = async (s: any) => {
    // closing guard
    const rows = await q("select * from sale_items where sale_id=$1", [s.id]);
    for (const i of rows) {
      check(
        (
          await one(
            "select sum(quantity)::int n from stock_movements where variant=$1",
            [i.variant],
          )
        ).n >= i.quantity,
        "Insufficient stock",
      );
      await move(i.variant, -i.quantity, "Sale", s.id);
    }
    check(s.mode !== "Credit");
    if (s.mode === "Cash" || b.state === "Received")
      await pay(s.customer_id, s.total, s.mode, s.id, s.reference);
    await q("update sales set status='Confirmed',posted=now() where id=$1", [
      s.id,
    ]);
  };
  if (a === "sale") {
    check(staff);
    const c = b.customer
      ? await one("select * from customers where id=$1", [b.customer])
      : null;
    check(!b.customer || c);
    check(
      b.mode !== "Credit" || (c?.account && c.account !== user),
      "Credit needs a linked customer",
    );
    const products = await variants();
    const items = Object.entries(b.cart).map(([id, n]) => {
      const p = products.find((x) => x.id === id);
      check(p?.active && p.stock >= qty(n), "Check stock and quantities");
      return { ...p, n: qty(n) };
    });
    const total = items.reduce((n, p) => n + p.n * p.price, 0);
    check(total > 0, "Empty sale");
    const tender = b.mode === "Cash" ? money(b.tendered) : null;
    check(tender === null || tender >= total, "Insufficient cash");
    const s = await one(
      "insert into sales(dairy_id,id,actor,customer_id,mode,total,status,reference,tendered) values($1,$2,$3,$4,$5,$6,'Pending',$7,$8) returning *",
      [d, k, user, c?.id || null, b.mode, total, b.reference || null, tender],
    );
    for (const p of items)
      await q(
        "insert into sale_items(dairy_id,sale_id,variant,quantity,description,price,cost) values($1,$2,$3,$4,$5,$6,$7)",
        [d, k, p.id, p.n, p.name + " " + p.size, p.price, p.cost],
      );
    if (s.mode === "Credit")
      await q(
        "insert into notifications(dairy_id,sale_id,recipient,message) values($1,$2,$3,'Confirm sale')",
        [d, k, c.account],
      );
    else await post(s);
    return { id: k };
  }
  if (a === "vote" || a === "resolve" || a === "receive") {
    const s = await one("select * from sales where id=$1", [b.id]);
    check(s);
    if (a === "receive") {
      check(staff && s.mode === "UPI" && s.status === "Confirmed");
      await pay(
        s.customer_id,
        s.total,
        "UPI",
        s.id,
        b.reference || s.reference,
      );
      return;
    }
    if (a === "resolve") {
      check(
        owner && ["Pending", "Disputed"].includes(s.status) && str(b.reason),
      );
      await q("update sales set status='Cancelled' where id=$1", [s.id]);
      return;
    }
    check(
      s.status === "Pending" &&
        typeof b.yes === "boolean" &&
        (staff ? s.actor === user : s.actor !== user),
    );
    await q(
      "insert into sale_confirmations(dairy_id,sale_id,actor,party,answer) values($1,$2,$3,$4,$5)",
      [d, s.id, user, staff ? "Counter" : "Customer", b.yes],
    );
    if (!b.yes)
      await q("update sales set status='Disputed' where id=$1", [s.id]);
    else if (
      (
        await q(
          "select * from sale_confirmations where sale_id=$1 and answer",
          [s.id],
        )
      ).length === 2
    )
      await q("select confirm_credit($1)", [s.id]);
    return;
  }
  if (a === "dispute") {
    check(!staff);
    await q(
      "insert into disputes(dairy_id,sale_id,question) values($1,$2,$3)",
      [d, b.id, str(b.question)],
    );
    return;
  }
  if (a === "settle") {
    check(owner);
    check(
      await one(
        "update disputes set answer=$1 where id=$2 and answer is null returning id",
        [str(b.answer), b.id],
      ),
    );
    return;
  }
  if (a === "supplier") {
    check(owner);
    await q("insert into suppliers(dairy_id,name,phone) values($1,$2,$3)", [
      d,
      str(b.name),
      phone(),
    ]);
    return;
  }
  if (a === "supplierPay") {
    check(owner && ["Cash", "UPI"].includes(b.mode));
    await q(
      "insert into supplier_payments(dairy_id,supplier,amount,mode) values($1,$2,$3,$4)",
      [d, b.supplier, money(b.amount), b.mode],
    );
    if (b.mode === "Cash") await cash(-money(b.amount), "Supplier");
    return;
  }
  if (a === "purchase") {
    check(owner || member.inventory);
    await q(
      "insert into purchases(dairy_id,id,supplier,invoice) values($1,$2,$3,$4)",
      [d, k, b.supplier, str(b.invoice)],
    );
    for (const i of b.lines || [b]) {
      const row = await one(
        "insert into purchase_items(dairy_id,purchase,variant,quantity,cost) values($1,$2,$3,$4,$5) returning id",
        [d, k, i.variant, qty(i.quantity), money(i.cost)],
      );
      await q(
        "insert into stock_batches(dairy_id,item,batch,expiry) values($1,$2,$3,$4)",
        [d, row.id, str(i.batch), str(i.expiry)],
      );
      await move(i.variant, qty(i.quantity), "Purchase");
    }
    return;
  }
  if (a === "stock") {
    check((owner || member.inventory) && str(b.reason));
    check(
      ["Damage", "Return out", "Return in", "Increase", "Decrease"].includes(
        b.kind,
      ),
    );
    const delta =
      qty(b.quantity) * (["Increase", "Return in"].includes(b.kind) ? 1 : -1);
    check(
      (await variants()).find((p) => p.id === b.variant)?.stock + delta >= 0,
      "Insufficient stock",
    );
    await move(b.variant, delta, b.kind);
    return;
  }
  if (a === "payment") {
    check(staff && b.customer);
    await pay(b.customer, money(b.amount), b.mode);
    return;
  }
  check(owner);
  if (a === "adjust") {
    check(b.customer && str(b.reason));
    await ledger(
      b.customer,
      money(b.amount) * (b.kind === "Debit" ? 1 : -1),
      str(b.kind),
    );
    return;
  }
  if (a === "expense") {
    check(["Cash", "UPI"].includes(b.mode));
    await q(
      "insert into expenses(dairy_id,amount,reason,mode) values($1,$2,$3,$4)",
      [d, money(b.amount), str(b.reason), b.mode],
    );
    if (b.mode === "Cash") await cash(-money(b.amount), "Expense");
    return;
  }
  if (a === "cash") {
    check(["Opening", "Refund", "Deposit"].includes(b.kind) && str(b.reason));
    await cash(money(b.amount) * (b.kind === "Opening" ? 1 : -1), b.kind);
    return;
  }
  if (a === "close") {
    await q(
      "insert into closings(dairy_id,opening,expected,actual) select $1,coalesce(sum(amount) filter(where kind='Opening'),0),coalesce(sum(amount),0),$2 from cashbook_entries where created::date=current_date",
      [d, money(b.actual)],
    );
    return;
  }
  if (a === "invoice") {
    check(
      b.customer &&
        str(b.start) <= str(b.end) &&
        (await one(
          "select 1 where $1::date<current_date or ($1::date=current_date and exists(select from closings where day=current_date))",
          [b.end],
        )),
      "End on a closed day or earlier",
    );
    const range = [b.customer, b.start, b.end];
    check(
      !(await one(
        "select id from invoices where customer_id=$1 and start_date<=$3::date and end_date>=$2::date",
        range,
      )),
      "Period overlaps an approved bill",
    );
    await q(
      "insert into invoices(dairy_id,id,customer_id,start_date,end_date,opening,closing) select $4,$5,$1,$2::date,$3::date,coalesce(sum(amount) filter(where created::date<$2::date),0),coalesce(sum(amount),0) from ledger_entries where customer_id=$1 and created::date<=$3::date",
      [...range, d, k],
    );
    await q(
      "insert into invoice_items(dairy_id,invoice,snapshot) select $4,$5,to_jsonb(l) from ledger_entries l where customer_id=$1 and created::date between $2 and $3",
      [...range, d, k],
    );
    await q(
      "insert into invoice_items(dairy_id,invoice,snapshot) select $4,$5,to_jsonb(s)||jsonb_build_object('items',(select json_agg(to_jsonb(i)-'cost') from sale_items i where sale_id=s.id),'received',exists(select from payments where sale_id=s.id)) from sales s where customer_id=$1 and posted::date between $2 and $3",
      [...range, d, k],
    );
    return;
  }
  if (a === "staff") {
    check(
      target &&
        (b.email || phone()) &&
        (!subscription ||
          subscription.staff_limit == null ||
          team.length < subscription.staff_limit),
      "Check existing login and staff limit",
    );
    await q("insert into dairy_members values($1,$2,'COUNTER_STAFF',$3)", [
      d,
      target.id,
      b.inventory === "Yes",
    ]);
    return;
  }
  if (a === "remove") {
    await q("delete from dairy_members where id=$1 and role='COUNTER_STAFF'", [
      b.id,
    ]);
    return;
  }
  // operations
  throw Error("Unknown operation");
}
