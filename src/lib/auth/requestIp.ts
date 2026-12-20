/** Client address for abuse limits. Vercel overwrites `x-forwarded-for`, so a
 *  caller can't choose its own value in production. */
export function requestIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}
