import env from "@next/env";
import { and, eq, isNull } from "drizzle-orm";
import { closeDb, getDb } from "../src/db";
import { groupMembers, groupPersonalNotices, groups, users } from "../src/db/schema";
import { seedUser } from "../src/db/seed-data";

const MERCHANTS = [
  "Maple Market",
  "Cedar Cafe",
  "Willow Transit",
  "Birch Books",
  "Pine Utilities",
  "Elm Cinema",
  "Oak Pharmacy",
  "Harbour Bakery",
  "Lakeside Hardware",
  "Garden Diner",
];

/** Tops the demo account up to ten unread "share was removed" alerts, to try the
 * summary card. Only alerts are added: no group record or Personal row changes. */
async function main() {
  env.loadEnvConfig(process.cwd());
  const db = getDb();
  const [user] = await db.select().from(users).where(eq(users.email, seedUser.email));
  if (!user) throw new Error("Existing demo account required.");
  const [group] = await db
    .select({ id: groups.id, name: groups.name })
    .from(groupMembers)
    .innerJoin(groups, eq(groups.id, groupMembers.groupId))
    .where(and(eq(groupMembers.userId, user.id), eq(groupMembers.status, "active")))
    .limit(1);
  if (!group) throw new Error("The demo account needs an active group.");
  const unread = await db
    .select({ id: groupPersonalNotices.id })
    .from(groupPersonalNotices)
    .where(
      and(
        eq(groupPersonalNotices.userId, user.id),
        eq(groupPersonalNotices.kind, "voided"),
        isNull(groupPersonalNotices.seenAt),
      ),
    );
  const missing = MERCHANTS.slice(0, Math.max(0, MERCHANTS.length - unread.length));
  if (!process.argv.includes("--apply")) {
    console.log(`Dry run: add ${missing.length} unread alerts. Use --apply to save.`);
    return;
  }
  if (missing.length)
    await db.insert(groupPersonalNotices).values(
      missing.map((merchant) => ({
        userId: user.id,
        groupId: group.id,
        kind: "voided",
        merchant,
        groupName: group.name,
      })),
    );
  console.log(`Added ${missing.length} unread alerts to the demo account.`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Demo alerts failed.");
    process.exitCode = 1;
  })
  .finally(closeDb);
