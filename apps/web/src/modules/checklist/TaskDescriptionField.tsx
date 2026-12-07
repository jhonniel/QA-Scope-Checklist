import { useEffect, useId, useState } from "react";
import { ListPlus, Plus, Trash2 } from "lucide-react";
import { descriptionItems, descriptionNotes, setDescriptionItems, toggleDescriptionItem } from "@/lib/descriptionChecklist";
import { cn } from "@/lib/cn";
import { Button, Checkbox } from "@/design-system";

export interface TaskDescriptionFieldProps {
  value: string;
  onChange: (next: string) => void;
  onCommit: (next?: string) => void;
  readOnly?: boolean;
  className?: string;
}

/** Description editor with checkable bullet points for tracking sub-steps. */
export function TaskDescriptionField({ value, onChange, onCommit, readOnly, className }: TaskDescriptionFieldProps) {
  const labelId = useId();
  const items = descriptionItems(value);
  const notes = descriptionNotes(value);
  const [draftNotes, setDraftNotes] = useState(notes);

  useEffect(() => {
    setDraftNotes(notes);
  }, [notes]);

  const publishItems = (nextItems: { checked: boolean; text: string }[], nextNotes = draftNotes) => {
    const serialized = setDescriptionItems(value, nextItems, nextNotes);
    onChange(serialized);
    return serialized;
  };

  const commitItems = (nextItems: { checked: boolean; text: string }[], nextNotes = draftNotes) => {
    onCommit(publishItems(nextItems, nextNotes));
  };

  const updateItemText = (index: number, text: string) => {
    publishItems(
      items.map((item, i) => (i === index ? { checked: item.checked, text } : { checked: item.checked, text: item.text })),
    );
  };

  const toggleItem = (index: number) => {
    const serialized = toggleDescriptionItem(value, index);
    onChange(serialized);
    onCommit(serialized);
  };

  const removeItem = (index: number) => {
    commitItems(items.filter((_, i) => i !== index).map((item) => ({ checked: item.checked, text: item.text })));
  };

  const addItem = () => {
    const next = [...items.map((item) => ({ checked: item.checked, text: item.text })), { checked: false, text: "" }];
    const serialized = publishItems(next);
    onCommit(serialized);
  };

  const commitNotes = () => {
    if (draftNotes === notes) return;
    commitItems(
      items.map((item) => ({ checked: item.checked, text: item.text })),
      draftNotes,
    );
  };

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <p id={labelId} className="text-xs font-medium text-ink-muted">
          Description
        </p>
        {!readOnly && items.length > 0 ? (
          <button type="button" onClick={addItem} className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:text-accent-hover">
            <Plus className="size-3" aria-hidden />
            Add item
          </button>
        ) : null}
      </div>

      <div
        className="overflow-hidden rounded-lg border border-line bg-surface focus-within:border-accent focus-within:ring-2 focus-within:ring-accent-ring"
        aria-labelledby={labelId}
      >
        {items.length === 0 && readOnly ? (
          <p className="px-3 py-2.5 text-sm text-ink-faint">{notes.trim() ? null : "No description"}</p>
        ) : null}

        {items.length === 0 && !readOnly ? (
          <div className="flex flex-col gap-2 px-3 py-2.5">
            <p className="text-sm text-ink-faint">Break the work into checkable steps.</p>
            <Button type="button" variant="secondary" size="sm" leadingIcon={<ListPlus className="size-3.5" aria-hidden />} onClick={addItem} className="w-fit">
              Add checklist item
            </Button>
          </div>
        ) : null}

        {items.length > 0 ? (
          <ul className="divide-y divide-line">
            {items.map((item, index) => (
              <li key={`item-${index}`} className="flex items-start gap-1 px-1.5 py-1">
                <Checkbox
                  checked={item.checked}
                  onChange={() => toggleItem(index)}
                  label={item.checked ? `Mark “${item.text || "item"}” not done` : `Mark “${item.text || "item"}” done`}
                  disabled={readOnly}
                  className="mt-0"
                />
                {readOnly ? (
                  <p className={cn("min-w-0 flex-1 px-1 py-2 text-sm leading-5 text-ink", item.checked && "text-ink-muted line-through")}>{item.text || "Untitled item"}</p>
                ) : (
                  <input
                    value={item.text}
                    onChange={(e) => updateItemText(index, e.target.value)}
                    onBlur={(e) =>
                      commitItems(
                        items.map((row, i) => ({
                          checked: row.checked,
                          text: i === index ? e.currentTarget.value : row.text,
                        })),
                      )
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addItem();
                      }
                    }}
                    placeholder="Checklist item"
                    className={cn(
                      "min-w-0 flex-1 bg-transparent px-1 py-2 text-sm leading-5 text-ink outline-none placeholder:text-ink-faint",
                      item.checked && "text-ink-muted line-through",
                    )}
                  />
                )}
                {!readOnly ? (
                  <button
                    type="button"
                    onClick={() => removeItem(index)}
                    aria-label="Remove item"
                    className="mt-1.5 flex size-8 shrink-0 items-center justify-center rounded-md text-ink-faint hover:bg-surface-muted hover:text-ink"
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}

        {(notes.trim() || !readOnly) && (
          <div className={cn(items.length > 0 && "border-t border-line")}>
            <textarea
              value={draftNotes}
              onChange={(e) => setDraftNotes(e.target.value)}
              onBlur={commitNotes}
              placeholder={readOnly ? undefined : "Extra notes (optional)"}
              readOnly={readOnly}
              rows={2}
              aria-label="Additional notes"
              className="block w-full resize-none border-0 bg-transparent px-3 py-2.5 text-sm leading-relaxed text-ink outline-none placeholder:text-ink-faint focus:ring-0"
            />
          </div>
        )}
      </div>
    </div>
  );
}

/** Compact checklist under a task title (list / share views). */
export function TaskDescriptionChecklist({
  description,
  readOnly,
  onToggle,
  className,
}: {
  description: string | null | undefined;
  readOnly?: boolean;
  onToggle?: (itemIndex: number) => void;
  className?: string;
}) {
  const items = descriptionItems(description);
  const notes = descriptionNotes(description);
  if (items.length === 0 && !notes.trim()) return null;

  return (
    <div className={cn("mt-1 space-y-1", className)}>
      {items.length > 0 ? (
        <ul className="space-y-0.5">
          {items.map((item, index) => (
            <li key={`row-item-${index}`} className="flex items-start gap-1.5">
              {onToggle && !readOnly ? (
                <Checkbox
                  checked={item.checked}
                  onChange={() => onToggle(index)}
                  label={item.checked ? `Mark “${item.text || "item"}” not done` : `Mark “${item.text || "item"}” done`}
                  className="-m-1.5 size-8 p-1.5"
                />
              ) : (
                <span
                  className={cn(
                    "mt-0.5 flex size-3.5 shrink-0 items-center justify-center rounded-[0.25rem] border",
                    item.checked ? "border-accent bg-accent text-accent-fg" : "border-line-strong bg-surface",
                  )}
                  aria-hidden
                >
                  {item.checked ? (
                    <svg viewBox="0 0 24 24" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  ) : null}
                </span>
              )}
              <span className={cn("min-w-0 flex-1 text-xs leading-relaxed text-ink-muted", item.checked && "line-through")}>{item.text || "Untitled item"}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {notes.trim() ? <p className="text-xs leading-relaxed whitespace-pre-wrap text-ink-muted">{notes}</p> : null}
    </div>
  );
}
