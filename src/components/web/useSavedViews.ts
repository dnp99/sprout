"use client";

import { useRef, useState } from "react";
import type { SavedView, ViewFilters } from "@/lib/views/types";

/** Both layouts use the same server list and only reflect successful writes. */
export function useSavedViews() {
  const [views, setViews] = useState<SavedView[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"load" | "save" | "manage" | null>(null);
  const pending = useRef(false);

  async function request(kind: "load" | "save" | "manage", run: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    const setPending = kind === "load" ? setLoading : setBusy;
    setPending(true);
    setError(null);
    try {
      await run();
    } catch {
      setError(kind);
    } finally {
      pending.current = false;
      setPending(false);
    }
  }

  const load = () =>
    request("load", async () => {
      const res = await fetch("/api/views");
      if (!res.ok) throw new Error("Could not load saved views");
      const { views } = (await res.json()) as { views: SavedView[] };
      setViews(views);
    });

  const save = (name: string, filters: ViewFilters, onSaved: () => void) =>
    request("save", async () => {
      const res = await fetch("/api/views", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, filters }),
      });
      if (!res.ok) throw new Error("Could not save view");
      const { view } = (await res.json()) as { view: SavedView };
      setViews((old) => [view, ...old]);
      onSaved();
    });

  const rename = (id: string, name: string, onRenamed: () => void) =>
    request("manage", async () => {
      const res = await fetch(`/api/views/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) throw new Error("Could not rename view");
      setViews((old) => old.map((view) => (view.id === id ? { ...view, name } : view)));
      onRenamed();
    });

  const remove = (id: string) =>
    request("manage", async () => {
      const res = await fetch(`/api/views/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Could not delete view");
      setViews((old) => old.filter((view) => view.id !== id));
    });

  return { views, loading, busy, error, load, save, rename, remove };
}
