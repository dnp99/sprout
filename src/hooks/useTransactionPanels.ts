"use client";
import { useEffect, useSyncExternalStore } from "react";
import {
  restoreSidebar,
  stepSidebarAside,
  useSidebarCollapsed,
} from "@/components/shared/useSidebarCollapsed";
import { devicePreference } from "@/lib/device-preference";
import { useDesktop } from "./useDesktop";

export const TRANSACTION_PANELS = ["categories", "summary"] as const;
export type TransactionPanel = (typeof TRANSACTION_PANELS)[number];

/** From this width the full sidebar, both panels and a readable list fit together. */
const ROOM_WITH_SIDEBAR = 1440;
/** From this width they fit once the sidebar shrinks to icons. Below it, one at a time. */
export const ROOM_WITHOUT_SIDEBAR = 1200;

const preference = devicePreference("sprout-transaction-panels", "summary");
const save = (panels: readonly TransactionPanel[]) => preference.set(panels.join(","));

/** Which panels stand beside desktop Transactions, shared by Personal and Groups and
 * remembered on this device. The sidebar gives up its room only when the reader opens
 * the second panel, never because the page was opened, and has it back when a panel
 * closes or the page is left. An open record stands in for the summary, and for the
 * categories too unless the window is wide; choosing either panel closes the record. */
export function useTransactionPanels(record?: { open: boolean; close: () => void }) {
  const saved = useSyncExternalStore(preference.subscribe, preference.get, () => "summary");
  const wide = useDesktop(ROOM_WITH_SIDEBAR);
  const laptop = useDesktop(ROOM_WITHOUT_SIDEBAR);
  const { collapsed } = useSidebarCollapsed();
  const wanted = TRANSACTION_PANELS.filter((panel) => saved.split(",").includes(panel));
  const roomForBoth = wide || (laptop && collapsed);
  const open: readonly TransactionPanel[] =
    wanted.length > 1 && !roomForBoth ? ["summary"] : wanted;

  useEffect(() => {
    if (wide) restoreSidebar();
  }, [wide]);
  useEffect(() => restoreSidebar, []);

  const toggle = (panel: TransactionPanel) => {
    if (open.includes(panel)) {
      save(open.filter((other) => other !== panel));
      restoreSidebar();
    } else if (!open.length || !laptop) {
      save([panel]);
    } else {
      if (!roomForBoth) stepSidebarAside(() => save(["summary"]));
      save(TRANSACTION_PANELS);
    }
  };
  if (!record?.open) return { open, toggle };
  const beside = open.filter((panel) => wide && panel === "categories");
  return {
    open: beside,
    toggle: (panel: TransactionPanel) => {
      if (panel === "categories" && wide) return toggle(panel);
      record.close();
      if (!open.includes(panel)) toggle(panel);
    },
  };
}
