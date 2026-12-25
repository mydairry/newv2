// All test data is fictional; generated telephone identifiers are never contacted.
import { account, handleHelp } from "./local-auth";
import type { Query } from "./engine";
import { dailyCash, receivables } from "./accounts";
import postgres from "postgres";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { run } from "./engine";
const fixturePhone = (i: number) => "6" + "0".repeat(8) + String(i);
async function main() {
  const conn = process.env.EMPTY_TEST_DATABASE;
  const sql = conn ? postgres(conn, { prepare: false }) : null;
  const db = sql
    ? {
        exec: (s: string) => sql.unsafe(s).simple(),
        query: (s: string, p: any[]) => sql.unsafe(s, p),
        transaction: (cb: (t: any) => Promise<any>) =>
          sql.begin(async (t) =>
            cb({
              query: async (s: string, p: any[]) => ({
                rows: Array.from(await t.unsafe(s, p)),
              }),
            }),
          ),
        close: () => sql.end(),
      }
    : new PGlite();
  await db.exec(readFileSync("schema.sql", "utf8"));
  const authCall = (b: any, cookie = "") =>
    db.transaction(async (t) => {
      const q: Query = async (s, p) => (await t.query(s, p)).rows;
      return (await account(q, b, cookie)) as any;
    });
  const first = async () =>
    db.transaction(
      async (t) =>
        (await t.query(readFileSync("first-admin.sql", "utf8"))).rows as any[],
    );
  const setup = (await first())[0].private_setup_code;
  const root = {
    email: "admin@example.invalid",
    password: crypto.randomUUID(),
    action: "setup",
    code: setup,
  };
  const operator = await authCall(root);
  assert.ok(operator.raw);
  assert.ok((await authCall(root)).error);
  assert.equal((await first()).length, 0);
  const adminId = (await authCall({ action: "home" }, operator.raw)).user;
  const email = "member@example.invalid";
  const member = await authCall({
    action: "signup",
    email,
    password: crypto.randomUUID(),
  });
  const memberId = (await authCall({ action: "home" }, member.raw)).user;
  await authCall({ action: "help", email, note: "Test dairy" });
  const help = (
    await db.transaction(
      async (t) =>
        (await t.query("select id from md.login_help")).rows as any[],
    )
  )[0];
  const issueReset = (uid: string) =>
    db.transaction((t) =>
      handleHelp(async (s, p) => (await t.query(s, p)).rows, uid, {
        id: help.id,
        action: "issueCode",
        verified: true,
      }),
    );
  assert.ok((await issueReset(memberId)).error);
  const issued = await issueReset(adminId);
  assert.ok(issued.code);
  const reset = {
    action: "redeem",
    code: issued.code,
    email,
    password: crypto.randomUUID(),
  };
  assert.ok((await authCall(reset)).raw);
  assert.ok((await authCall(reset)).error);
  assert.ok((await authCall({ action: "home" }, member.raw)).expired);
  assert.ok((await authCall({ ...reset, action: "login" })).raw);
  const id = () => crypto.randomUUID(),
    u = id(),
    v = id(),
    w = id(),
    d = id(),
    other = id();
  await db.query(
    "insert into md.profiles values($1,concat('91','6',repeat('0',8),'1'),true),($2,concat('91','6',repeat('0',8),'2'),false),($3,concat('91','6',repeat('0',8),'3'),false)",
    [u, v, w],
  );
  await db.query(
    "insert into md.dairies(id,name,status) values($1,'Test Dairy A','Active'),($2,'Test Dairy B','Active')",
    [d, other],
  );
  await db.query(
    "insert into md.dairy_members values($1,$2,'DAIRY_OWNER',true)",
    [d, u],
  );
  await db.query(
    "insert into md.subscriptions values($1,'Professional',true,current_date+29)",
    [d],
  );
  const call = (action: string, data: any = {}, actor = u) =>
    db.transaction((t) =>
      run(async (s, p) => (await t.query(s, p)).rows, actor, {
        action,
        key: id(),
        dairy_id: d,
        ...data,
      }),
    );
  await assert.rejects(call("read", { dairy_id: other }), /Access denied/);
  assert.equal((await call("home")).memberships.length, 1);
  await db.query(
    "insert into md.customers(dairy_id,name,phone) values($1,'Test Customer Other',concat('91','6',repeat('0',8),'4'))",
    [other],
  );
  assert.equal((await call("read")).customers.length, 0);
  await call("join", { name: "Test Customer A", address: "Example address" }, v);
  const req = (await call("read")).requests[0];
  await assert.rejects(call("approve", { id: req.id }, w));
  await call("approve", { id: req.id });
  const cust = (await call("read", {}, v)).customers[0].id;
  const item = id();
  await call("product", {
    key: item,
    name: "Milk",
    size: "1 L",
    category: "Milk",
    sku: "M1",
    price: 60,
    cost: 50,
    minimum: 3,
    quantity: 10,
  });
  await assert.rejects(call("product", {}, v), /Access denied/);
  assert.equal((await call("read")).products[0].stock, 10);
  const order = { customer: cust, mode: "Credit", cart: { [item]: 1 } };
  const sale = await call("sale", order);
  await call("vote", { ...sale, yes: true });
  await assert.rejects(call("vote", { ...sale, yes: true }));
  assert.equal((await call("read")).ledger.length, 0);
  await call("vote", { ...sale, yes: true }, v);
  assert.equal((await call("read", {}, v)).ledger[0].amount, 6000);
  await call("dispute", { id: sale.id, question: "Check quantity" }, v);
  const issue = (await call("read")).disputes[0];
  await assert.rejects(call("settle", { id: issue.id, answer: "OK" }, v));
  await call("settle", { id: issue.id, answer: "Confirmed quantity" });
  assert.equal((await call("read", {}, v)).sales[0].items[0].cost, undefined);
  const bad = await call("sale", order);
  await call("vote", { ...bad, yes: false }, v);
  assert.equal((await call("read")).sales[0].status, "Disputed");
  const half = id();
  await call("product", {
    key: half,
    name: "Milk",
    size: "500 ml",
    category: "Milk",
    sku: "M2",
    price: 30,
    cost: 25,
    minimum: 3,
    quantity: 10,
  });
  const walk = { key: id(), mode: "Cash", cart: { [half]: 1 }, tendered: 50 };
  await call("staff", { phone: fixturePhone(3) });
  const both = await Promise.allSettled([
    call("sale", walk),
    call("sale", walk, w),
  ]);
  assert.equal(both.filter((x) => x.status === "fulfilled").length, 1);
  await call("remove", { id: w });
  await call("sale", { ...order, mode: "UPI", state: "Received" });
  const snapshot = await call("read");
  assert.equal(
    (await call("read", { revision: snapshot.revision })).unchanged,
    true,
  );
  assert.equal(snapshot.cash.length, 1);
  assert.equal(snapshot.cash[0].amount, 3000);
  assert.equal(snapshot.ledger.length, 1);
  assert.equal(snapshot.payments.length, 2);
  assert.deepEqual(
    snapshot.products.map((x: any) => x.stock),
    [8, 9],
  );
  await call("supplier", { name: "Test Supplier", phone: fixturePhone(5) });
  const inward = {
    supplier: (await call("read")).suppliers[0].id,
    invoice: "TEST-INVOICE-001",
    variant: item,
    quantity: 100,
    cost: 48,
    batch: "B1",
    expiry: "2030-05-01",
  };
  await assert.rejects(call("purchase", inward, v));
  await call("purchase", inward);
  assert.equal((await call("read")).products[0].stock, 108);
  await assert.rejects(call("purchase", inward));
  const reported = await call("sale", {
    mode: "UPI",
    cart: { [item]: 1 },
    state: "Reported",
  });
  assert.equal((await call("read")).payments.length, 2);
  await call("receive", reported);
  await assert.rejects(call("receive", reported));
  assert.equal((await call("read")).payments.length, 3);
  await db.query(
    "insert into md.ledger_entries(dairy_id,customer_id,amount,kind,created) values($1,$2,1000,'Opening',now()-interval '40 days')",
    [d, cust],
  );
  await call("payment", { customer: cust, amount: 20, mode: "Cash" });
  await call("expense", { amount: 5, mode: "Cash", reason: "Ice" });
  await assert.rejects(call("close", { actual: 45 }, v));
  await call("close", { actual: 45 });
  await assert.rejects(call("sale", { ...walk, key: id() }));
  assert.equal((await call("read")).monthly[0].balance, 5000);
  const today = (await call("read")).today;
  await call("invoice", {
    customer: cust,
    start: today.slice(0, 8) + "01",
    end: today,
  });
  const billed = await call("read", {}, v);
  assert.equal(billed.invoices[0].previous, 1000);
  assert.equal(billed.invoices[0].balance, 5000);
  assert.equal(billed.invoices[0].lines.length, 4);
  assert.equal((await call("read")).closings[0].expected, 4500);
  await assert.rejects(call("platform", {}, v));
  await call("register", { name: "Test Dairy C" }, w);
  assert.equal((await call("platform")).shops.length, 3);
  await call("staff", { phone: fixturePhone(3) });
  await assert.rejects(
    call(
      "stock",
      { quantity: 1, kind: "Damage", variant: item, reason: "Leak" },
      w,
    ),
  );
  await call("remove", { id: w });
  await assert.rejects(call("read", {}, w));
  const third = (await call("platform")).shops.find(
    (s: any) => s.name === "Test Dairy C",
  ).id;
  const change = (status: string) =>
    call("subscription", { status, dairy_id: third });
  await change("Active");
  const info = () => call("read", { dairy_id: third }, w);
  const trial = (await info()).subscription;
  assert.equal(trial.days, 30);
  assert.equal(trial.staff_limit, null);
  await change("Suspended");
  await assert.rejects(info());
  await change("Active");
  assert.equal((await info()).subscription.until_day, trial.until_day);
  const request = {
    dairy_id: third,
    months: 1,
    plan: "Growth",
    contact: "Test contact",
  };
  await call("requestPlan", request, w);
  await assert.rejects(call("requestPlan", request, w));
  const payOrder = {
    dairy_id: third,
    id: (await info()).orders[0].id,
    amount: 999,
    method: "Cash",
    receipt: "TEST-RECEIPT-1",
    confirm: "Received",
  };
  await assert.rejects(call("assign", payOrder, w));
  await assert.rejects(call("assign", { ...payOrder, amount: 500 }));
  await call("assign", payOrder);
  await assert.rejects(call("assign", payOrder));
  assert.equal((await info()).subscription.trial, true);
  assert.equal(
    Date.parse((await info()).receipts[0].first) - Date.parse(trial.until_day),
    86400000,
  );
  await db.query(
    "update md.subscriptions set ends=current_date-1 where dairy_id=$1",
    [d],
  );
  await assert.rejects(call("brand", { name: "Example Brand" }));
  await call("requestPlan", {
    ...request,
    dairy_id: d,
    months: 12,
    plan: "Starter",
  });
  const annual = {
    ...payOrder,
    dairy_id: d,
    id: (await call("read")).orders[0].id,
    amount: 4999,
  };
  await assert.rejects(call("assign", annual));
  await call("assign", { ...annual, receipt: "TEST-RECEIPT-2" });
  const paid = await call("read");
  assert.equal(paid.subscription.trial, false);
  assert.equal(paid.subscription.plan, "Starter");
  assert.equal(paid.subscription.customer_limit, 150);
  assert.equal(paid.subscription.staff_limit, 1);
  assert.equal(paid.receipts[0].first, paid.today);
  await assert.rejects(call("brand", { name: "Example Brand" }));
  await call("requestPlan", { ...request, dairy_id: d });
  await call("decline", {
    id: (await call("read")).orders[0].id,
    reason: "No payment",
  });
  assert.equal((await call("read")).orders[0].status, "Declined");
  const planChange = {
    key: id(),
    name: "Starter",
    fee: 890,
    yearly: 8900,
    trial: 14,
    limit: 4,
    features: "POS",
  };
  await assert.rejects(call("plan", planChange, v));
  await call("plan", planChange);
  assert.equal(
    (await call("platform")).plans.find((p: any) => p.name === "Starter").fee,
    890,
  );
  await assert.rejects(call("plan", { ...planChange, fee: 100 }));
  assert.equal(
    (await call("platform")).plans.find((p: any) => p.name === "Starter").fee,
    890,
  );
  assert.deepEqual(
    receivables([
      { customer_id: u, amount: 5000 },
      { customer_id: v, amount: -1000 },
    ]),
    { outstanding: 5000, advances: 1000 },
  );
  const daily = dailyCash(
    [
      { day: "2026-01-01", kind: "Opening", amount: 10000 },
      { day: "2026-01-01", kind: "Received", amount: 2000 },
      { day: "2026-01-02", kind: "Opening", amount: 12000 },
    ],
    [],
  );
  assert.deepEqual(
    daily.map((x) => x.expected),
    [12000, 12000],
  );
  await db.close();
  console.log("passed");
}
main();
