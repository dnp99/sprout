import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { featureFlags, featureFlagUsers } from "@/db/schema";

/** Every flag the code knows. The value is the `key` used in the database. */
export type FeatureFlag = "bank_sync";

/**
 * Whether this person has a feature right now. Read from the database on every
 * call, never cached, so an edit in Neon applies to the next request.
 *
 * Anything unexpected (no row, unknown mode, unreachable database) means off: a
 * flag that fails must hide an unfinished feature, not reveal it.
 */
export async function hasFeature(flag: FeatureFlag, userId: string): Promise<boolean> {
  try {
    const [row] = await getDb()
      .select({ mode: featureFlags.mode, invitedId: featureFlagUsers.userId })
      .from(featureFlags)
      .leftJoin(
        featureFlagUsers,
        and(eq(featureFlagUsers.flagKey, featureFlags.key), eq(featureFlagUsers.userId, userId)),
      )
      .where(eq(featureFlags.key, flag));
    if (row?.mode === "everyone") return true;
    return row?.mode === "invited" && row.invitedId !== null;
  } catch {
    // The database error quotes the query's values, so log only the flag name.
    console.error(`Feature flag ${flag} could not be read; treating it as off.`);
    return false;
  }
}
