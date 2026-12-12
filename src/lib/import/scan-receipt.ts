import { isReceiptImage, type ReceiptDraft } from "./receipt";

/** Client half of receipt scanning, shared by the Import page's receipt source
 * and the mobile Add sheet's Scan receipt button. Extraction only: the caller
 * decides how the draft is reviewed before anything is saved. Throws an Error
 * whose message is safe to show (the server's localized-by-caller fallback).
 * Aborting `signal` rejects with the fetch AbortError, which callers ignore. */
export async function scanReceipt(
  file: File,
  messages: { fileError: string; failed: string },
  signal?: AbortSignal,
): Promise<ReceiptDraft> {
  if (!isReceiptImage(file)) throw Error(messages.fileError);
  const body = new FormData();
  body.append("image", file);
  const response = await fetch("/api/import/receipt", { method: "POST", body, signal });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.draft) throw Error(result.error || messages.failed);
  return result.draft as ReceiptDraft;
}
