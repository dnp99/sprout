import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { RulesPanel } from "./RulesPanel";

vi.mock("next-intl", () => {
  const t = (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${Object.values(values).join(",")}` : key;
  return { useTranslations: () => t };
});
vi.mock("@/components/ui/Select", () => ({
  Select: (props: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} />,
}));
const refresh = vi.fn(async () => {});
const state = {
  categories: [{ id: "food", name: "Food", emoji: "🛒", parentId: null }],
  transactions: [
    {
      merchant: "Maple Market",
      categoryId: "food",
      amountCents: -500,
      occurredAt: "2026-10-01T12:00:00.000Z",
    },
  ],
  refresh,
};
vi.mock("@/state/store", () => ({
  useStore: (select: (s: typeof state) => unknown) => select(state),
}));

let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
async function render(fetcher: typeof fetch) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", fetcher);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<RulesPanel />));
}

it("loads rules once, saves a learned one and shows the reloaded list", async () => {
  const rules: object[] = [];
  const fetcher = vi.fn(async (_url: unknown, init?: RequestInit) => {
    if (init?.method === "POST")
      rules.push({ id: "r", pattern: "MAPLE MARKET", label: "Maple Market", categoryId: "food" });
    return Response.json(init?.method === "POST" ? { id: "r", applied: 0 } : { rules: [...rules] });
  });
  await render(fetcher as unknown as typeof fetch);
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(container.textContent).toContain("yourRules:0");
  const make = container.querySelector<HTMLButtonElement>(
    '[aria-label="makeRuleFor:Maple Market"]',
  )!;
  await act(async () => make.click());
  expect(JSON.parse(fetcher.mock.calls[1][1]!.body as string)).toEqual({
    merchant: "Maple Market",
    categoryId: "food",
    apply: false,
  });
  expect(container.textContent).toContain("yourRules:1");
  expect(refresh).not.toHaveBeenCalled();
});

it("says when rules could not be loaded", async () => {
  await render((async () =>
    Response.json({ error: "Offline" }, { status: 500 })) as unknown as typeof fetch);
  expect(container.querySelector('[role="alert"]')?.textContent).toBe("Offline");
});
