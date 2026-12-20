import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { passwordAttempts } from "@/db/schema";
import { hashResetValue } from "./passwordReset";

export const ATTEMPT_WINDOW_SECONDS = 15 * 60;
/** One person mistyping, seen from one connection. */
export const MAX_PAIR_ATTEMPTS = 5;
/** One connection trying many accounts. Room for a shared home or office. */
export const MAX_IP_ATTEMPTS = 30;
/** Many connections trying one account. High, because reaching it also keeps the
 *  real owner out until the window passes or they reset their password. */
export const MAX_ACCOUNT_ATTEMPTS = 50;

/** Settings checks count apart from login, so a stranger guessing at the login
 *  page can't stop the signed-in owner from changing their password. */
export const loginAccount = (email: string) => `login:${email}`;
export const reauthAccount = (userId: string) => `reauth:${userId}`;

export type AttemptCounts = {
  pair: number;
  ip: number;
  account: number;
  /** Seconds until the oldest counted attempt in each group expires. */
  pairWait: number | null;
  ipWait: number | null;
  accountWait: number | null;
};

/** Seconds to wait, or 0 when another attempt is allowed. */
export function attemptWait(counts: AttemptCounts): number {
  const waits: Array<number | null> = [];
  if (counts.pair >= MAX_PAIR_ATTEMPTS) waits.push(counts.pairWait);
  if (counts.ip >= MAX_IP_ATTEMPTS) waits.push(counts.ipWait);
  if (counts.account >= MAX_ACCOUNT_ATTEMPTS) waits.push(counts.accountWait);
  return waits.length ? Math.max(1, ...waits.map((wait) => Math.ceil(wait ?? 0))) : 0;
}

type Reservation = { accountHash: string; ipHash: string; id: string } | { wait: number };

/** Count this attempt before checking the password. Counting afterwards would let
 *  a burst of parallel guesses all pass while the total still reads zero. */
async function reserve(account: string, ip: string): Promise<Reservation> {
  const db = getDb();
  const accountHash = hashResetValue(account);
  const ipHash = hashResetValue(ip);
  const live = sql`${passwordAttempts.createdAt} > now() - make_interval(secs => ${ATTEMPT_WINDOW_SECONDS})`;
  const byAccount = sql`${passwordAttempts.accountHash} = ${accountHash}`;
  const byIp = sql`${passwordAttempts.ipHash} = ${ipHash}`;
  const count = (where: ReturnType<typeof sql>) =>
    sql<number>`(count(*) filter (where ${where}))::int`;
  const wait = (where: ReturnType<typeof sql>) =>
    sql<
      number | null
    >`(extract(epoch from min(${passwordAttempts.createdAt}) filter (where ${where}) - now()) + ${ATTEMPT_WINDOW_SECONDS})::float8`;

  return db.transaction(async (tx) => {
    // Always account first, then address, so two requests can't deadlock.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`a:${accountHash}`}, 0))`);
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`i:${ipHash}`}, 0))`);
    const [counts] = await tx
      .select({
        pair: count(sql`${byAccount} and ${byIp}`),
        ip: count(byIp),
        account: count(byAccount),
        pairWait: wait(sql`${byAccount} and ${byIp}`),
        ipWait: wait(byIp),
        accountWait: wait(byAccount),
      })
      .from(passwordAttempts)
      .where(sql`${live} and (${byAccount} or ${byIp})`);
    const seconds = attemptWait(counts);
    // Blocked tries aren't recorded; retrying must not push the end further away.
    if (seconds) return { wait: seconds };
    const [row] = await tx
      .insert(passwordAttempts)
      .values({ accountHash, ipHash })
      .returning({ id: passwordAttempts.id });
    return { accountHash, ipHash, id: row.id };
  });
}

/** Attempts are useless after the window. Rows another request is already removing
 *  are skipped so cleanup never makes a login wait. */
async function removeExpired() {
  await getDb().execute(sql`
    delete from password_attempts where id in (
      select id from password_attempts
      where created_at <= now() - make_interval(secs => ${ATTEMPT_WINDOW_SECONDS})
      limit 500 for update skip locked
    )`);
}

/** `skipped`: there was no password to guess, so the try isn't held against anyone. */
export type PasswordCheck = "matched" | "wrong" | "skipped";
export type LimitedCheck = { result: PasswordCheck } | { retryAfterSeconds: number };

/** Run a password check inside the guessing limits. */
export async function limitPasswordCheck(
  account: string,
  ip: string,
  check: () => Promise<PasswordCheck>,
): Promise<LimitedCheck> {
  const reserved = await reserve(account, ip);
  if ("wait" in reserved) return { retryAfterSeconds: reserved.wait };
  const result = await check();
  if (result === "matched") {
    // Forget this person's typos, but keep what other connections did: the owner
    // signing in must not hand an attacker a fresh set of guesses.
    await getDb()
      .delete(passwordAttempts)
      .where(
        and(
          eq(passwordAttempts.accountHash, reserved.accountHash),
          eq(passwordAttempts.ipHash, reserved.ipHash),
        ),
      );
  } else if (result === "skipped") {
    await getDb().delete(passwordAttempts).where(eq(passwordAttempts.id, reserved.id));
  }
  await removeExpired().catch((error) => console.error("Password attempt cleanup failed:", error));
  return { result };
}

/** Proving control of the email ends any block on the account. */
export async function clearPasswordAttempts(user: { id: string; email: string }) {
  await getDb()
    .delete(passwordAttempts)
    .where(
      inArray(
        passwordAttempts.accountHash,
        [loginAccount(user.email), reauthAccount(user.id)].map(hashResetValue),
      ),
    );
}
