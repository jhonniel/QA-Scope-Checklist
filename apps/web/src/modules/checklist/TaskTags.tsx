import { useState, type FormEvent, type KeyboardEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import {
  defaultPhaseColor,
  phaseColorHex,
  TASK_TAG_DEFAULT_COLOR,
  TASK_TAG_MAX_LENGTH,
  TASK_TAGS_MAX_COUNT,
  type TaskModulePage,
} from "@scope/contracts";
import { cn } from "@/lib/cn";
import { transitions } from "@/lib/motion";
import { Button, Input } from "@/design-system";
import { PhaseColorPicker } from "@/modules/projects/PhaseColorPicker";

function contrastingInk(color: string): string {
  const hex = phaseColorHex(color).replace("#", "");
  const r = Number.parseInt(hex.slice(0, 2), 16);
  const g = Number.parseInt(hex.slice(2, 4), 16);
  const b = Number.parseInt(hex.slice(4, 6), 16);
  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luma > 0.62 ? "#1c1917" : "#ffffff";
}

/** Coloured Module Page chip under the Dev/Client checks. */
export function TaskTagChip({
  tag,
  onRemove,
  onSelect,
  selected,
  className,
}: {
  tag: TaskModulePage;
  onRemove?: () => void;
  onSelect?: () => void;
  selected?: boolean;
  className?: string;
}) {
  const background = phaseColorHex(tag.color);
  const foreground = contrastingInk(tag.color);
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-0.5 truncate rounded-md px-1.5 py-0.5 text-[9px] font-semibold leading-3 tracking-wide uppercase",
        selected && "ring-2 ring-ink ring-offset-1 ring-offset-surface",
        onSelect && "cursor-pointer",
        className,
      )}
      style={{ backgroundColor: background, color: foreground }}
    >
      {onSelect ? (
        <button type="button" onClick={onSelect} className="min-w-0 truncate text-left" aria-label={`Edit module page ${tag.label}`}>
          {tag.label}
        </button>
      ) : (
        <span className="truncate">{tag.label}</span>
      )}
      {onRemove ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="shrink-0 rounded opacity-80 hover:opacity-100"
          style={{ color: foreground }}
          aria-label={`Remove module page ${tag.label}`}
        >
          <X className="size-2.5" aria-hidden />
        </button>
      ) : null}
    </span>
  );
}

export function TaskTagList({ tags, className }: { tags: TaskModulePage[]; className?: string }) {
  if (!tags.length) return null;
  return (
    <div className={cn("flex flex-wrap justify-center gap-1", className)}>
      {tags.map((tag) => (
        <TaskTagChip key={tag.label.toLowerCase()} tag={tag} />
      ))}
    </div>
  );
}

