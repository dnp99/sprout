import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { ReceiptScanButton } from "./ReceiptScanButton";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));

let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});
function render(onScanned = vi.fn()) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<ReceiptScanButton onScanned={onScanned} />));
  return onScanned;
}
async function choose(file: File) {
  const input = container.querySelector<HTMLInputElement>("input[type=file]")!;
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

it("pre-fills one expense from the receipt total and confirms the fill", async () => {
  const fetch = vi.fn(async () =>
    Response.json({
      draft: {
        merchant: "Corner Store",
        date: "2026-12-10",
        totalCents: 1250,
        items: [{ description: "Milk", amountCents: 1100 }],
      },
    }),
  );
  vi.stubGlobal("fetch", fetch);
  const onScanned = render();
  await choose(new File(["x"], "r.jpg", { type: "image/jpeg" }));
  expect(fetch).toHaveBeenCalledWith(
    "/api/import/receipt",
    expect.objectContaining({ method: "POST" }),
  );
  expect(onScanned).toHaveBeenCalledWith({
    merchant: "Corner Store",
    amountCents: 1250,
    date: "2026-12-10",
  });
  expect(container.querySelector('[role="status"]')?.textContent).toBe("scanFilled");
});

it("rejects unsupported files locally and surfaces server errors without filling", async () => {
  const fetch = vi.fn(async () => Response.json({ error: "Not configured" }, { status: 503 }));
  vi.stubGlobal("fetch", fetch);
  const onScanned = render();
  await choose(new File(["x"], "r.heic", { type: "image/heic" }));
  expect(fetch).not.toHaveBeenCalled();
  expect(container.querySelector('[role="alert"]')?.textContent).toBe("fileError");
  await choose(new File(["x"], "r.png", { type: "image/png" }));
  expect(container.querySelector('[role="alert"]')?.textContent).toBe("Not configured");
  expect(onScanned).not.toHaveBeenCalled();
});
