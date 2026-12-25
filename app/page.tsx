"use client";
import { dailyCash, receivables } from "../accounts";
import { translate } from "./words";
import { useState, useEffect, useRef, Fragment } from "react";

import {
  LayoutDashboard,
  Monitor,
  Users,
  Milk,
  Boxes,
  Truck,
  ReceiptText,
  Wallet,
  CreditCard,
  FileText,
  ChartNoAxesCombined,
  UserRoundCog,
  Settings,
  Store,
  ChevronDown,
  Bell,
  Plus,
  IndianRupee,
  Banknote,
  QrCode,
  BookOpen,
  ArrowRight,
  CalendarDays,
  Menu,
  X,
  Search,
  Minus,
  Check,
  TriangleAlert,
  ChevronRight,
  LogOut,
  Shield,
  Clock3,
} from "lucide-react";
// Dedicated non-commercial personal demo branch; never use for real customer data.
const demo = true;
const names = [
  "Dashboard",
  "Counter POS",
  "Customers",
  "Products",
  "Stock",
  "Purchases",
  "Sales",
  "Payments",
  "Cashbook",
  "Monthly Bills",
  "Reports",
  "Staff",
  "Settings",
  "Platform",
  "My account",
];
const icons = [
  LayoutDashboard,
  Monitor,
  Users,
  Milk,
  Boxes,
  Truck,
  ReceiptText,
  Wallet,
  CreditCard,
  FileText,
  ChartNoAxesCombined,
  UserRoundCog,
  Settings,
  Shield,
  BookOpen,
];
const labels: any = {
  English: names,
  ગુજરાતી:
    "ડેશબોર્ડ|કાઉન્ટર|ગ્રાહકો|ઉત્પાદનો|સ્ટોક|ખરીદી|વેચાણ|ચુકવણી|રોકડ ખાતું|માસિક બિલ|અહેવાલ|કર્મચારી|સેટિંગ્સ|પ્લેટફોર્મ|મારું ખાતું".split(
      "|",
    ),
  हिन्दी:
    "डैशबोर्ड|काउंटर|ग्राहक|उत्पाद|स्टॉक|खरीद|बिक्री|भुगतान|रोकड़ बही|मासिक बिल|रिपोर्ट|कर्मचारी|सेटिंग्स|प्लेटफ़ॉर्म|मेरा खाता".split(
      "|",
    ),
};
const modes = ["Cash", "UPI", "Credit"],
  colors = ["#07845f", "#6387e9", "#f5af47"];
