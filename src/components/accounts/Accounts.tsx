"use client";
import { useDesktop } from "@/hooks/useDesktop";
import { useStore } from "@/state/store";
import { AccountList } from "./AccountList";

/** Phone: the list; an account opens on its own screen (`AccountDetail`). */
export function Accounts() {
  const set = useStore((s) => s.set);
  const desktop = useDesktop();
  if (desktop) return null;
  return (
    <div className="px-4 pb-4">
      <AccountList
        onSelect={(id) => set({ selectedAccountId: id, mobileScreen: "accountDetail" })}
      />
    </div>
  );
}
