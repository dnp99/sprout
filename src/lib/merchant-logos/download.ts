const MAX_BYTES = 200_000;
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Only Plaid's own servers, so a bad reply can't make ours fetch anything else. */
export function isPlaidLogo(url: string): boolean {
  if (!URL.canParse(url)) return false;
  const { protocol, hostname, port } = new URL(url);
  return protocol === "https:" && port === "" && hostname.endsWith(".plaid.com");
}

/** The logo as base64, or null when it can't be had: a letter is shown instead. */
export async function downloadLogo(url: string, signal: AbortSignal): Promise<string | null> {
  if (!isPlaidLogo(url)) return null;
  try {
    const response = await fetch(url, { redirect: "error", cache: "no-store", signal });
    if (!response.ok || Number(response.headers.get("content-length")) > MAX_BYTES) return null;
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > MAX_BYTES || !PNG.every((byte, index) => bytes[index] === byte)) return null;
    return bytes.toString("base64");
  } catch {
    return null;
  }
}
