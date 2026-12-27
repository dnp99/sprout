"use client";
import { GroupActivityHistory } from "./GroupActivityHistory";
import { GroupDirectory } from "./GroupDirectory";
import { useAccountSections } from "@/components/settings/AccountSettings";
import { SettingsWorkspace } from "@/components/settings/SettingsWorkspace";
import { Settings, Users, Tags, History, Sparkles, Shield, Wallet } from "lucide-react";
import { GroupPersonalSettings } from "./GroupPersonalSettings";
import { GroupRulesPanel } from "./GroupRulesPanel";
import { WhatsNewCard } from "@/components/settings/WhatsNew";
import { PwaInstallCard } from "@/components/settings/PwaInstallCard";
import { useGroupConfirmation } from "./useGroupConfirmation";
import { GroupDetailsPanel } from "./GroupDetailsPanel";
import { GroupLeavePanel } from "./GroupLeavePanel";
import { GroupMembersPanel } from "./GroupMembersPanel";
import { GroupCategorySettings } from "./GroupCategorySettings";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { GroupSnapshot } from "@/lib/groups/dto";
import type { GroupOperation } from "@/lib/groups/validation";
import { Panel } from "./ui";

/** The sections of Group settings. Each panel owns its own controls; errors and
 * confirmations are shared so only one is ever open. */
export function GroupSettings({
  data,
  run,
  busy,
  onLeave,
  onPersonalChange,
}: {
  data: GroupSnapshot;
  run: (op: GroupOperation) => Promise<{ id?: string; token?: string } | null>;
  busy: boolean;
  onLeave: () => void;
  /** Plan 036 prefs live outside the group revision; reload the snapshot after. */
  onPersonalChange?: () => void;
}) {
  const navigation = useTranslations("settingsNavigation");
  const personalText = useTranslations("groupPersonal");
  const account = useAccountSections();
  const { confirm, confirmation } = useGroupConfirmation();
  const t = useTranslations("groups"),
    settings = useTranslations("groupSettings"),
    [error, setError] = useState("");
  const act = async (op: GroupOperation) => {
    try {
      const result = await run(op);
      setError("");
      return result;
    } catch (e) {
      setError(e instanceof Error ? e.message : t("failed"));
      return null;
    }
  };
  return (
    <div className="space-y-4">
      {confirmation}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <SettingsWorkspace
        ledger={data.group.name}
        busy={busy}
        sections={[
          {
            id: "details",
            label: navigation("details"),
            icon: Settings,
            content: <GroupDetailsPanel key={data.group.name} data={data} act={act} busy={busy} />,
          },
          {
            id: "personal",
            label: personalText("settingsTitle"),
            icon: Wallet,
            content: (
              <GroupPersonalSettings
                groupId={data.group.id}
                onChanged={() => onPersonalChange?.()}
              />
            ),
          },
          {
            id: "members",
            label: navigation("members"),
            icon: Users,
            content: <GroupMembersPanel data={data} act={act} busy={busy} confirm={confirm} />,
          },
          {
            id: "categories",
            label: navigation("categories"),
            icon: Tags,
            content: <GroupCategorySettings data={data} run={run} busy={busy} />,
          },
          {
            id: "rules",
            label: navigation("rules"),
            icon: Tags,
            content: <GroupRulesPanel data={data} run={run} busy={busy} />,
          },
          {
            id: "activity",
            label: navigation("activity"),
            icon: History,
            content: <GroupActivityHistory key={data.group.id} data={data} />,
          },
          ...account,
          {
            id: "app",
            label: navigation("appInfo"),
            icon: Sparkles,
            area: "app",
            content: (
              <>
                <PwaInstallCard />
                <WhatsNewCard />
              </>
            ),
          },
          {
            id: "management",
            label: navigation("managementPanel"),
            icon: Shield,
            area: "management",
            content: (
              <>
                <GroupLeavePanel
                  data={data}
                  act={act}
                  busy={busy}
                  confirm={confirm}
                  onLeave={onLeave}
                />
                <Panel>
                  <h2 className="mb-3 font-bold">{settings("otherGroups")}</h2>
                  <fieldset disabled={busy} className="min-w-0">
                    <GroupDirectory embedded />
                  </fieldset>
                </Panel>
              </>
            ),
          },
        ]}
      />
    </div>
  );
}
