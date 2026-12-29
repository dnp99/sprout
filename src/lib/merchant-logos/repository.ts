import { eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { merchantLogos } from "@/db/schema";
import { downloadLogo } from "./download";
import { logoKeys } from "./keys";

const AT_ONCE = 8;
/** Together with the timeout, keeps a sync well inside the time a request may run. */
const MAX_NEW = 80;
const TIMEOUT_MS = 10_000;

/** Save the logos not held yet, given as store key → address. The first logo saved for a
 *  name stays. Returns false when some were left for another time. */
export async function saveLogos(logos: ReadonlyMap<string, string>): Promise<boolean> {
  if (logos.size === 0) return true;
  const db = getDb();
  const held = await db
    .select({ key: merchantLogos.merchantKey })
    .from(merchantLogos)
    .where(inArray(merchantLogos.merchantKey, [...logos.keys()]));
  const known = new Set(held.map((row) => row.key));
  const missing = [...logos].filter(([key]) => !known.has(key));
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const wanted = missing.slice(0, MAX_NEW);
  for (let start = 0; start < wanted.length && !signal.aborted; start += AT_ONCE) {
    const rows = await Promise.all(
      wanted.slice(start, start + AT_ONCE).map(async ([key, url]) => {
        const image = await downloadLogo(url, signal);
        return image ? [{ merchantKey: key, image }] : [];
      }),
    );
    if (rows.flat().length)
      await db.insert(merchantLogos).values(rows.flat()).onConflictDoNothing();
  }
  return !signal.aborted && wanted.length === missing.length;
}

/** Logo ids for the names that have one, keyed by the name as it was given. */
export async function findLogos(names: string[]): Promise<Record<string, string>> {
  const keysByName = names.map((name) => [name, logoKeys(name)] as const);
  const keys = [...new Set(keysByName.flatMap(([, list]) => list))];
  if (keys.length === 0) return {};
  const rows = await getDb()
    .select({ id: merchantLogos.id, key: merchantLogos.merchantKey })
    .from(merchantLogos)
    .where(inArray(merchantLogos.merchantKey, keys));
  const idByKey = new Map(rows.map((row) => [row.key, row.id]));
  return Object.fromEntries(
    keysByName.flatMap(([name, list]) => {
      const key = list.find((candidate) => idByKey.has(candidate));
      return key ? [[name, idByKey.get(key)!]] : [];
    }),
  );
}

export async function readLogo(id: string): Promise<Buffer | null> {
  const [row] = await getDb()
    .select({ image: merchantLogos.image })
    .from(merchantLogos)
    .where(eq(merchantLogos.id, id));
  return row ? Buffer.from(row.image, "base64") : null;
}
