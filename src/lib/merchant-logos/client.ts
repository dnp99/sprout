"use client";

import { useEffect, useSyncExternalStore } from "react";
import { fetchWithTimeout } from "@/lib/api";
import { MAX_NAMES } from "./validation";

/** Logo ids by name; null once asked and there is none. In memory only. */
const known = new Map<string, string | null>();
const waiting = new Set<string>();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** The logo's address, or null while unknown or when there is none. Rows drawn together
 *  ask together, and each name is asked about once. */
export function useMerchantLogo(name: string): string | null {
  const id = useSyncExternalStore(
    subscribe,
    () => known.get(name) ?? null,
    () => null,
  );
  useEffect(() => {
    if (!name || known.has(name)) return;
    waiting.add(name);
    timer ??= setTimeout(ask, 30);
  }, [name]);
  return id && `/merchant-logos/${id}`;
}

async function ask() {
  timer = undefined;
  const names = [...waiting].slice(0, MAX_NAMES);
  for (const name of names) {
    waiting.delete(name);
    known.set(name, null);
  }
  if (waiting.size) timer = setTimeout(ask, 0);
  try {
    const response = await fetchWithTimeout("/api/merchant-logos", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ names }),
    });
    if (!response.ok) throw new Error(String(response.status));
    const { logos } = (await response.json()) as { logos: Record<string, string> };
    for (const [name, id] of Object.entries(logos)) known.set(name, id);
    for (const listener of listeners) listener();
  } catch {
    // Letters stay. Forgotten, so rows drawn later ask again.
    for (const name of names) known.delete(name);
  }
}
