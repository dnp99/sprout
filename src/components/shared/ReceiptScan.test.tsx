import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { useReceiptScan, type ReceiptEntry } from "@/hooks/useReceiptScan";
import { ReceiptScanContext } from "./ReceiptScan";
import { TransactionEntryFields } from "./TransactionEntryForm";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/state/store", () => ({
  useStore: (selector: (state: { locale: string }) => unknown) => selector({ locale: "en-CA" }),
}));
vi.mock("@/components/ui/Select", () => ({
  Select: (props: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} />,
}));

let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});

/** The Add sheet's wiring in miniature: one scan control shared via context
 * with the real entry layout, on a phone-width viewport. */
function Sheet({ onScanned }: { onScanned: (entry: ReceiptEntry) => void }) {
  const receipt = useReceiptScan(onScanned);
  return (
    <ReceiptScanContext.Provider value={receipt}>
      <TransactionEntryFields
        amountCents={0}
        income={false}
        onAmountKey={vi.fn()}
        onAmountChange={vi.fn()}
        merchant=""
        onMerchantChange={vi.fn()}
        date="2026-12-12"
        onDateChange={vi.fn()}
        categoryId=""
        onCategoryChange={vi.fn()}
        categories={[]}
        note=""
        onNoteChange={vi.fn()}
        mode="expense"
      />
    </ReceiptScanContext.Provider>
  );
}
function render(onScanned = vi.fn()) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<Sheet onScanned={onScanned} />));
  return onScanned;
}
async function choose(file: File) {
  const input = container.querySelector<HTMLInputElement>("input[type=file]")!;
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}
const status = () => container.querySelector(".receipt-scan-status")?.textContent;
const pending = () => container.querySelectorAll("[data-receipt-pending]").length;
const draft = {
  merchant: "Corner Store",
  date: "2026-12-10",
  totalCents: 1250,
  items: [{ description: "Milk", amountCents: 1100 }],
};

it("sits beside Calculator, locks the three filled fields while reading, then fills once", async () => {
  let respond!: (response: Response) => void;
  vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((resolve) => (respond = resolve))));
  const onScanned = render();
  const row = container.querySelector("label[for]")!.parentElement!;
  expect(row.textContent).toContain("scanButton");
  expect(row.textContent).toContain("title"); // Calculator, same row
  expect(status()).toBe("");
  await choose(new File(["x"], "r.jpg", { type: "image/jpeg" }));
  expect(status()).toBe("scanReading");
  expect(pending()).toBe(3); // amount, merchant, date
  expect(container.querySelector("[data-receipt-pending]")?.hasAttribute("inert")).toBe(true);
  expect(container.textContent).toContain("scanCancel");
  await act(async () => respond(Response.json({ draft })));
  expect(onScanned).toHaveBeenCalledWith({
    merchant: "Corner Store",
    amountCents: 1250,
    date: "2026-12-10",
  });
  expect(pending()).toBe(0);
  expect(container.querySelectorAll("[data-receipt-filled]")).toHaveLength(3);
  expect(status()).toBe("scanFilled");
});

it("cancel stops the request and never fills; errors show inline and clear on edit", async () => {
  let respond!: (response: Response) => void;
  const fetch = vi.fn(
    (_: string, init: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        respond = resolve;
        init.signal?.addEventListener("abort", () => reject(new DOMException("", "AbortError")));
      }),
  );
  vi.stubGlobal("fetch", fetch);
  const onScanned = render();
  await choose(new File(["x"], "r.jpg", { type: "image/jpeg" }));
  const cancel = [...container.querySelectorAll("button")].find(
    (button) => button.textContent === "scanCancel",
  )!;
  await act(async () => cancel.click());
  await act(async () => respond(Response.json({ draft })));
  expect(onScanned).not.toHaveBeenCalled();
  expect(pending()).toBe(0);
  expect(status()).toBe("");

  await choose(new File(["x"], "r.heic", { type: "image/heic" }));
  expect(container.querySelector('[role="alert"]')?.textContent).toBe("fileError");
  const merchant = container.querySelector<HTMLInputElement>('input[maxlength="120"]')!;
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    setter.call(merchant, "Cafe");
    merchant.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(status()).toBe("");
});
