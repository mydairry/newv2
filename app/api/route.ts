import { seed, demoId } from "../../demo";
import { NextRequest } from "next/server";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { run } from "../../engine";

// Personal demo branch: no external database, credentials, or real users.
export const runtime = "nodejs";
export const maxDuration = 60;
const actors = new Set([1, 2, 3].map(demoId));
async function local() {
  const db = new PGlite();
  await db.exec(readFileSync("schema.sql", "utf8"));
  await db.exec(readFileSync("demo.sql", "utf8"));
  await seed(db);
  return db;
}
const g = globalThis as typeof globalThis & { demoDb?: ReturnType<typeof local> };
const noStore = { "Cache-Control": "no-store" };
function demoDatabase() {
  return (g.demoDb ??= local().catch((error) => {
    g.demoDb = undefined;
    throw error;
  }));
}
export async function GET() {
  if (process.env.DATABASE_URL) {
    return Response.json({ demo: true, ready: false }, { status: 503, headers: noStore });
  }
  try {
    const db = await demoDatabase();
    const home: any = await db.transaction((t) =>
      run(async (s, p) => (await t.query(s, p)).rows, demoId(1), { action: "home" }),
    );
    const data: any = await db.transaction((t) =>
      run(async (s, p) => (await t.query(s, p)).rows, demoId(1), {
        action: "read", dairy_id: "20000000-0000-4000-8000-000000000001",
      }),
    );
    if (!home?.memberships?.length || !data?.products?.length || !data?.customers?.length) {
      throw new Error("Demo data check failed");
    }
    return Response.json({ demo: true, ready: true, dashboard: "verified", database: "fictional-in-memory" }, { headers: noStore });
  } catch {
    return Response.json({ demo: true, ready: false }, { status: 503, headers: noStore });
  }
}
export async function POST(req: NextRequest) {
  try {
    if (process.env.DATABASE_URL) {
      return Response.json({ error: "This fictional demo cannot have a real database connection." }, { status: 503, headers: noStore });
    }
    if (!req.headers.get("content-type")?.startsWith("application/json")) return new Response(null, { status: 415 });
    if (req.headers.get("sec-fetch-site") === "cross-site") return new Response(null, { status: 403 });
    const token = req.headers.get("Authorization")?.startsWith("Bearer ") ? req.headers.get("Authorization")!.slice(7) : "";
    if (!actors.has(token)) return new Response(null, { status: 401, headers: noStore });
    const b = await req.json();
    if (!b || typeof b !== "object" || Array.isArray(b)) return new Response(null, { status: 400, headers: noStore });
    const db = await demoDatabase();
    const result = await db.transaction((t) =>
      run(async (s, p) => (await t.query(s, p)).rows, token, b),
    );
    return Response.json(result ?? {}, { headers: noStore });
  } catch (e: any) {
    console.error(e.code || "Demo request failed");
    return Response.json({ error: "Demo operation failed. Try again." }, { status: 400, headers: noStore });
  }
}
