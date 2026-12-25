// Fictional local-development records only. Generated test phone identifiers are never contacted.
import { PGlite } from "@electric-sql/pglite";
import { run } from "./engine";
export const demoId = (i: number) => "10000000-0000-4000-8000-00000000000" + i;
export async function seed(db: PGlite) {
  const call = (action: string, data: any = {}, i = 1) =>
    db.transaction((t) =>
      run(async (s, p) => (await t.query(s, p)).rows, demoId(i), {
        action,
        key: crypto.randomUUID(),
        dairy_id: "20000000-0000-4000-8000-000000000001",
        ...data,
      }),
    );
  for (const [i, name] of ["Demo Whole Milk", "Demo Toned Milk", "Demo Curd", "Demo Buttermilk"].entries())
    for (const n of [1, 2]) {
      const price = [32, 38, 28, 36][i] * n;
      await call("product", {
        name,
        category: "Milk",
        sku: "MD-" + i + n,
        size: n === 1 ? "500 ml" : "1 litre",
        price,
        cost: price - 4 * n,
        minimum: 25,
        quantity: i === 3 ? 30 : 250,
      });
    }
  for (const [i, name] of ["Demo Customer A", "Demo Customer B", "Demo Customer C", "Demo Customer D"].entries())
    await call("customer", { name, phone: "6" + "0".repeat(8) + String(i + 3), address: "Example address" });
  const { customers, products } = await call("read");
  await call("cash", { kind: "Opening", amount: 1200, reason: "Float" });
  for (let i = 0; i < 38; i++) {
    const mode = ["Credit", "Cash", "UPI", "Cash", "UPI"][i % 5];
    const s = await call("sale", {
      cart: { [products[i % 8].id]: 1 + ((i * 7) % 6) },
      mode,
      tendered: 500,
      state: "Received",
      customer: i % 5 === 1 ? null : customers[i % 5].id,
    });
    if (mode === "Credit") {
      await call("vote", { ...s, yes: true });
      await call("vote", { ...s, yes: true }, 2);
    }
    const back = Math.floor(
      ((37 - i) *
        Math.max(0, (new Date(Date.now() + 19800000).getUTCHours() - 5) * 60)) /
        38,
    );
    await db.query(
      "update sales set posted=posted-make_interval(mins=>$1),created=created-make_interval(mins=>$1) where id=$2",
      [back, s.id],
    );
    for (const t of [
      "sale_confirmations",
      "ledger_entries",
      "payments",
      "sale_items",
      "notifications",
    ])
      await db.query(
        "update " +
          t +
          " set created=created-make_interval(mins=>$1) where sale_id=$2",
        [back, s.id],
      );
    await db.query(
      "update cashbook_entries set created=created-make_interval(mins=>$1) where source=$2",
      [back, s.id],
    );
  }
}
