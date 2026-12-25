import { seed } from "../../demo";
import { account, handleHelp } from "../../local-auth";
import { NextRequest } from "next/server";
import postgres from "postgres";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { run, Query } from "../../engine";
const demo =
  process.env.NODE_ENV === "development" &&
  process.env.NEXT_PUBLIC_DEMO === "1";
const sql = postgres(
  process.env.DATABASE_URL || "postgres://localhost/missing",
  { prepare: false },
);
async function local() {
  const db = new PGlite();
  await db.exec(readFileSync("schema.sql", "utf8"));
  await db.exec(readFileSync("demo.sql", "utf8"));
  await seed(db);
  return db;
}
const g = globalThis as typeof globalThis & { db?: ReturnType<typeof local> };
export async function POST(req: NextRequest) {
  try {
    if (!req.headers.get("content-type")?.startsWith("application/json"))
      return new Response(null, { status: 415 });
    const b = await req.json();
    const token = req.headers.get("Authorization")?.slice(7);
    if (req.headers.get("sec-fetch-site") === "cross-site")
      return new Response(null, { status: 403 });
    if (demo && !token) return new Response(null, { status: 401 });
    if (demo) {
      const db = await (g.db ??= local());
      return Response.json(
        (await db.transaction((t) =>
          run(async (s, p) => (await t.query(s, p)).rows, token!, b),
        )) ?? {},
      );
    }
    const cookie = "__Host-md";
    const result: any = await sql.begin(async (tx) => {
      const q: Query = async (s, p) => Array.from(await tx.unsafe(s, p));
      const identity = await account(
        q,
        b,
        req.cookies.get(cookie)?.value || "",
      );
      if (!("user" in identity) || !identity.user) return identity;
      if (["issueCode", "declineHelp"].includes(b.action))
        return handleHelp(q, identity.user, b);
      return (await run(q, identity.user, b)) ?? {};
    });
    const headers = new Headers({ "Cache-Control": "no-store" });
    if (result.raw || b.action === "logout")
      headers.set(
        "Set-Cookie",
        cookie +
          "=" +
          (result.raw || "") +
          "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" +
          (result.raw ? 43200 : 0),
      );
    return Response.json(result.raw ? { ok: true } : result, {
      headers,
      status: result.expired ? 401 : result.error ? 400 : 200,
    });
  } catch (e: any) {
    console.error(e.code || e.message);
    return Response.json(
      {
        error:
          e.code === "23505"
            ? "Already recorded. Refresh to check."
            : e.code
              ? "Check the supplied details"
              : "Operation failed. Check deployment and database settings.",
      },
      { status: 400 },
    );
  }
}
