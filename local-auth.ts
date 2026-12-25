import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { Query } from "./engine";
export const digest = (v: string) =>
  createHash("sha256").update(v).digest("hex");
const random = () => randomBytes(32).toString("hex");
async function hash(v: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      v,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 67108864 },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
}
export const publicActions = ["login", "signup", "setup", "help", "redeem"];
export async function account(q: Query, body: any, session: string) {
  const { action } = body;
  const one = async (s: string, p: any[] = []) => (await q(s, p))[0];
  const fail = { error: "Check your login details or use Need help." };
  if (action === "logout") {
    await q("delete from md.login_sessions where digest=$1", [digest(session)]);
    return { ok: true };
  }
  if (!publicActions.includes(action)) {
    const result = await one(
      "select account from md.login_sessions where digest=$1 and expires>now() for share",
      [digest(session)],
    );
    return result ? { user: result.account } : { expired: true };
  }
  const email = String(body.email || "")
    .trim()
    .toLowerCase();
  if (email.length > 254 || !/^\S+@[^@\s]+\.[^@\s]+$/.test(email)) return fail;
  const pwd = String(body.password || "");
  await q("delete from md.login_limits where expires<now()");
  const limit = await one(
    "insert into md.login_limits values($1,1,now()+interval '10 minutes') on conflict(bucket) do update set attempts=md.login_limits.attempts+1 returning attempts",
    [digest(action + ":" + email)],
  );
  if (limit.attempts > (action === "help" ? 3 : 10))
    return { error: "Too many attempts. Wait 10 minutes." };
  const user = await one(
    "select p.id,p.admin,a.salt,a.verifier from md.profiles p left join md.local_accounts a on a.id=p.id where lower(p.email)=$1 for update of p",
    [email],
  );
  if (action === "help") {
    if (user && !user.admin)
      await q(
        "insert into md.login_help(account,note) values($1,$2) on conflict do nothing",
        [
          user.id,
          String(body.note || "")
            .trim()
            .slice(0, 300),
        ],
      );
    return {
      notice:
        "For a registered dairy account, the admin will see your request. Contact them to verify your identity.",
    };
  }
  if (pwd.length < 12 || pwd.length > 128)
    return { error: "Use 12–128 characters for your password." };
  const code = digest(String(body.code || "").trim());
  let id = user?.id;
  if (action === "login") {
    const result = await hash(pwd, user?.salt || random());
    if (
      !user?.verifier ||
      !timingSafeEqual(result, Buffer.from(user.verifier, "hex")) ||
      (body.adminPage && !user.admin)
    )
      return fail;
  } else {
    if (action === "redeem") {
      if (
        !user ||
        !(await one(
          "update md.login_help set state='Used',digest=null where account=$1 and digest=$2 and state='Issued' and expires>now() returning id",
          [id, code],
        ))
      )
        return fail;
      await q("delete from md.login_sessions where account=$1", [id]);
    } else {
      if (action === "setup") {
        if (
          !(await one(
            "delete from md.first_admin where digest=$1 and expires>now() and not exists(select from md.profiles where admin) returning singleton",
            [code],
          ))
        )
          return {
            error: "Invalid or expired setup code, or admin already exists.",
          };
      } else if (user) return fail;
      if (!user)
        id = (
          await one(
            "insert into md.profiles(id,email,admin) values(gen_random_uuid(),$1,$2) returning id",
            [email, action === "setup"],
          )
        ).id;
      else if (action === "setup") {
        // Never promote an existing account by a matching email.
        return {
          error:
            "Choose an unused login email and generate a fresh setup code.",
        };
      }
    }
    const salt = random();
    const result = await hash(pwd, salt);
    await q(
      "insert into md.local_accounts values($1,$2,$3) on conflict(id) do update set salt=excluded.salt,verifier=excluded.verifier",
      [id, salt, result.toString("hex")],
    );
    await q(
      "insert into md.platform_audit_logs(id,actor,action,detail) values(gen_random_uuid(),$1,$2,'{}')",
      [id, action],
    );
  }
  await q("delete from md.login_sessions where expires<now() or digest=$1", [
    digest(session),
  ]);
  const raw = random();
  await q(
    "insert into md.login_sessions values($1,$2,now()+interval '12 hours')",
    [digest(raw), id],
  );
  await q("delete from md.login_limits where bucket=$1", [
    digest(action + ":" + email),
  ]);
  return { raw };
}
export async function handleHelp(q: Query, actor: string, b: any) {
  const one = async (s: string, p: any[]) => (await q(s, p))[0];
  if (!(await one("select id from md.profiles where id=$1 and admin", [actor])))
    return { error: "Admin required" };
  const issue = b.action === "issueCode";
  if (issue && b.verified !== true) return { error: "Verify identity first" };
  const ticket = await one(
    "select h.account from md.login_help h join md.profiles p on p.id=h.account where h.id=$1 and not p.admin and h.state='Pending' for update of p,h",
    [b.id],
  );
  if (!ticket) return { error: "Request no longer pending" };
  const code = issue ? randomBytes(16).toString("hex") : null;
  if (issue)
    await q(
      "update md.login_help set state='Replaced',digest=null where account=$1 and state='Issued'",
      [ticket.account],
    );
  await q(
    "update md.login_help set state=$1,digest=$2,handled_by=$3,expires=now()+interval '15 minutes' where id=$4",
    [issue ? "Issued" : "Declined", code ? digest(code) : null, actor, b.id],
  );
  await q(
    "insert into md.platform_audit_logs(id,actor,action,detail) values(gen_random_uuid(),$1,$2,$3)",
    [
      actor,
      b.action,
      JSON.stringify({ ticket: b.id, account: ticket.account }),
    ],
  );
  return { code };
}
