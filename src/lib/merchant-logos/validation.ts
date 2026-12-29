export const MAX_NAMES = 200;

/** The names to look up, or null when the request isn't a list of them. */
export function parseLogoNames(body: unknown): string[] | null {
  const names = (body as { names?: unknown } | null)?.names;
  if (!Array.isArray(names) || names.length > MAX_NAMES) return null;
  return names.every((name): name is string => typeof name === "string" && name.length <= 500)
    ? [...new Set(names)]
    : null;
}
