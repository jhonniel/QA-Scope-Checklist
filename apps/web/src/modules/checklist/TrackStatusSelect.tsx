import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { TRACK_SIDE_STATUS_LABELS, type TrackSideStatus } from "@scope/contracts";
import { cn } from "@/lib/cn";
import { trackStatusOptions } from "@/lib/trackStatus";
import { TrackStatusBadge } from "./TrackStatusBadge";

export interface TrackStatusSelectProps {
  label: string;
  value: TrackSideStatus | null;
  onChange: (value: TrackSideStatus | null) => void;
  disabled?: boolean;
}

/** Dropdown for Backend/Frontend status; colour chip only appears when a value is set. */
export function TrackStatusSelect({ label, value, onChange, disabled }: TrackStatusSelectProps) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onDoc = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pick = (next: TrackSideStatus | null) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative flex flex-col gap-1.5">
      <label id={`${id}-label`} className="text-xs font-medium text-ink-muted">
        {label}
      </label>
      <button
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${id}-label`}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex h-10 w-full items-center gap-2 rounded-lg border border-line bg-surface px-3 text-left text-sm transition-colors",
          "hover:border-ink-faint focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent-ring",
          "disabled:bg-surface-muted disabled:text-ink-muted",
          open && "border-accent ring-2 ring-accent-ring",
        )}
      >
        {value ? (
          <TrackStatusBadge status={value} />
        ) : (
          <span className="text-ink-faint">Not set</span>
        )}
        <ChevronDown className={cn("ml-auto size-4 shrink-0 text-ink-faint transition-transform", open && "rotate-180")} aria-hidden />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-labelledby={`${id}-label`}
          className="absolute top-[calc(100%+0.25rem)] right-0 left-0 z-20 overflow-hidden rounded-lg border border-line bg-surface py-1 shadow-float"
        >
          <li role="option" aria-selected={value === null}>
            <button
              type="button"
              className={cn("flex w-full items-center px-3 py-2 text-left text-sm text-ink-muted hover:bg-surface-muted", value === null && "bg-surface-muted")}
              onClick={() => pick(null)}
            >
              Not set
            </button>
          </li>
          {trackStatusOptions().map((option) => {
            const selected = value === option.value;
            return (
              <li key={option.value} role="option" aria-selected={selected}>
                <button
                  type="button"
                  className={cn(
                    "flex w-full items-center px-3 py-2 text-left text-sm text-ink hover:bg-surface-muted",
                    selected && "bg-surface-muted font-medium",
                  )}
                  onClick={() => pick(option.value)}
                >
                  {TRACK_SIDE_STATUS_LABELS[option.value]}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
