import { useEffect, useState } from "react";

/** What `load` answers for a signed-in person, asked again whenever they come back to
 *  the app: an installed one is resumed far more often than it is opened anew. Null
 *  until then, without `userId`, and when it fails, which stays silent. `load` must be
 *  a stable function. A changed `version` asks again, keeping the last answer until then. */
export function useVisitData<T>(
  load: () => Promise<T>,
  userId: string | null,
  version = 0,
): T | null {
  const [data, setData] = useState<{ userId: string; value: T } | null>(null);
  useEffect(() => {
    if (!userId) return;
    let live = true;
    const ask = () => {
      if (document.visibilityState !== "visible") return;
      load()
        .then((value) => live && setData({ userId, value }))
        .catch(() => {});
    };
    ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", ask);
    };
  }, [load, userId, version]);
  return data && data.userId === userId ? data.value : null;
}
