"use client";
import { CategorySettingsList } from "@/components/shared/CategorySettingsList";
import { useState } from "react";
import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { DEFAULT_CATEGORIES } from "@/lib/auth/defaultCategories";
import type { GroupSnapshot, GroupCategory } from "@/lib/groups/dto";
import type { GroupOperation } from "@/lib/groups/validation";
import { CategoryIdentityFields } from "@/components/shared/CategoryIdentityFields";
import { ParentCategorySelect } from "@/components/shared/ParentCategorySelect";
import { CategoryDeleteButton } from "@/components/shared/CategoryDeleteButton";
import { GroupCategoryOrganizer } from "./GroupCategoryOrganizer";
import { GroupDialog, Panel, buttonClass, primaryClass } from "./ui";

/** Editing opens next to its context, rather than silently filling a form far below the list. */
export function GroupCategorySettings({
  data,
  run,
  busy,
}: {
  data: GroupSnapshot;
  run: (op: GroupOperation) => Promise<unknown>;
  busy: boolean;
}) {
  const t = useTranslations("groups");
  const settings = useTranslations("settingsPage");
  const [organizing, setOrganizing] = useState(false);
  const [editing, setEditing] = useState<GroupCategory | null | undefined>();
  const [error, setError] = useState("");
  const editable = !data.group.archivedAt;
  return (
    <>
      <Panel tone="peach">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">{t("categories")}</h2>
          {editable && (
            <div className="flex flex-wrap gap-2 max-lg:w-full">
              <button
                className={`action-button ${buttonClass}`}
                disabled={busy}
                onClick={() => setOrganizing(true)}
              >
                {t("treeTitle")}
              </button>
              <button
                className={`action-button ${buttonClass}`}
                disabled={busy}
                onClick={() => {
                  setError("");
                  setEditing(null);
                }}
              >
                {t("addCategory")}
              </button>
            </div>
          )}
        </div>
        <p className="mt-2 text-sm text-muted">{settings("categoryScope")}</p>
        <CategorySettingsList
          categories={data.categories.filter((category) => !category.archived)}
          disabled={busy}
          onEdit={
            editable
              ? (id) => {
                  setError("");
                  setEditing(data.categories.find((category) => category.id === id));
                }
              : undefined
          }
        />
      </Panel>
      {editing !== undefined && (
        <GroupDialog
          width={440}
          title={t(editing ? "editCategory" : "addCategory")}
          onClose={() => {
            if (!busy) setEditing(undefined);
          }}
        >
          <CategoryEditor
            key={editing?.id ?? "new"}
            category={editing}
            categories={data.categories.filter((category) => !category.archived)}
            busy={busy}
            error={error}
            onSave={async (value) => {
              try {
                const result = await run({
                  type: "category",
                  id: editing?.id,
                  ...value,
                  archived: false,
                });
                if (result) setEditing(undefined);
              } catch (e) {
                setError(e instanceof Error ? e.message : t("failed"));
              }
            }}
            onDelete={
              editing
                ? async () => {
                    try {
                      const result = await run({ type: "categoryDelete", id: editing.id });
                      if (result) setEditing(undefined);
                    } catch (e) {
                      setError(e instanceof Error ? e.message : t("failed"));
                    }
                  }
                : undefined
            }
          />
        </GroupDialog>
      )}
      {organizing && (
        <GroupCategoryOrganizer
          data={data}
          run={run}
          busy={busy}
          onDone={() => setOrganizing(false)}
        />
      )}
    </>
  );
}
function CategoryEditor({
  category,
  categories,
  busy,
  error,
  onSave,
  onDelete,
}: {
  category: GroupCategory | null;
  categories: GroupCategory[];
  busy: boolean;
  error: string;
  onSave: (value: {
    name: string;
    emoji: string;
    color: string;
    parentId?: string;
  }) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const t = useTranslations("groups");
  const [name, setName] = useState(category?.name ?? "");
  const [emoji, setEmoji] = useState(category?.emoji ?? "🏷️");
  const [parentId, setParentId] = useState("");
  return (
    <form
      className="mt-4 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const parent = categories.find((item) => item.id === parentId);
        // Not asked for: editing keeps the saved colour, a subcategory takes its parent's.
        void onSave({
          name,
          emoji,
          color: category?.color ?? parent?.color ?? DEFAULT_CATEGORIES[0].color,
          ...(parent && { parentId: parent.id }),
        });
      }}
    >
      <CategoryIdentityFields
        name={name}
        emoji={emoji}
        onName={setName}
        onEmoji={setEmoji}
        disabled={busy}
      />
      {!category && (
        <ParentCategorySelect
          categories={categories}
          value={parentId}
          onChange={setParentId}
          disabled={busy}
        />
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <button className={`action-button ${primaryClass}`} disabled={busy || !name.trim()}>
        {t("save")}
      </button>
      {onDelete && <CategoryDeleteButton disabled={busy} onDelete={() => void onDelete()} />}
    </form>
  );
}
