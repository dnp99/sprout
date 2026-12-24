// @vitest-environment jsdom
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCategoryRail } from "./useCategoryRail";

function screen(width: number) {
  const listeners = new Set<() => void>();
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      return width >= Number(query.match(/\d+/)![0]);
    },
    addEventListener: (_: string, notify: () => void) => listeners.add(notify),
    removeEventListener: (_: string, notify: () => void) => listeners.delete(notify),
  }));
  return (next: number) => {
    width = next;
    listeners.forEach((notify) => notify());
  };
}

let root: Root | undefined;
function renderRail() {
  const result = {} as { current: ReturnType<typeof useCategoryRail> };
  function Probe() {
    const rail = useCategoryRail();
    useEffect(() => {
      result.current = rail;
    });
    return null;
  }
  root = createRoot(document.createElement("div"));
  act(() => root!.render(<Probe />));
  return { result };
}

beforeEach(() => vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true));
afterEach(() => {
  act(() => root?.unmount());
  vi.unstubAllGlobals();
});

describe("useCategoryRail", () => {
  it("starts closed on a small laptop and open on a wider screen", () => {
    const resize = screen(1024);
    const { result } = renderRail();
    expect(result.current.collapsed).toBe(true);
    act(() => resize(1280));
    expect(result.current.collapsed).toBe(false);
  });

  it("keeps the reader's choice when the window is resized", () => {
    const resize = screen(1024);
    const { result } = renderRail();
    act(() => result.current.toggleCollapsed());
    expect(result.current.collapsed).toBe(false);
    act(() => resize(1440));
    act(() => resize(1100));
    expect(result.current.collapsed).toBe(false);
  });
});
