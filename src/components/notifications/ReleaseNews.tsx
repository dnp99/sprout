"use client";

import { useEffect } from "react";
import {
  ReleaseHighlights,
  useCanConnectBank,
  useReleaseDate,
  type HighlightTarget,
} from "@/components/settings/ReleaseHighlights";
import { LoadingStatus } from "@/components/ui/LoadingIndicator";
import { CURRENT_RELEASE, hasUnseenRelease } from "@/lib/whats-new";
import { useStore } from "@/state/store";

/** The bell's What's new tab. Reading it here counts as seeing the release, so its pop-up does
 * not follow. If that cannot be saved, the pop-up simply still comes. */
export function ReleaseNews({ onOpen }: { onOpen: (target: HighlightTarget) => void }) {
  const canConnect = useCanConnectBank();
  const date = useReleaseDate();
  const unseen = useStore((s) => hasUnseenRelease(s.user.whatsNewSeenVersion));
  const acknowledge = useStore((s) => s.acknowledgeRelease);
  const ready = canConnect !== null;
  useEffect(() => {
    if (ready && unseen) void acknowledge(CURRENT_RELEASE.version).catch(() => {});
  }, [ready, unseen, acknowledge]);
  if (canConnect === null)
    return (
      <div className="flex justify-center py-10">
        <LoadingStatus size={24} />
      </div>
    );
  return (
    <>
      <p className="px-6 pb-1 pt-4 text-meta font-semibold text-muted lg:px-4">{date}</p>
      <ReleaseHighlights look="rows" canConnect={canConnect} onOpen={onOpen} />
    </>
  );
}