function normalizeLabel(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

/** Unique Module Pages already used on any task in the project (first colour wins). */
export function collectProjectModulePages(tasks: { tags?: TaskModulePage[] | null }[]): TaskModulePage[] {
  const byKey = new Map<string, TaskModulePage>();
  for (const task of tasks) {
    for (const tag of task.tags ?? []) {
      const key = tag.label.toLowerCase();
      if (!key || byKey.has(key)) continue;
      byKey.set(key, { label: tag.label, color: tag.color });
    }
  }
  return [...byKey.values()].sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
}

/** Add, update, or remove Module Page labels (with colour) on a task. */
export function TaskTagsEditor({
  tags,
  disabled,
  onChange,
  projectTags = [],
}: {
  tags: TaskModulePage[];
  disabled?: boolean;
  onChange: (tags: TaskModulePage[]) => void;
  /** Module Pages already used elsewhere in the project — one click to reuse. */
  projectTags?: TaskModulePage[];
}) {
  const [draft, setDraft] = useState("");
  const [color, setColor] = useState<string>(defaultPhaseColor(tags.length) || TASK_TAG_DEFAULT_COLOR);
  const [error, setError] = useState<string | null>(null);
  const [pickingColor, setPickingColor] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();
  const editing = editingKey !== null;
  const atLimit = !editing && tags.length >= TASK_TAGS_MAX_COUNT;
  const showColor = editing || pickingColor || normalizeLabel(draft).length > 0;
  const draftKey = normalizeLabel(draft).toLowerCase();
  const onTaskKeys = new Set(tags.map((t) => t.label.toLowerCase()));
  const reusable = projectTags.filter((t) => {
    const key = t.label.toLowerCase();
    if (onTaskKeys.has(key)) return false;
    if (editing && key === editingKey) return false;
    if (!draftKey) return true;
    return key.includes(draftKey) || t.label.toLowerCase().includes(draftKey);
  });

  const resetForm = () => {
    setDraft("");
    setColor(defaultPhaseColor(tags.length));
    setPickingColor(false);
    setEditingKey(null);
    setError(null);
  };

  const beginEdit = (tag: TaskModulePage) => {
    setEditingKey(tag.label.toLowerCase());
    setDraft(tag.label);
    setColor(tag.color);
    setPickingColor(true);
    setError(null);
  };

  const addExisting = (tag: TaskModulePage) => {
    if (disabled || atLimit || editing) return;
    if (onTaskKeys.has(tag.label.toLowerCase())) {
      setError("That module page is already on this task.");
      return;
    }
    if (tags.length >= TASK_TAGS_MAX_COUNT) {
      setError(`Use at most ${TASK_TAGS_MAX_COUNT} module pages.`);
      return;
    }
    onChange([...tags, { label: tag.label, color: tag.color }]);
    resetForm();
  };

  const commit = (raw: string) => {
    const label = normalizeLabel(raw);
    if (!label) {
      setError(null);
      return;
    }
    if (label.length > TASK_TAG_MAX_LENGTH) {
      setError(`Use at most ${TASK_TAG_MAX_LENGTH} characters.`);
      return;
    }
    const key = label.toLowerCase();
    const duplicate = tags.some((t) => t.label.toLowerCase() === key && t.label.toLowerCase() !== editingKey);
    if (duplicate) {
      setError("That module page is already on this task.");
      return;
    }

    // Reuse the project's colour when adding a known Module Page by name.
    const known = !editing ? projectTags.find((t) => t.label.toLowerCase() === key) : undefined;
    const nextColor = known?.color ?? color;

    if (editing) {
      onChange(tags.map((t) => (t.label.toLowerCase() === editingKey ? { label, color: nextColor } : t)));
    } else {
      if (tags.length >= TASK_TAGS_MAX_COUNT) {
        setError(`Use at most ${TASK_TAGS_MAX_COUNT} module pages.`);
        return;
      }
      onChange([...tags, { label: known?.label ?? label, color: nextColor }]);
    }
    resetForm();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (disabled || atLimit) return;
    commit(draft);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (!disabled && !atLimit) commit(draft);
    }
    if (e.key === "Escape" && editing) {
      e.preventDefault();
      resetForm();
    }
  };

  return (
    <section aria-labelledby="task-module-page-heading" className="rounded-xl border border-line">
      <h3 id="task-module-page-heading" className="border-b border-line px-3 py-2 text-xs font-medium text-ink-muted">
        Module Page
      </h3>
      <div className="flex flex-col gap-3 p-3">
        {tags.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <TaskTagChip
                key={tag.label.toLowerCase()}
                tag={tag}
                selected={editingKey === tag.label.toLowerCase()}
                onSelect={disabled ? undefined : () => beginEdit(tag)}
                onRemove={
                  disabled
                    ? undefined
                    : () => {
                        if (editingKey === tag.label.toLowerCase()) resetForm();
                        onChange(tags.filter((t) => t.label.toLowerCase() !== tag.label.toLowerCase()));
                      }
                }
                className="text-[10px] normal-case tracking-normal"
              />
            ))}
          </div>
        ) : (
          <p className="text-xs text-ink-faint">No module page yet. Add new or reuse one from this project.</p>
        )}

        {!disabled && !editing && !atLimit && reusable.length > 0 ? (
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-ink-muted">Used in this project</p>
            <div className="flex flex-wrap gap-1.5">
              {reusable.map((tag) => (
                <TaskTagChip
                  key={`reuse-${tag.label.toLowerCase()}`}
                  tag={tag}
                  onSelect={() => addExisting(tag)}
                  className="text-[10px] normal-case tracking-normal"
                />
              ))}
            </div>
          </div>
        ) : null}

        {!disabled && (
          <form onSubmit={submit} className="flex flex-col gap-3">
            <div className="flex items-start gap-2">
              <Input
                label={editing ? "Edit module page" : "Add new"}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (error) setError(null);
                  const match = projectTags.find((t) => t.label.toLowerCase() === normalizeLabel(e.target.value).toLowerCase());
                  if (match && !editing) setColor(match.color);
                }}
                onFocus={() => setPickingColor(true)}
                onBlur={() => {
                  if (!editing && !normalizeLabel(draft)) setPickingColor(false);
                }}
                onKeyDown={onKeyDown}
                placeholder="e.g. Dashboard"
                maxLength={TASK_TAG_MAX_LENGTH}
                disabled={atLimit}
                error={error ?? undefined}
                className="min-w-0 flex-1"
              />
              <div className="mt-6 flex shrink-0 gap-2">
                {editing && (
                  <Button type="button" variant="ghost" size="md" onClick={resetForm}>
                    Cancel
                  </Button>
                )}
                <Button type="submit" variant="secondary" size="md" disabled={atLimit || !normalizeLabel(draft)}>
                  {editing ? "Save" : "Add new"}
                </Button>
              </div>
            </div>
            <AnimatePresence initial={false}>
              {showColor && (
                <motion.div
                  key="module-page-color"
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0, y: -6 }}
                  animate={reduceMotion ? { opacity: 1 } : { opacity: 1, height: "auto", y: 0 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0, y: -4 }}
                  transition={reduceMotion ? { duration: 0.12 } : transitions.base}
                  style={{ overflow: "hidden" }}
                  onMouseDown={(e) => e.preventDefault()}
                >
                  <div className="pt-0.5">
                    <PhaseColorPicker color={color} onChange={setColor} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </form>
        )}
      </div>
    </section>
  );
}