const rs = (n: number) =>
  "₹" + (n / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
type Row = Record<string, any>;
const sum = (r: Row[], field = "amount") =>
  r.reduce((n, x) => n + Number(x[field]), 0);
const stamp = (s: string) =>
  new Date(s).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
const logo = (
  <div className="logo">
    <img width="37" src="/icon.svg" />
    MultiDairy
  </div>
);
const uid = (n: number) => "10000000-0000-4000-8000-00000000000" + n;
const empty: Row[] = [];
const tag = (s: string) => <span className={"tag " + s}>{s}</span>;
function Table({ cols, rows }: { cols: string; rows: any[][] }) {
  return (
    <div className="overflow">
      <table>
        <thead>
          <tr>
            {cols.split("|").map((x) => (
              <th key={x}>{x}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>No entries yet</p>}
    </div>
  );
}
export default function App() {
  const [token, T] = useState(""),
    [home, H] = useState<Row>({}),
    [d, D] = useState(""),
    [data, S] = useState<Row>({}),
    [page, P] = useState(0),
    [modal, M] = useState<Row | null>(null),
    [msg, N] = useState(""),
    [busy, B] = useState(false),
    [open, O] = useState(false),
    [lang, L] = useState("English"),
    [access, setAccess] = useState("Sign in"),
    [adminPage, setAdminPage] = useState(false),
    [cart, C] = useState<Row>({}),
    [customer, U] = useState(""),
    [mode, V] = useState("Cash"),
    [search, F] = useState(""),
    [period, R] = useState("Today"),
    [start, J] = useState(""),
    [end, K] = useState(""),
    [amt, W] = useState(""),
    [filter, G] = useState("All");
  const revision = useRef("");
  const lock = useRef(false),
    gen = useRef(0),
    key = useRef("");
  const shop = home.memberships?.find((x: Row) => x.id === d);
  const owner = shop?.role === "DAIRY_OWNER",
    client = shop?.role === "CUSTOMER",
    inv = owner || shop?.inventory;
  useEffect(() => {
    function hot(e: KeyboardEvent) {
      if (e.key === "F2" && shop && !client) {
        e.preventDefault();
        go(1);
      }
    }
    window.addEventListener("keydown", hot);
    return () => window.removeEventListener("keydown", hot);
  }, [shop, client]);
  const nav = labels[lang],
    t = translate(lang);
  useEffect(() => {
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    L(localStorage.lang in labels ? localStorage.lang : "English");
  }, []);
  useEffect(() => {
    document.documentElement.lang =
      lang === "ગુજરાતી" ? "gu" : lang === "हिन्दी" ? "hi" : "en";
  }, [lang]);
  useEffect(() => {
    setAdminPage(location.pathname === "/admin");
    if (demo) T(sessionStorage.demo || uid(1));
    else T("session");
  }, []);
  async function api(action: string, body: Row = {}) {
    const res = await fetch("/api", {
      method: "POST",
      headers: {
        ...(demo ? { Authorization: "Bearer " + token } : {}),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ action, dairy_id: d, ...body }),
    });
    if (res.status === 401) {
      T("");
      H({});
      choose("", {});
      throw Error("");
    }
    const j = await res.json();
    if (!res.ok) throw Error(j.error);
    return j;
  }
  function go(i: number) {
    P(i);
    O(false);
    M(null);
    F("");
    G("All");
    N("");
    R("Today");
  }
  function choose(id: string, h = home) {
    gen.current++;
    revision.current = "";
    D(id);
    S({});
    C({});
    U("");
    V("Cash");
    go(
      h.memberships?.find((x: Row) => x.id === id)?.role === "CUSTOMER"
        ? 14
        : 0,
    );
  }
  async function refresh() {
    const n = ++gen.current;
    const h = await api("home");
    if (n !== gen.current) return;
    H(h);
    if (adminPage && h.profile.admin && page !== 13) {
      go(13);
      return;
    }
    if (adminPage && !h.profile.admin) return;
    if (page === 13) {
      revision.current = "";
      const j = await api("platform");
      if (n === gen.current) S(j);
      return;
    }
    if (!d) {
      const active = h.memberships.find((x: Row) => x.status === "Active");
      if (active) choose(active.id, h);
      return;
    }
    if (!h.memberships.some((x: Row) => x.id === d && x.status === "Active")) {
      choose("", h);
      return;
    }
    const j = await api("read", { revision: revision.current });
    if (n === gen.current && !j.unchanged) {
      revision.current = j.revision;
      S(j);
    }
  }
  useEffect(() => {
    if (!token) return;
    const read = () => {
      if (!lock.current) refresh().catch((e) => N(e.message));
    };
    read();
    const t = setInterval(read, 6000);
    return () => {
      clearInterval(t);
      gen.current++;
    };
  }, [token, d, page === 13, adminPage]);
  async function send(action: string, body: Row = {}, stable = "") {
    if (lock.current) return;
    lock.current = true;
    B(true);
    N("");
    try {
      const r = await api(action, {
        ...body,
        key: stable || crypto.randomUUID(),
      });
      if (action === "sale") {
        C({});
        U("");
        W("");
        key.current = "";
        M({ receipt: r.id });
      } else M(null);
      await refresh();
      N(
        action === "sale"
          ? "Sale saved"
          : action === "join"
            ? "Request submitted"
            : "Saved",
      );
      setTimeout(
        () =>
          N((last) =>
            ["Saved", "Sale saved", "Request submitted"].includes(last)
              ? ""
              : last,
          ),
        3500,
      );
    } catch (e: any) {
      N(e.message);
    } finally {
      lock.current = false;
      B(false);
    }
  }
  async function logout() {
    if (demo) {
      sessionStorage.demo = "";
      T("");
    } else {
      await api("logout");
      location.replace(adminPage ? "/admin" : "/login");
      return;
    }
    H({});
    choose("", {});
  }
  const demoSwitch = demo && (
    <select
      aria-label="Demo identity"
      value={token}
      onChange={(e) => {
        sessionStorage.demo = e.target.value;
        location.reload();
      }}
    >
      {!token && <option value="">Demo account</option>}
      {["Owner", "Customer", "Staff"].map((s, i) => (
        <option key={s} value={uid(i + 1)}>
          Demo · {s}
        </option>
      ))}
    </select>
  );
  const toast = msg && (
    <button className="toast" role="status" onClick={() => N("")}>
      {msg} <X size={16} />
    </button>
  );
  if (adminPage && token && home.profile && !home.profile.admin)
    return (
      <main className="center">
        <section>
          {logo}
          <p>Super Admin access required.</p>
          <button onClick={logout}>{t("Sign out")}</button>{" "}
          <a href="/login">My dairies</a>
        </section>
      </main>
    );
  if (!token) {
    const modes: Record<string, string> = {
      "Sign in": "login",
      "First admin setup": "setup",
      "Create account": "signup",
      "Need help?": "help",
      "Use reset code": "redeem",
    };
    const mode = modes[access];
    return (
      <main className="center">
        <section>
          {logo}
          <p>તમારી ડેરી, તમારો હિસાબ.</p>
          {demoSwitch}
          {!demo && (
            <>
              <h2>
                {adminPage ? "Super Admin · " : ""}
                {access}
              </h2>
              {mode === "setup" && (
                <p>
                  Use the private code generated by first-admin.sql. Choose an
                  unused email to identify your admin account.
                </p>
              )}
              {mode === "help" && (
                <p>
                  Request a password reset. Your admin will verify your identity
                  before issuing a private code. Never include a password.
                </p>
              )}
              {mode === "signup" && (
                <p>
                  Use your email as your MultiDairy login ID. Choose a separate
                  password for this app.
                </p>
              )}
              <form
                key={mode}
                onSubmit={async (e) => {
                  e.preventDefault();
                  B(true);
                  N("");
                  try {
                    const fields = Object.fromEntries(
                      new FormData(e.currentTarget),
                    );
                    if (mode !== "login" && fields.repeat !== fields.password)
                      throw Error("Passwords do not match");
                    const r = await api(mode, {
                      email: fields.email,
                      password: fields.password,
                      code: fields.code,
                      note: fields.note,
                      adminPage,
                    });
                    if (r.notice) {
                      setAccess("Use reset code");
                      N(r.notice);
                    } else location.replace(adminPage ? "/admin" : "/login");
                  } catch (e: any) {
                    N(e.message);
                  } finally {
                    B(false);
                  }
                }}
              >
                <label>
                  Email ID
                  <input
                    required
                    name="email"
                    type="email"
                    autoComplete="username"
                  />
                </label>
                {["setup", "redeem"].includes(mode) && (
                  <label>
                    {mode === "setup"
                      ? "Private setup code"
                      : "Single-use reset code"}
                    <input
                      required
                      name="code"
                      autoComplete="one-time-code"
                      type="password"
                    />
                  </label>
                )}
                {mode === "help" ? (
                  <label>
                    Name and dairy
                    <input name="note" required maxLength={300} />
                  </label>
                ) : (
                  <>
                    <label>
                      {mode === "login"
                        ? "Password"
                        : "New password · 12–128 characters"}
                      <input
                        type="password"
                        required
                        minLength={12}
                        maxLength={128}
                        name="password"
                        autoComplete={
                          mode === "login" ? "current-password" : "new-password"
                        }
                      />
                    </label>
                    {mode !== "login" && (
                      <label>
                        Confirm password
                        <input
                          type="password"
                          name="repeat"
                          required
                          autoComplete="new-password"
                        />
                      </label>
                    )}
                  </>
                )}
                <button disabled={busy}>
                  {mode === "help"
                    ? "Submit help ticket"
                    : mode === "setup"
                      ? "Create Super Admin"
                      : mode === "redeem"
                        ? "Save new password"
                        : access}
                </button>
              </form>
              <div className="row">
                {Object.keys(modes)
                  .filter(
                    (x) =>
                      x !== access &&
                      (adminPage
                        ? ["login", "setup"].includes(modes[x])
                        : modes[x] !== "setup"),
                  )
                  .map((x) => (
                    <button
                      className="plain"
                      key={x}
                      onClick={() => {
                        N("");
                        setAccess(x);
                      }}
                    >
                      {x}
                    </button>
                  ))}
              </div>
              <hr />
              <a href={adminPage ? "/login" : "/admin"}>
                {adminPage ? "Dairy sign in" : "Super Admin sign in"}
              </a>
            </>
          )}
          {toast}
        </section>
      </main>
    );
  }
  const {
    products = empty,
    customers = empty,
    sales = empty,
    ledger = empty,
    payments = empty,
    cash = empty,
    requests = empty,
    purchases = empty,
    suppliers = empty,
    today = "",
    expenses = empty,
    invoices = empty,
    shops = empty,
    plans = empty,
  }: Record<string, any> = data;
  const rows = (r: Row[], fn: (x: Row) => any) => r.map(fn);
  const options = (r: Row[], fn = (x: Row) => x.name) =>
    rows(r, (x) => [x.id, fn(x)]);
  const find = (r: Row[], id: string) => r.find((x) => x.id === id);
  const person = (id: string) => find(customers, id)?.name || t("Walk-in");
  const title = (p: Row) => p.name + " · " + p.size;
  const prod = (id: string) => title(find(products, id) || {});
  const people = options(customers, (c) => c.name + " · " + c.phone.slice(-10)),
    goods = options(products, title);
  const balance = (id: string) =>
    sum(ledger.filter((l: Row) => l.customer_id === id));
  const amount = (r: Row[], m: string) =>
    sum(
      r.filter((x) => x.mode === m),
      "total",
    );
  const pending = sales.filter(
    (x: Row) => x.status === "Pending" || x.status === "Disputed",
  );
  const low = products.filter((x: Row) => x.stock <= x.minimum);
  const issues: Row[] = data.disputes || [];
  const alerts =
    low.length +
    requests.length +
    pending.length +
    issues.filter((x) => !x.answer).length;
  function form(
    label: string,
    action: string,
    fields: Row,
    init: Row = {},
    extra: Row = {},
  ) {
    return (
      <form
        key={action + JSON.stringify(extra)}
        onSubmit={(e) => {
          e.preventDefault();
          send(
            action,
            { ...Object.fromEntries(new FormData(e.currentTarget)), ...extra },
            modal?.key,
          );
        }}
      >
        {Object.entries(fields).map(([name, spec]) => (
          <label key={name}>
            {(
              {
                phone: "Mobile (+91)",
                contact: "Phone or email for admin callback",
                months: "Billing period",
                receipt: "Unique receipt / transaction ID",
                confirm: "Payment check",
                limit: "Staff limit",
                customers: "Customer limit (blank for unlimited)",
                yearly: "Yearly ₹",
                reference: "Reference (optional)",
                qr: "Merchant QR image URL",
                logo: "Logo URL",
                minimum: "Low stock threshold",
                state: "Merchant status",
                customer: "Customer",
                tendered: "Cash received (₹)",
              } as Row
            )[name] || name}
            {Array.isArray(spec) ? (
              <select required name={name} defaultValue={init[name]}>
                {spec.map((x) =>
                  Array.isArray(x) ? (
                    <option key={x[0]} value={x[0]}>
                      {x[1]}
                    </option>
                  ) : (
                    <option key={x}>{x}</option>
                  ),
                )}
              </select>
            ) : (
              <input
                required={
                  !["reference", "logo", "qr", "customers", "limit"].includes(
                    name,
                  )
                }
                name={name}
                type={spec || "text"}
                min={spec === "number" ? 0 : undefined}
                step={spec === "number" ? "0.01" : undefined}
                defaultValue={init[name]}
              />
            )}
          </label>
        ))}
        <button disabled={busy}>{label}</button>
      </form>
    );
  }
  const launch = (
    label: string,
    action: string,
    fields: Row,
    init: Row = {},
    extra: Row = {},
  ) => (
    <button
      onClick={() => {
        N("");
        M({ label, action, fields, init, extra, key: crypto.randomUUID() });
      }}
    >
      {label}
    </button>
  );
  const join = (
    <>
      <h2>My dairies</h2>
      {home.memberships?.map((m: Row) => (
        <button
          className="soft"
          key={m.id}
          disabled={m.status !== "Active"}
          onClick={() => choose(m.id)}
        >
          {m.name} · {m.status}
        </button>
      ))}
      <hr />
      {form("Request membership", "join", {
        dairy_id: options(home.directory || []),
        ...(!home.profile?.phone ? { phone: "tel" } : {}),
        name: "",
        address: "",
      })}
      <hr />
      {form("Register dairy", "register", { name: "" })}
      {home.profile?.admin && <button onClick={() => go(13)}>Platform</button>}
      <button className="plain" onClick={logout}>
        {t("Sign out")}
      </button>
    </>
  );
  if (!shop && page !== 13)
    return (
      <main className="center">
        <section>
          {logo}
          {home.profile ? join : "Loading…"}
          {toast}
        </section>
      </main>
    );
  const inRange = (x: Row) =>
    period === "Today"
      ? x.day === today
      : period === "Month"
        ? x.day.startsWith(today.slice(0, 7))
        : (!start || x.day >= start) && (!end || x.day <= end);
  const confirmed = sales.filter((s: Row) => s.status === "Confirmed");
  const selected = confirmed.filter(inRange),
    total = sum(selected, "total");
  const filtered = cash.filter(inRange);
  const daily = dailyCash(
    filtered,
    (data.closings || []).filter((x: Row) => inRange({ day: x.date })),
  );
  const debts = receivables(ledger);
  const datepick = (
    <div className="row">
      <CalendarDays size={17} />
      <select value={period} onChange={(e) => R(e.target.value)}>
        {["Today", "Month", "Custom"].map((x) => (
          <option key={x} value={x}>
            {t(x)}
          </option>
        ))}
      </select>
      {period === "Custom" && (
        <>
          <input
            type="date"
            value={start}
            onChange={(e) => J(e.target.value)}
          />
          <input type="date" value={end} onChange={(e) => K(e.target.value)} />
        </>
      )}
    </div>
  );
  const stats = (obj: Row) => (
    <div className="stats">
      {Object.entries(obj).map(([s, n]) => (
        <section key={s}>
          <small>{s}</small>
          <strong>{n}</strong>
        </section>
      ))}
    </div>
  );
  const receipt = (s: Row) => (
    <div className="receipt">
      <h2>{shop?.name}</h2>
      <small>{s.id}</small>
      <p>
        {stamp(s.created)} · {s.name || t("Walk-in")}
      </p>
      {tag(s.mode)} {tag(s.status)}{" "}
      {s.mode === "UPI" && (s.received ? "Recorded received" : "Reported only")}{" "}
      {s.reference}
      {rows(s.items, (i) => (
        <p className="between" key={i.id}>
          {i.description} × {i.quantity}
          <b>{rs(i.quantity * i.price)}</b>
        </p>
      ))}
      <hr />
      <h2>Total {rs(s.total)}</h2>
      {s.tendered && (
        <p>
          Cash {rs(s.tendered)} · Change {rs(s.tendered - s.total)}
        </p>
      )}
      {rows(s.votes || [], (v) => (
        <p key={v.id}>
          {v.party} · {v.answer ? "Yes" : "No"} · {stamp(v.created)}
        </p>
      ))}
      {s.status === "Pending" && (
        <>
          <p>
            {s.overdue
              ? "Overdue · owner review"
              : "Awaiting mutual confirmation · 2 min"}
          </p>
          {(client || s.actor === home.profile.id) &&
            !s.votes?.some((v: Row) => v.actor === home.profile.id) && (
              <div className="row">
                <button onClick={() => send("vote", { id: s.id, yes: true })}>
                  {t("Yes, confirm")}
                </button>
                <button
                  className="red"
                  onClick={() => send("vote", { id: s.id, yes: false })}
                >
                  {t("No, dispute")}
                </button>
              </div>
            )}
        </>
      )}
      {owner &&
        ["Pending", "Disputed"].includes(s.status) &&
        form("Cancel with reason", "resolve", { reason: "" }, {}, { id: s.id })}
      {!client &&
        s.mode === "UPI" &&
        !s.received &&
        form("Record UPI received", "receive", { reference: "" }, s, {
          id: s.id,
        })}
      {client &&
        s.status === "Confirmed" &&
        !issues.some((x) => x.sale_id === s.id) &&
        form("Submit dispute", "dispute", { question: "" }, {}, { id: s.id })}
      {rows(
        issues.filter((x) => x.sale_id === s.id),
        (x) => (
          <div key={x.id}>
            <p>Dispute · {x.question}</p>
            {x.answer ||
              (owner &&
                form(
                  "Resolve dispute",
                  "settle",
                  { answer: "" },
                  {},
                  { id: x.id },
                ))}
          </div>
        ),
      )}
      <button className="soft" onClick={() => window.print()}>
        {t("Print / PDF")}
      </button>
    </div>
  );
  const saleTable = (r: Row[]) => (
    <Table
      cols="Customer|Time|Mode|Amount|Status| "
      rows={rows(r, (s) => [
        <b>{s.name || t("Walk-in")}</b>,
        stamp(s.created),
        tag(s.mode),
        rs(s.total),
        tag(
          s.overdue
            ? "Overdue"
            : s.mode === "UPI" && !s.received
              ? "Reported"
              : s.status,
        ),
        <button className="plain" onClick={() => M({ receipt: s.id })}>
          {t("View")} <ChevronRight size={14} />
        </button>,
      ])}
    />
  );
  const buckets = Array.from(
    { length: period === "Today" ? 12 : 7 },
    (_, i) => {
      const day = new Date(
        Date.parse((period === "Custom" && end) || today || "2025-01-01") -
          (6 - i) * 86400000,
      )
        .toISOString()
        .slice(0, 10);
      const group =
        period === "Today"
          ? selected.filter(
              (s: Row) =>
                Math.floor(
                  new Date(Date.parse(s.posted) + 19800000).getUTCHours() / 2,
                ) === i,
            )
          : selected.filter((s: Row) => s.day === day);
      return {
        label:
          period === "Today"
            ? String(i * 2).padStart(2, "0") + ":00"
            : day.slice(5),
        values: modes.map((m) => amount(group, m)),
        n: sum(group, "total"),
      };
    },
  );
  const max = Math.max(400, ...buckets.map((x) => x.n)),
    step = Math.ceil(max / 40000) * 10000;
  const pct = (m: string) => (total ? (amount(selected, m) * 100) / total : 0);
  const dashboard = (
    <>
      <div className="cards">
        {["Total sales", "Cash sales", "UPI sales", "Credit sales"].map(
          (name, i) => {
            const Icon = [IndianRupee, Banknote, QrCode, BookOpen][i],
              r = i
                ? selected.filter((x: Row) => x.mode === modes[i - 1])
                : selected;
            return (
              <section key={name}>
                <div className="row">
                  <span className={"square " + modes[i - 1]}>
                    <Icon size={20} />
                  </span>
                  {t(name)}
                </div>
                <strong>{rs(sum(r, "total"))}</strong>
                <small>
                  {r.length} {t("transactions")}
                </small>
              </section>
            );
          },
        )}
      </div>
      <div className="split">
        <section>
          <div className="between">
            <h2>{t("Sales overview")}</h2>
            <small>
              {period === "Today" ? t("Every 2 hours") : "Last 7 days in range"}
            </small>
          </div>
          <div className="row legend">
            {modes.map((m, i) => (
              <small key={m}>
                <i style={{ background: colors[i] }} />
                {t(m)}
              </small>
            ))}
          </div>
          <div className="plot">
            {[4, 3, 2, 1, 0].map((n) => (
              <div
                key={n}
                style={{ bottom: n * 25 + "%" }}
                className="gridline"
              >
                <small>{rs(n * step)}</small>
              </div>
            ))}
            {buckets.map((x) => (
              <div
                className="bar"
                key={x.label}
                title={x.label + " · " + rs(x.n)}
              >
                {x.values.map((v, i) => (
                  <div
                    key={i}
                    style={{
                      height: (v / (4 * step)) * 100 + "%",
                      background: colors[i],
                    }}
                  />
                ))}
                <small>{x.label}</small>
              </div>
            ))}
          </div>
        </section>
        <section>
          <h2>{t("Sales by payment mode")}</h2>
          <div
            className="ring"
            style={{
              background: total
                ? "conic-gradient(" +
                  colors[0] +
                  " 0 " +
                  pct("Cash") +
                  "%," +
                  colors[1] +
                  " 0 " +
                  (100 - pct("Credit")) +
                  "%," +
                  colors[2] +
                  " 0)"
                : "#eef2ef",
            }}
          >
            <div>
              <b>{selected.length}</b>
              <small>{t("Sales")}</small>
            </div>
          </div>
          {modes.map((m, i) => (
            <div className="line" key={m}>
              <span>
                <i style={{ background: colors[i] }} />
                {t(m)}
              </span>
              <b>{rs(amount(selected, m))}</b>
              <small>{Math.round(pct(m))}%</small>
            </div>
          ))}
        </section>
      </div>
      <div className="split">
        <section>
          <div className="between">
            <h2>{t("Recent sales")}</h2>
            <button className="plain" onClick={() => go(6)}>
              {t("View all")} <ArrowRight size={16} />
            </button>
          </div>
          {saleTable(sales.filter(inRange).slice(0, 5))}
        </section>
        <section>
          <div className="between">
            <h2>{t("Needs attention")}</h2>
            {tag(String(alerts))}
          </div>
          {[
            [
              "Pending confirmations",
              pending.filter((s: Row) => s.status === "Pending").length,
              6,
            ],
            [
              "Disputed sales",
              pending.filter((s: Row) => s.status === "Disputed").length,
              6,
            ],
            ["Low stock", low.length, 4],
            ["Customer requests", requests.length, 2],
          ].map(([name, n, i]) => (
            <button
              key={name}
              className="alert"
              onClick={() => {
                go(+i);
                if (i === 6) G(String(name).split(" ")[0]);
              }}
            >
              <Clock3 size={18} />
              {t(String(name))}
              <b>{n}</b>
              <ChevronRight size={16} />
            </button>
          ))}
        </section>
      </div>
      {owner &&
        stats({
          Outstanding: rs(debts.outstanding),
          Advances: rs(debts.advances),
          "Stock · pouches": sum(products, "stock"),
          Purchases: rs(
            purchases
              .filter(inRange)
              .reduce((n: number, p: Row) => n + p.quantity * p.cost, 0),
          ),
          Expenses: rs(sum(expenses.filter(inRange))),
          "Expected drawer today": rs(
            sum(cash.filter((c: Row) => c.day === today)),
          ),
          ...(!data.basic
            ? {
                "Estimated profit": rs(
                  total -
                    selected.reduce(
                      (n: number, s: Row) =>
                        n +
                        s.items.reduce(
                          (z: number, i: Row) => z + i.cost * i.quantity,
                          0,
                        ),
                      0,
                    ) -
                    sum(expenses.filter(inRange)),
                ),
              }
            : {}),
        })}
    </>
  );
  const matches = customers.filter((c: Row) =>
    (c.name + c.phone + c.id).toLowerCase().includes(search.toLowerCase()),
  );
  const searchbox = (
    <input
      placeholder={t("Search name, mobile or ID")}
      value={search}
      onChange={(e) => F(e.target.value)}
    />
  );
  const picked = products.filter((p: Row) => cart[p.id]),
    bill = picked.reduce((n: number, p: Row) => n + p.price * cart[p.id], 0);
  function change(p: Row, n: number) {
    const c = { ...cart };
    if (n > 0) c[p.id] = Math.min(n, p.stock);
    else delete c[p.id];
    C(c);
    W("");
    key.current = "";
  }
  const pos = (
    <div className="split pos">
      <section>
        <h2>{t("Milk pouches")}</h2>
        <div className="tiles">
          {rows(
            products.filter((p: Row) => p.active),
            (p) => (
              <button
                key={p.id}
                disabled={!p.stock}
                onClick={() => change(p, (cart[p.id] || 0) + 1)}
              >
                <Milk />
                <b>{p.name}</b>
                {p.size}
                <strong>{rs(p.price)}</strong>
                <small>
                  {p.stock} {t("left")}
                </small>
                <Plus size={19} />
              </button>
            ),
          )}
        </div>
      </section>
      <section id="basket">
        <h2>{t("Current sale")}</h2>
        {searchbox}
        {search &&
          rows(matches.slice(0, 5), (c) => (
            <button
              key={c.id}
              className="plain"
              onClick={() => {
                U(c.id);
                F("");
              }}
            >
              {c.name} · {c.phone}
            </button>
          ))}
        <p>
          {person(customer)}{" "}
          {customer && (
            <button className="plain" onClick={() => U("")}>
              Clear
            </button>
          )}
        </p>
        {rows(picked, (p) => (
          <div key={p.id}>
            <hr />
            {title(p)}
            <div className="between">
              <div className="row">
                <button
                  className="soft"
                  onClick={() => change(p, cart[p.id] - 1)}
                >
                  −
                </button>
                <input
                  className="qty"
                  type="number"
                  value={cart[p.id]}
                  onChange={(e) => change(p, +e.target.value)}
                />
                <button
                  className="soft"
                  onClick={() => change(p, cart[p.id] + 1)}
                >
                  +
                </button>
              </div>
              <b>{rs(p.price * cart[p.id])}</b>
            </div>
          </div>
        ))}
        <h2 className="between">
          {t("Total")} <strong>{rs(bill)}</strong>
        </h2>
        <div className="row">
          {modes.map((m) => (
            <button
              key={m}
              className={mode === m ? "" : "soft"}
              onClick={() => V(m)}
            >
              {t(m)}
            </button>
          ))}
        </div>
        <form
          key={mode}
          onSubmit={(e) => {
            e.preventDefault();
            key.current ||= crypto.randomUUID();
            send(
              "sale",
              {
                ...Object.fromEntries(new FormData(e.currentTarget)),
                cart,
                mode,
                customer,
              },
              key.current,
            );
          }}
        >
          {mode === "Cash" ? (
            <>
              <label>
                {t("Cash received (₹)")}
                <input
                  name="tendered"
                  required
                  type="number"
                  min={bill / 100}
                  step="0.01"
                  value={amt || bill / 100}
                  onChange={(e) => W(e.target.value)}
                />
              </label>
              {t("Change")} {rs(Math.max(0, Math.round(+amt * 100) - bill))}
            </>
          ) : mode === "Credit" ? (
            <p>Both you and a linked customer must confirm.</p>
          ) : (
            <>
              {shop?.qr && <img width="165" src={shop.qr} />}
              <p>
                Use the dairy’s merchant QR. Check merchant records before
                recording receipt. No bank verification.
              </p>
              <input name="reference" placeholder="Reference (optional)" />
              <select name="state">
                <option>Reported</option>
                <option>Received</option>
              </select>
            </>
          )}
          <button
            disabled={
              !bill ||
              busy ||
              (mode === "Credit" && !find(customers, customer)?.account)
            }
          >
            {t(mode === "Credit" ? "Request confirmation" : "Save sale")} ·{" "}
            {rs(bill)}
          </button>
        </form>
      </section>
      {bill > 0 && (
        <button
          className="mobile jump"
          onClick={() =>
            document
              .getElementById("basket")
              ?.scrollIntoView({ behavior: "smooth" })
          }
        >
          Current sale · {rs(bill)} <ChevronDown size={17} />
        </button>
      )}
    </div>
  );
  const statement = (x: Row) => (
    <div>
      <h2>
        {shop?.name} · Bill #{x.no}
      </h2>
      <p>
        {person(x.customer_id)} · {x.first} — {x.last}
      </p>
      Opening {rs(x.previous)}
      {rows(x.lines || [], (l) => (
        <p key={l.id}>
          {stamp(l.posted || l.created)} · {l.kind || l.mode + " purchase"}{" "}
          {l.items
            ? l.items
                .map((i: Row) => i.description + " × " + i.quantity)
                .join(", ")
            : ""}{" "}
          · {rs(l.amount ?? l.total)}
        </p>
      ))}
      <h2>Balance {rs(x.balance)}</h2>
      <button onClick={() => window.print()}>{t("Print / PDF")}</button>{" "}
      <a
        target="_blank"
        href={
          "https://wa.me/" +
          find(customers, x.customer_id)?.phone +
          "?text=" +
          encodeURIComponent(
            shop?.name +
              " · Bill #" +
              x.no +
              " " +
              x.first +
              " to " +
              x.last +
              " · Balance " +
              rs(x.balance),
          )
        }
      >
        WhatsApp summary
      </a>
    </div>
  );
  const account = (id: string) => (
    <>
      <h2>
        {person(id)} · {rs(balance(id))}
      </h2>
      <Table
        cols="Date|Ledger|Amount"
        rows={rows(
          ledger.filter((l: Row) => l.customer_id === id),
          (l) => [l.day, l.kind, rs(l.amount)],
        )}
      />
      {saleTable(sales.filter((s: Row) => s.customer_id === id))}
    </>
  );
  const num = "number",
    payFields = { amount: num, mode: ["Cash", "UPI"] },
    priceFields = { price: num, cost: num, minimum: num };
  const teamActions = (
    <div className="row">
      {owner &&
        launch("Add customer", "customer", {
          name: "",
          phone: "tel",
          address: "",
        })}
      {owner &&
        launch("Adjust balance", "adjust", {
          customer: people,
          kind: ["Debit", "Credit"],
          amount: num,
          reason: "",
        })}
    </div>
  );
  const kind = (k: string) =>
    rs(Math.abs(sum(filtered.filter((x: Row) => x.kind === k))));
  const pages: any = {
    0: dashboard,
    1: pos,
    2: (
      <section>
        {teamActions}
        {rows(requests, (x) => (
          <p key={x.id}>
            {x.name} · {x.phone} · {x.address} · {x.email || "Phone login"} ·
            Verify identity before linking{" "}
            <button onClick={() => send("approve", { id: x.id })}>
              Approve
            </button>{" "}
            <button
              className="red"
              onClick={() => send("reject", { id: x.id })}
            >
              Reject
            </button>
          </p>
        ))}
        <p>{searchbox}</p>
        <Table
          cols="Name|Mobile|Account|Balance|ID"
          rows={rows(matches, (c) => [
            <button className="plain" onClick={() => M({ account: c.id })}>
              {c.name}
            </button>,
            c.phone,
            c.account ? "Linked" : "Manual",
            rs(balance(c.id)),
            c.id,
          ])}
        />
      </section>
    ),
    3: (
      <section>
        {owner &&
          launch(
            "Add variant",
            "product",
            {
              name: "",
              category: "",
              size: "",
              sku: "",
              ...priceFields,
              quantity: num,
            },
            { category: "Milk", quantity: 0, minimum: 10 },
          )}
        <Table
          cols="Product|SKU|Price|Cost|Stock|Minimum|Active| "
          rows={rows(products, (p) => [
            title(p),
            p.sku,
            rs(p.price),
            rs(p.cost),
            p.stock,
            p.minimum,
            p.active ? "Yes" : "No",
            owner &&
              launch(
                "Edit",
                "edit",
                { ...priceFields, active: ["Yes", "No"] },
                {
                  price: p.price / 100,
                  cost: p.cost / 100,
                  minimum: p.minimum,
                  active: p.active ? "Yes" : "No",
                },
                { id: p.id },
              ),
          ])}
        />
      </section>
    ),
    4: (
      <>
        <section>
          {inv &&
            launch("Record movement", "stock", {
              variant: goods,
              kind: [
                "Damage",
                "Return out",
                "Return in",
                "Increase",
                "Decrease",
              ],
              quantity: num,
              reason: "",
            })}
          <Table
            cols="Variant|Stock|Minimum|Status"
            rows={rows(products, (p) => [
              title(p),
              p.stock,
              p.minimum,
              tag(p.stock <= p.minimum ? "Low" : "Available"),
            ])}
          />
        </section>
        <section>
          <h2>Movement history</h2>
          <Table
            cols="Time|Product|Type|Change|Reason"
            rows={rows(data.movements || [], (x) => [
              stamp(x.created),
              prod(x.variant),
              x.kind,
              x.quantity,
              x.reason,
            ])}
          />
        </section>
      </>
    ),
    5: (
      <section>
        <div className="row">
          {owner &&
            launch("Add supplier", "supplier", { name: "", phone: "tel" })}
          {inv &&
            launch("Receive stock", "purchase", {
              supplier: options(suppliers),
              invoice: "",
              variant: goods,
              quantity: num,
              cost: num,
              batch: "",
              expiry: "date",
            })}
          {owner &&
            launch("Pay supplier", "supplierPay", {
              supplier: options(suppliers),
              ...payFields,
            })}
        </div>
        {owner && (
          <Table
            cols="Supplier|Mobile|Outstanding"
            rows={rows(suppliers, (s) => [
              s.name,
              s.phone,
              rs(
                purchases
                  .filter((p: Row) => p.supplier === s.id)
                  .reduce((n: number, p: Row) => n + p.quantity * p.cost, 0) -
                  sum(
                    data.supplierPayments.filter(
                      (p: Row) => p.supplier === s.id,
                    ),
                  ),
              ),
            ])}
          />
        )}
        <Table
          cols="Invoice|Supplier|Variant|Quantity|Cost|Batch|Expiry"
          rows={rows(purchases, (p) => [
            p.invoice,
            p.name,
            prod(p.variant),
            p.quantity,
            rs(p.cost),
            p.batch,
            p.expiry,
          ])}
        />
      </section>
    ),
    6: (
      <section>
        <select value={filter} onChange={(e) => G(e.target.value)}>
          {["All", "Pending", "Disputed", "Confirmed", "Cancelled"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        {saleTable(
          sales.filter((s: Row) => filter === "All" || s.status === filter),
        )}
      </section>
    ),
    7: (
      <section>
        {!client &&
          launch("Record received payment", "payment", {
            customer: people,
            ...payFields,
            reference: "",
          })}
        <Table
          cols="Time|Customer|Mode|Amount|Reference|Type"
          rows={rows(payments, (p) => [
            stamp(p.created),
            person(p.customer_id),
            tag(p.mode),
            rs(p.amount),
            p.reference,
            p.sale_id ? "Counter" : "Ledger",
          ])}
        />
      </section>
    ),
    8: (
      <>
        <section>
          <div className="row">
            {launch("Cash movement", "cash", {
              kind: ["Opening", "Deposit", "Refund"],
              amount: num,
              reason: "",
            })}
            {launch("Expense", "expense", { ...payFields, reason: "" })}
            {period === "Today" &&
              launch("Close today permanently", "close", { actual: num })}
          </div>
        </section>
        {stats({
          "Total sales": rs(total),
          "Credit sales": rs(amount(selected, "Credit")),
          "Cash sales": rs(amount(selected, "Cash")),
          "UPI sales": rs(amount(selected, "UPI")),
          ...(period === "Today" ? { Opening: kind("Opening") } : {}),
          "Cash received": kind("Received"),
          "UPI received": rs(
            sum(payments.filter((p: Row) => inRange(p) && p.mode === "UPI")),
          ),
          "Expenses · cash": kind("Expense"),
          Refunds: kind("Refund"),
          Deposits: kind("Deposit"),
          "Supplier cash": kind("Supplier"),
          ...(period === "Today"
            ? { "Expected cash": rs(daily[0]?.expected ?? 0) }
            : {}),
          "Current outstanding": rs(debts.outstanding),
          "Current advances": rs(debts.advances),
        })}
        <section>
          <Table
            cols="Date|Opening|Expected|Actual|Difference"
            rows={daily.map((x) => [
              x.date,
              rs(x.opening),
              rs(x.expected),
              x.actual == null ? "Open" : rs(x.actual),
              x.actual == null ? "—" : rs(x.actual - x.expected),
            ])}
          />
          <Table
            cols="Time|Transaction|Cash"
            rows={rows(filtered, (x) => [
              stamp(x.created),
              x.kind,
              rs(x.amount),
            ])}
          />
          <Table
            cols="Expense|Mode|Amount"
            rows={rows(expenses.filter(inRange), (x) => [
              x.reason,
              x.mode,
              rs(x.amount),
            ])}
          />
        </section>
      </>
    ),
    9: (
      <section>
        {owner &&
          launch(
            "Approve and issue bill",
            "invoice",
            { customer: people, start: "date", end: "date" },
            { start: today.slice(0, 8) + "01", end: today },
          )}
        <h2 className="billTitle">Monthly ledger summaries</h2>
        <Table
          cols="Customer|Month|Opening|Net change|Closing| "
          rows={rows(data.monthly || [], (x) => [
            person(x.customer_id),
            x.month,
            rs(x.balance - x.change),
            rs(x.change),
            rs(x.balance),
            owner &&
              launch(
                "Review period",
                "invoice",
                { customer: people, start: "date", end: "date" },
                {
                  customer: x.customer_id,
                  start: x.month + "-01",
                  end:
                    x.month === today.slice(0, 7)
                      ? today
                      : new Date(
                          Date.UTC(+x.month.slice(0, 4), +x.month.slice(5), 0),
                        )
                          .toISOString()
                          .slice(0, 10),
                },
              ),
          ])}
        />
        <h2 className="billTitle">Final bills</h2>
        <Table
          cols="Bill|Customer|From|To|Opening|Closing| "
          rows={rows(invoices, (x) => [
            x.no,
            person(x.customer_id),
            x.first,
            x.last,
            rs(x.previous),
            rs(x.balance),
            <button onClick={() => M({ invoice: x })}>Open</button>,
          ])}
        />
      </section>
    ),
    10: (
      <>
        {dashboard}
        <section>{saleTable(selected)}</section>
      </>
    ),
    11: (
      <section>
        {launch("Add existing user", "staff", {
          email: "email",
          inventory: ["No", "Yes"],
        })}
        <Table
          cols="Login|Inventory| "
          rows={rows(data.team || [], (x) => [
            x.email || x.phone,
            x.inventory ? "Yes" : "No",
            <button
              className="red"
              onClick={() => send("remove", { id: x.id })}
            >
              Remove
            </button>,
          ])}
        />
      </section>
    ),
    12: (
      <div className="split">
        <section>
          <h2>{shop?.name}</h2>
          <p>
            {data.subscription?.plan} ·{" "}
            {String(data.subscription?.ends || "").slice(0, 10)}
          </p>
          {owner &&
            !data.basic &&
            launch(
              "Edit branding",
              "brand",
              { name: "", logo: "url", qr: "url" },
              shop,
            )}
          <hr />
          {join}
        </section>
        <section>
          <h2>Support</h2>
          {form("Submit ticket", "support", { message: "" })}
          {rows(data.tickets || [], (t) => (
            <p key={t.id}>
              {t.message} · {t.answer || "Pending"}
            </p>
          ))}
        </section>
      </div>
    ),
    14: <section>{customers[0] && account(customers[0].id)}</section>,
  };
  const sub = data.subscription;
  const receiptHistory = (
    <Table
      cols={
        (page === 13 ? "Dairy|" : "") +
        "Receipt|Plan|From|Through|Paid ₹|Method|Recorded"
      }
      rows={rows(data.receipts || [], (x) => [
        ...(page === 13 ? [find(shops, x.dairy_id)?.name] : []),
        x.receipt,
        x.plan,
        x.first,
        x.last,
        x.amount,
        x.method,
        stamp(x.created),
      ])}
    />
  );
  const openOrder = data.orders?.find((x: Row) => x.status === "Pending");
  const billing = owner && sub && (
    <section className="billing">
      <div className="between">
        <div>
          <small>{shop?.name} · Subscription</small>
          <h2>
            {sub.expired
              ? "Read only"
              : sub.trial
                ? "Free trial · All features"
                : sub.plan}{" "}
            {sub.expired ? "since expiry on" : "through"} {sub.until_day}
          </h2>
        </div>
        {page !== 12 && (
          <button onClick={() => go(12)}>
            {openOrder ? "View request" : "Plans & renewal"}
          </button>
        )}
      </div>
      {page === 12 && (
        <>
          <p>
            Send a request to the platform admin. Pay offline after the admin
            contacts you. Paid access starts after your current period, or today
            if expired.
          </p>
          {openOrder && (
            <p className="pending">
              Awaiting admin · {openOrder.plan} · {openOrder.months} month(s) ·{" "}
              {openOrder.contact}
            </p>
          )}
          <div className="planGrid">
            {rows(data.offers || [], (x) => (
              <article key={x.name}>
                <b>{x.name}</b>
                <strong>
                  ₹{x.fee}
                  <small> / month</small>
                </strong>
                <small>₹{x.yearly} / year</small>
                <p>
                  {x.customer_limit ?? "Unlimited"} customers ·{" "}
                  {x.staff_limit ?? "Unlimited"} staff
                </p>
                <small>{x.features}</small>
                {!openOrder &&
                  launch(
                    "Contact admin",
                    "requestPlan",
                    {
                      months: [
                        [1, "Monthly · ₹" + x.fee],
                        [12, "Yearly · ₹" + x.yearly],
                      ],
                      contact: "text",
                    },
                    { contact: home.profile?.email || home.profile?.phone },
                    { plan: x.name },
                  )}
              </article>
            ))}
          </div>
          <h2>Requests</h2>
          <Table
            cols="Sent|Plan|Months|Status|Admin response"
            rows={rows(data.orders || [], (x) => [
              stamp(x.created),
              x.plan,
              x.months,
              x.status,
              x.reply,
            ])}
          />
          <h2>Payment history</h2>
          {receiptHistory}
        </>
      )}
    </section>
  );
  const active = shops.filter((x: Row) => x.status === "Active" && !x.expired);
  pages[13] = (
    <>
      {stats({
        Dairies: shops.length,
        Active: active.length,
        Trial: shops.filter((x: Row) => x.trial).length,
        Expired: shops.filter((x: Row) => x.expired).length,
        MRR: rs(
          sum(
            active.filter((x: Row) => !x.trial),
            "fee",
          ) * 100,
        ),
        Transactions: sum(shops, "usage_count"),
      })}
      <section>
        <h2>Login help · {data.loginHelp?.length || 0} pending</h2>
        <p>
          Verify the person using an existing trusted contact or in person.
          Email IDs and ticket notes are self-reported. Never send a code to an
          unverified contact.
        </p>
        {rows(data.loginHelp || [], (r) => (
          <div key={r.id}>
            <hr />
            <b>{r.email}</b>
            <p>
              {r.memberships || "No dairy membership"} · {stamp(r.created)}
            </p>
            <p>{r.note}</p>
            <button onClick={() => M({ verify: r })}>Review reset</button>{" "}
            <button
              className="red"
              onClick={() => send("declineHelp", { id: r.id })}
            >
              Decline
            </button>
          </div>
        ))}
      </section>
      <section>
        <h2>Offline plan requests</h2>
        <p>
          Verify payment before assigning. Only record funds received. Use a
          unique receipt number or payment reference.
        </p>
        <Table
          cols="Dairy|Contact|Plan|Months|Due ₹|Action"
          rows={rows(
            (data.orders || []).filter((x: Row) => x.status === "Pending"),
            (x) => {
              const offer = plans.find((p: Row) => p.name === x.plan);
              const due = x.months === 1 ? offer?.fee : offer?.yearly;
              const target = { id: x.id, dairy_id: x.dairy_id };
              return [
                x.name,
                x.contact,
                x.plan,
                x.months,
                due,
                <div className="row">
                  {launch(
                    "Assign " + x.plan + " · " + x.months + " mo · " + x.name,
                    "assign",
                    {
                      method: ["Cash", "UPI", "Bank transfer"],
                      receipt: "",
                      amount: num,
                      confirm: [
                        ["", "Verify offline payment"],
                        ["Received", "I verified payment received"],
                      ],
                    },
                    { amount: due },
                    target,
                  )}
                  {launch("Decline", "decline", { reason: "" }, {}, target)}
                </div>,
              ];
            },
          )}
        />
      </section>
      <section>
        <h2>Subscription payments</h2>
        {receiptHistory}
      </section>
      <section>
        <Table
          cols="Dairy|Registered|Status|Plan|Expiry| "
          rows={rows(shops, (x) => [
            x.name,
            stamp(x.created),
            x.status,
            x.trial ? "Full trial" : x.plan,
            x.ends,
            launch(
              "Manage",
              "subscription",
              {
                status: ["Active", "Suspended"],
              },
              { status: x.status === "Review" ? "Active" : x.status },
              { dairy_id: x.id },
            ),
          ])}
        />
      </section>
      <section>
        <h2>Plans</h2>
        <Table
          cols="Plan|Monthly ₹|Annual ₹|Customers|Staff|Features| "
          rows={rows(plans, (p) => [
            p.name,
            p.fee ?? "Custom",
            p.yearly,
            p.customer_limit ?? "Unlimited",
            p.staff_limit,
            p.features,
            launch(
              "Edit",
              "plan",
              {
                fee: num,
                yearly: num,
                customers: num,
                limit: num,
                features: "",
              },
              {
                ...p,
                customers: p.customer_limit ?? "",
                limit: p.staff_limit ?? "",
              },
              { name: p.name },
            ),
          ])}
        />
      </section>
      <section>
        <h2>Support</h2>
        {rows(data.tickets || [], (t) => (
          <p key={t.id}>
            {t.message} ·{" "}
            {t.answer ||
              launch(
                "Reply",
                "answer",
                { answer: "" },
                {},
                { id: t.id, dairy_id: t.dairy_id },
              )}
          </p>
        ))}
      </section>
    </>
  );
  const ids = client
    ? [14, 6, 7, 9, 12]
    : owner
      ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
      : [0, 1, 2, 3, 4, 5, 6, 7, 12];
  if (home.profile?.admin) ids.push(13);
  return (
    <div className="shell">
      {open && <div className="shade" onClick={() => O(false)} />}
      <aside className={open ? "open" : ""}>
        {logo}
        <div className="tagline">તમારી ડેરી, તમારો હિસાબ.</div>
        {adminPage && <a href="/login">Back to dairy</a>}
        {ids
          .filter((i) =>
            adminPage ? i === 13 : !data.basic || ![5, 10].includes(i),
          )
          .map((i) => {
            const Icon = icons[i];
            return (
              <Fragment key={i}>
                {[0, 3, 6, 11].includes(i) && (
                  <small className="group">
                    {t(
                      (
                        {
                          0: "Overview",
                          3: "Inventory",
                          6: "Finance",
                          11: "Manage",
                        } as Row
                      )[i],
                    )}
                  </small>
                )}
                <button
                  className={page === i ? "active" : ""}
                  onClick={() => (shop || i === 13 ? go(i) : choose("", home))}
                >
                  <Icon size={18} />
                  {nav[i]}
                  {i === 1 && <span>F2</span>}
                </button>
              </Fragment>
            );
          })}
        <div className="foot">
          {demoSwitch}
          <button onClick={logout}>
            <LogOut size={16} />
            {t("Sign out")}
          </button>
        </div>
      </aside>
      <div className="content">
        <header>
          <div className="row">
            <button className="plain mobile" onClick={() => O(true)}>
              <Menu />
            </button>
            <button className="plain store" onClick={() => M({ join: true })}>
              {shop?.logo ? (
                <img src={shop.logo} width="28" />
              ) : (
                <Store size={20} />
              )}
              {shop?.name || "MultiDairy"}
              <ChevronDown size={16} />
            </button>
          </div>
          <div className="row">
            <select
              aria-label="Language"
              value={lang}
              onChange={(e) => {
                localStorage.lang = e.target.value;
                L(e.target.value);
              }}
            >
              {Object.keys(labels).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <button className="plain bell" onClick={() => M({ alerts: true })}>
              <Bell size={21} />
              {!!alerts && <em />}
            </button>
            <div className="avatar">{shop?.name.slice(0, 1) || "M"}</div>
            <b className="role">
              {t(owner ? "Owner" : client ? "Customer" : "Staff")}
            </b>
          </div>
        </header>
        <main>
          <div className="between heading">
            <div>
              <h1>{nav[page]}</h1>
              <small>
                {today &&
                  new Date(today + "T12:00:00").toLocaleDateString("en-IN", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
              </small>
            </div>
            <div className="row">
              {[0, 8, 10].includes(page) && datepick}
              {!client && [0, 6].includes(page) && (
                <button onClick={() => go(1)}>
                  <Plus size={19} />
                  {t("New sale")}
                </button>
              )}
            </div>
          </div>
          {page !== 13 &&
            (page === 0 || page === 12 || sub?.expired) &&
            billing}
          {data.subscription?.expired && !owner && (
            <p>Subscription expired · read only</p>
          )}
          {client && pending.length > 0 && (
            <button onClick={() => M({ alerts: true })}>
              {pending.length} sales need attention
            </button>
          )}
          {data.basic && [5, 10].includes(page) ? (
            <p>Upgrade to Growth for this feature.</p>
          ) : page === 13 || today ? (
            pages[page]
          ) : (
            "Loading…"
          )}
        </main>
      </div>
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) M(null);
          }}
        >
          <section>
            <button className="close plain" onClick={() => M(null)}>
              <X />
            </button>
            {modal.verify ? (
              <>
                <h2>Confirm identity</h2>
                <p>{modal.verify.email}</p>
                <p>
                  This gives access to all dairies linked to this account.
                  Verify identity independently first.
                </p>
                <button
                  disabled={busy}
                  onClick={async () => {
                    B(true);
                    try {
                      const r = await api("issueCode", {
                        id: modal.verify.id,
                        verified: true,
                      });
                      M({ code: r.code });
                      await refresh();
                    } catch (e: any) {
                      N(e.message);
                    } finally {
                      B(false);
                    }
                  }}
                >
                  Identity verified · issue code
                </button>
              </>
            ) : modal.code ? (
              <>
                <h2>Private reset code</h2>
                <p>
                  Shown once. Expires in 15 minutes. Give this only to the
                  verified user.
                </p>
                <code>{modal.code}</code>
                <p>Open /login → Use reset code and set a new password.</p>
              </>
            ) : modal.join ? (
              join
            ) : modal.receipt ? (
              find(sales, modal.receipt) ? (
                receipt(find(sales, modal.receipt)!)
              ) : (
                "Loading…"
              )
            ) : modal.account ? (
              account(modal.account)
            ) : modal.invoice ? (
              statement(modal.invoice)
            ) : modal.alerts ? (
              <>
                <h2>{t("Notifications")}</h2>
                {requests.length > 0 && (
                  <button onClick={() => go(2)}>
                    {requests.length} requests
                  </button>
                )}
                {rows(low, (p) => (
                  <p key={p.id}>
                    Low · {title(p)} · {p.stock}
                  </p>
                ))}
                {saleTable(pending)}
                {rows(
                  issues.filter((x) => !x.answer),
                  (x) => (
                    <button
                      className="plain"
                      key={x.id}
                      onClick={() => M({ receipt: x.sale_id })}
                    >
                      Dispute · {x.question}
                    </button>
                  ),
                )}
              </>
            ) : (
              <>
                <h2>{modal.label}</h2>
                {form(
                  modal.label,
                  modal.action,
                  modal.fields,
                  modal.init,
                  modal.extra,
                )}
              </>
            )}
          </section>
        </div>
      )}
      {toast}
    </div>
  );
}
