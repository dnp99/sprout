import env from "@next/env";
import { closeDb } from "../src/db";
import { resyncDetachedCopies } from "../src/lib/group-personal/resync-detached";

/** Run once after deploying read-only group shares: brings every hand-edited
 *  Personal copy back in line with its group record. See
 *  docs/group-share-to-personal.md. */
async function main() {
  env.loadEnvConfig(process.cwd());
  const result = await resyncDetachedCopies();
  console.log(`Re-synced ${result.copies} copies across ${result.groups} groups.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
