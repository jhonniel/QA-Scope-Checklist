import { useState } from "react";
import type { Task, TaskRemarkOption } from "@scope/contracts";
import { Checkbox, ConfirmDialog, Select } from "@/design-system";
import { remarkMeta, systemRemarkOptions } from "@/lib/taskStatus";

export interface BulkStatusControlProps {
  selectedTasks: Task[];
  visibleCount: number;
  allSelected: boolean;
  onToggleAll: () => void;
  /** Lowercase "scope" or "revision". */
  noun: string;
  remarks?: TaskRemarkOption[];
  onApply: (status: string, taskUuids: string[]) => Promise<void> | void;
}

/** Pick tasks, then apply one remarks status to that selection. */
export function BulkStatusControl({ selectedTasks, visibleCount, allSelected, onToggleAll, noun, remarks, onApply }: BulkStatusControlProps) {
  const options = remarks && remarks.length > 0 ? remarks : systemRemarkOptions();
  const [pending, setPending] = useState<string | null>(null);
  const count = selectedTasks.length;
  const label = pending ? remarkMeta(pending, options).label : "";
  const description = count === 1 ? `Set this task to ${label}?` : `Set ${count} selected tasks to ${label}?`;

  if (visibleCount === 0) return null;

  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
        <Select
          aria-label={`Set status of selected ${noun} tasks`}
          value=""
          disabled={count === 0}
          onChange={(e) => {
            const next = e.target.value;
            if (!next || count === 0) return;
            setPending(next);
          }}
          wrapperClassName="w-56"
        >
          <option value="" disabled>
            Set status…
          </option>
          {options.map((option) => (
            <option key={option.code} value={option.code}>
              {option.label}
            </option>
          ))}
        </Select>
        <div className="flex min-w-0 items-center">
          <span className="text-xs text-ink-muted tabular">{count === 0 ? "Select tasks" : `${count} selected`}</span>
          <Checkbox checked={allSelected} onChange={onToggleAll} label={`Select all ${noun} tasks`} className="-mr-1" />
        </div>
      </div>
      <ConfirmDialog
        open={pending !== null && count > 0}
        onClose={() => setPending(null)}
        onConfirm={async () => {
          if (!pending || count === 0) return;
          await onApply(
            pending,
            selectedTasks.map((t) => t.uuid),
          );
        }}
        title={count === 1 ? "Change status?" : "Change statuses?"}
        description={description}
        confirmLabel="Set status"
      />
    </>
  );
}
