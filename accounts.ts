export function receivables(
  entries: { customer_id: string; amount: number }[],
) {
  const balances = new Map<string, number>();
  for (const e of entries)
    balances.set(e.customer_id, (balances.get(e.customer_id) ?? 0) + e.amount);
  let outstanding = 0,
    advances = 0;
  for (const n of balances.values())
    if (n > 0) outstanding += n;
    else advances -= n;
  return { outstanding, advances };
}
export function dailyCash(
  entries: { day: string; kind: string; amount: number }[],
  closings: { date: string; actual: number }[],
) {
  const days = new Map<
    string,
    { opening: number; expected: number; actual?: number }
  >();
  for (const c of closings)
    days.set(c.date, { opening: 0, expected: 0, actual: c.actual });
  for (const e of entries) {
    const row = days.get(e.day) ?? { opening: 0, expected: 0 };
    if (e.kind === "Opening") row.opening += e.amount;
    row.expected += e.amount;
    days.set(e.day, row);
  }
  return [...days]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, row]) => ({ date, ...row }));
}
