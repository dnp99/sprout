"use client";
import { ArrowRight, Plus, UserPlus } from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { useTranslations } from "next-intl";
import { useStore } from "@/state/store";
import { GroupApiError, groupFetch } from "@/state/groups";
import {
  groupContextPath,
  contextSection,
  soleGroupDestination,
} from "@/lib/groups/context-navigation";
import { useSearchParams, useRouter } from "next/navigation";
import { DEFAULT_GROUP_EMOJI, splitGroupName } from "@/lib/groups/group-name";
import { CategorySetPicker } from "@/components/shared/CategorySetPicker";
import type { CategorySet } from "@/lib/categories/category-set";
import { GroupCards } from "./GroupCards";
import { GroupNameField } from "./GroupNameField";
import { primaryClass, buttonClass, inputClass, Field, Panel } from "./ui";

/** Preview and explicit acceptance make the scope of shared history clear before joining. */
export function GroupDirectory({ embedded = false }: { embedded?: boolean }) {
  const list = useStore((s) => s.groupList),
    load = useStore((s) => s.loadGroupList),
    t = useTranslations("groups"),
    categoryText = useTranslations("categorySet"),
    router = useRouter();
  const search = useSearchParams();
  const section = contextSection("/groups", search.get("section"));
  const [loaded, setLoaded] = useState(false);
  const [action, setAction] = useState<"create" | "join" | null>(null);
  const pendingInvite = useRef(false);
  const invitationAction = useRef<HTMLButtonElement>(null);
  const focusedInvite = useRef(false);
  const pendingCreate = useRef<{ name: string; categorySet: CategorySet; key: string } | null>(
    null,
  );
  const [categorySet, setCategorySet] = useState<CategorySet>("simple");
  const [name, setName] = useState(""),
    [token, setToken] = useState(""),
    [preview, setPreview] = useState<{ id: string; name: string } | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    load()
      .then(() => setLoaded(true))
      .catch((e) => setError(e.message));
    let code = new URLSearchParams(window.location.search).get("invite");
    try {
      code = code ?? sessionStorage.getItem("sprout-group-invite");
      sessionStorage.removeItem("sprout-group-invite");
    } catch {}
    if (code) {
      pendingInvite.current = true;
      const invitation = code;
      queueMicrotask(() => setToken(invitation));
      window.history.replaceState(null, "", "/groups");
    }
  }, [load]);
  useEffect(() => {
    if (!loaded || embedded) return;
    const destination = soleGroupDestination(
      list,
      section,
      search.get("manage") === "1",
      pendingInvite.current || Boolean(token) || Boolean(search.get("invite")),
    );
    if (destination) router.replace(destination);
  }, [loaded, list, section, search, token, router, embedded]);

  useEffect(() => {
    if (token && pendingInvite.current && !focusedInvite.current) {
      focusedInvite.current = true;
      invitationAction.current?.focus();
    }
  }, [token]);

  // An invitation link opens the join form by itself.
  const form = action ?? (token ? "join" : null);
  const formArea = useRef<HTMLDivElement>(null);
  const empty = !embedded && loaded && !list.length && !form;
  /** The empty state's buttons give way to the form, so focus moves into it. */
  const open = (next: "create" | "join") => {
    setAction(action === next ? null : next);
    if (!embedded && action !== next)
      requestAnimationFrame(() => formArea.current?.querySelector("input")?.focus());
  };
  const actions = (primary: boolean) => {
    const create = (
      <button
        key="create"
        type="button"
        disabled={busy}
        aria-expanded={form === "create"}
        onClick={() => open("create")}
        className={`action-button ${primary ? primaryClass : buttonClass}`}
      >
        <Plus size={16} strokeWidth={2} />
        {t("create")}
      </button>
    );
    const join = (
      <button
        key="join"
        type="button"
        disabled={busy}
        aria-expanded={form === "join"}
        onClick={() => open("join")}
        className={`action-button ${buttonClass}`}
      >
        <UserPlus size={16} strokeWidth={2} />
        {t("join")}
      </button>
    );
    return [create, join];
  };

  const submit = async (type: "create" | "preview" | "join") => {
    setBusy(true);
    setError("");
    try {
      const pending = pendingCreate.current;
      if (type === "create" && (pending?.name !== name || pending.categorySet !== categorySet))
        pendingCreate.current = { name, categorySet, key: crypto.randomUUID() };
      let code = token.trim();
      if (code.includes("?")) {
        try {
          code = new URL(code).searchParams.get("invite") ?? code;
        } catch {}
      }
      const data = await groupFetch<{ id: string; name: string }>(
        "/api/groups",
        type === "create"
          ? { type, name, categorySet, mutationId: pendingCreate.current?.key }
          : { type, token: code },
      );
      if (type === "create") pendingCreate.current = null;
      if (type === "preview") setPreview(data);
      else {
        await load();
        router.push(groupContextPath(data.id, section));
      }
    } catch (e) {
      if (e instanceof GroupApiError) pendingCreate.current = null;
      setError(e instanceof Error ? e.message : t("failed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-5">
      {!embedded && (
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            {/* The phone header already carries the title. */}
            <h1 className="hidden text-[26px] font-bold lg:block">{t("title")}</h1>
            <p className="text-sm text-muted lg:mt-2">{t("separate")}</p>
          </div>
          {loaded && !empty && (
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">{actions(!form)}</div>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {empty && (
        <Panel className="mx-auto flex max-w-md flex-col items-center py-8 text-center">
          <span
            aria-hidden="true"
            className="grid h-14 w-14 place-items-center rounded-[14px] bg-track text-3xl"
          >
            {DEFAULT_GROUP_EMOJI}
          </span>
          <h2 className="mt-4 text-lg font-bold">{t("emptyTitle")}</h2>
          <p className="mt-2 text-body text-muted">{t("emptyBody")}</p>
          <div className="mt-5 grid w-full gap-2 sm:flex sm:w-auto">{actions(true)}</div>
        </Panel>
      )}
      {embedded && <div className="flex flex-wrap gap-2">{actions(false)}</div>}
      {form && (
        // One short field: a full-width form would only be a longer line to cross.
        <div
          ref={formArea}
          className={`w-full max-w-md space-y-4 ${embedded || list.length ? "" : "mx-auto"}`}
        >
          {form === "create" && (
            <Panel>
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit("create");
                }}
              >
                <h2 className="font-bold">{t("create")}</h2>
                <GroupNameField value={name} onChange={setName} />
                <CategorySetPicker
                  value={categorySet}
                  onChange={setCategorySet}
                  label={categoryText("group")}
                  disabled={busy}
                />
                <p className="text-xs text-muted">{t("cadOnly")}</p>
                <button
                  disabled={busy || !splitGroupName(name).label}
                  className={`action-button ${primaryClass}`}
                >
                  {t("create")}
                </button>
              </form>
            </Panel>
          )}
          {form === "join" && (
            <Panel>
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit(preview ? "join" : "preview");
                }}
              >
                <div className="flex items-center gap-2">
                  <UserPlus size={20} strokeWidth={2} className="text-primary" />
                  <h2 className="font-bold">{t("join")}</h2>
                </div>
                <p className="text-sm text-muted">{t("joinHint")}</p>
                <Field label={t("inviteCode")}>
                  <input
                    required
                    autoComplete="off"
                    disabled={busy}
                    placeholder={t("invitePlaceholder")}
                    value={token}
                    onChange={(e) => {
                      setToken(e.target.value);
                      setPreview(null);
                    }}
                    className={inputClass}
                  />
                </Field>
                {preview && (
                  <div
                    role="status"
                    className="rounded-[10px] border border-primary bg-primary-soft p-4 text-sm"
                  >
                    <p className="text-xs font-medium text-muted">{t("joiningGroup")}</p>
                    <strong className="mt-1 block break-words text-lg">{preview.name}</strong>
                    <p className="mt-2">{t("historyDisclosure")}</p>
                  </div>
                )}
                <button
                  ref={invitationAction}
                  disabled={busy || !token.trim()}
                  className={`action-button ${primaryClass} w-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}
                >
                  <UserPlus size={18} strokeWidth={2} />
                  {t(busy ? "inviteWorking" : preview ? "acceptInvite" : "reviewInvite")}
                  <ArrowRight size={18} strokeWidth={2} />
                </button>
              </form>
            </Panel>
          )}
        </div>
      )}
      {!embedded && list.length > 0 && <GroupCards list={list} section={section} />}
    </div>
  );
}
