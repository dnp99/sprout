/** Increment only for a curated, user-facing release, never for every deployment. */
export const CURRENT_RELEASE = {
  version: 2,
  publishedOn: "2026-12-20",
  highlights: [
    { key: "navigation", href: "/settings" },
    { key: "home", href: "/home" },
    { key: "trends", href: "/trends" },
  ],
} as const;

/** Missing acknowledgements include existing accounts created before release announcements. */
export function hasUnseenRelease(seenVersion = 0): boolean {
  return seenVersion < CURRENT_RELEASE.version;
}

/** Reject future versions so a client cannot silence announcements that do not exist yet. */
export function validReleaseVersion(version: unknown): version is number {
  return (
    typeof version === "number" &&
    Number.isInteger(version) &&
    version > 0 &&
    version <= CURRENT_RELEASE.version
  );
}
