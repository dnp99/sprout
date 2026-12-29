import { readLogo } from "@/lib/merchant-logos/repository";
import { isUuid } from "@/lib/uuid";

/** A store's logo. Outside /api, whose answers are never cached. It needs no sign-in: it
 *  is a public logo behind a random id, and says nothing about anyone. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const image = isUuid(id) ? await readLogo(id).catch(() => null) : null;
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image), {
    headers: {
      "Content-Type": "image/png",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
