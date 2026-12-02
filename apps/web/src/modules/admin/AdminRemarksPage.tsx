import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { TaskRemarkOption } from "@scope/contracts";
import { Button, Card, ConfirmDialog, EmptyState, Input, Skeleton } from "@/design-system";
import { FormAlert } from "@/modules/auth/AuthLayout";
import { useTaskRemarks } from "@/modules/checklist/useTaskRemarks";
import { api, ApiError } from "@/services/api";

/** Administrators manage custom remarks shown in every task Remarks picker. */
export function AdminRemarksPage() {
  const { remarks, loading, reload } = useTaskRemarks();
  const custom = useMemo(() => remarks.filter((remark) => !remark.isSystem), [remarks]);
  const system = useMemo(() => remarks.filter((remark) => remark.isSystem), [remarks]);

  const [label, setLabel] = useState("");
  const [color, setColor] = useState("#5b5b64");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<TaskRemarkOption | null>(null);

  const addRemark = async () => {
    setSaving(true);
    setError(null);
    try {
      await api.adminCreateTaskRemark({ label, color });
      setLabel("");
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not add the remark.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-5 space-y-5">
      <Card className="px-5 py-4">
        <h2 className="text-sm font-semibold text-ink">Add a custom remark</h2>
        <p className="mt-1 text-xs text-ink-muted">Only administrators can create remarks. Everyone who can edit a task can use them afterward.</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <Input label="Label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Waiting on LGU" className="flex-1" maxLength={80} />
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-muted">
            Colour
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 w-16 cursor-pointer rounded-lg border border-line bg-surface p-1" aria-label="Remark colour" />
          </label>
          <Button leadingIcon={<Plus className="size-4" aria-hidden />} onClick={() => void addRemark()} disabled={saving || label.trim().length < 2}>
            Add remark
          </Button>
        </div>
        {error && (
          <div className="mt-3">
            <FormAlert>{error}</FormAlert>
          </div>
        )}
      </Card>

      <Card padded={false}>
        <div className="border-b border-line px-5 py-3">
          <h2 className="text-sm font-semibold text-ink">Custom remarks</h2>
          <p className="mt-0.5 text-xs text-ink-muted">Shown after the built-in list in every Remarks picker.</p>
        </div>
        {loading && custom.length === 0 ? (
          <div className="space-y-3 px-5 py-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : custom.length === 0 ? (
          <EmptyState title="No custom remarks yet" description="Add a label above to make it available on every project." />
        ) : (
          <ul className="divide-y divide-line">
            {custom.map((remark) => (
              <li key={remark.uuid ?? remark.code} className="flex items-center gap-3 px-5 py-3">
                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: remark.color }} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{remark.label}</p>
                  <p className="truncate text-xs text-ink-faint">{remark.code}</p>
                </div>
                <Button variant="ghost" size="icon-sm" aria-label={`Delete ${remark.label}`} onClick={() => setPendingDelete(remark)}>
                  <Trash2 className="size-3.5" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card padded={false}>
        <div className="border-b border-line px-5 py-3">
          <h2 className="text-sm font-semibold text-ink">Built-in remarks</h2>
          <p className="mt-0.5 text-xs text-ink-muted">These ship with the app and cannot be changed.</p>
        </div>
        <ul className="divide-y divide-line">
          {system.map((remark) => (
            <li key={remark.code} className="flex items-center gap-3 px-5 py-2.5">
              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: remark.color }} aria-hidden />
              <p className="truncate text-sm text-ink">{remark.label}</p>
            </li>
          ))}
        </ul>
      </Card>

      <ConfirmDialog
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (!pendingDelete?.uuid) return;
          setError(null);
          try {
            await api.adminDeleteTaskRemark(pendingDelete.uuid);
            await reload();
          } catch (err) {
            setError(err instanceof ApiError ? err.message : "Could not delete the remark.");
          }
        }}
        title="Delete this remark?"
        description={pendingDelete ? `"${pendingDelete.label}" will leave every Remarks picker. Tasks that still use it must be changed first.` : ""}
        confirmLabel="Delete remark"
        destructive
      />
    </div>
  );
}
