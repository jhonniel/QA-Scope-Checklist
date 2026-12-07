import { useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Dices, RotateCcw } from "lucide-react";
import { decodeMultiavatarSeed, type UserSummary } from "@scope/contracts";
import { Button } from "@/design-system";
import { cn } from "@/lib/cn";
import { transitions } from "@/lib/motion";
import {
  defaultMultiavatarSeed,
  multiavatarAvatarUrl,
  multiavatarDataUri,
  multiavatarSeedFor,
  randomMultiavatarSeeds,
} from "@/lib/multiavatar";

const GRID_COUNT = 12;

/** Outer: ring only (must not use overflow:hidden or the circle edge flattens). */
const shellClass = "relative box-border block shrink-0 appearance-none rounded-full border-0 bg-transparent p-0 leading-none";
/** Inner: true circular crop of the square Multiavatar SVG. */
const maskClass = "block size-full overflow-hidden rounded-full bg-surface-sunken";
const imageClass = "pointer-events-none block size-full max-w-none object-cover object-center";

export interface AvatarPickerProps {
  user: UserSummary;
  /** Live preview override while a draft pick is pending save. */
  previewSrc: string;
  /** Draft value: stored `multiavatar:…` string, or `null` for the default seed. */
  value: string | null;
  onChange: (avatarUrl: string | null) => void;
  /** Identity row content shown beside the avatar (name, email, badge). */
  children: ReactNode;
}

/** Keep the current pick (and default) visible; fill the rest with fresh random faces. */
function buildGrid(user: UserSummary, selectedSeed: string): string[] {
  const pinned = [selectedSeed, defaultMultiavatarSeed(user)];
  const unique: string[] = [];
  for (const seed of pinned) {
    if (!unique.includes(seed)) unique.push(seed);
  }
  return [...unique, ...randomMultiavatarSeeds(GRID_COUNT, unique)].slice(0, GRID_COUNT);
}

/**
 * Profile identity avatar: collapsed until Change; grid slides open only then.
 * Picking an option saves via `onChange` and closes the grid.
 */
export function AvatarPicker({ user, previewSrc, value, onChange, children }: AvatarPickerProps) {
  const reduceMotion = useReducedMotion();
  const selectedSeed = value ? (decodeMultiavatarSeed(value) ?? multiavatarSeedFor({ ...user, avatarUrl: value })) : defaultMultiavatarSeed(user);
  const usingDefault = value === null;

  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState(() => buildGrid(user, selectedSeed));

  const openPicker = () => {
    setOptions(buildGrid(user, selectedSeed));
    setOpen(true);
  };

  const reshuffle = () => {
    setOptions(buildGrid(user, selectedSeed));
  };

  const pick = (seed: string) => {
    if (seed === defaultMultiavatarSeed(user)) onChange(null);
    else onChange(multiavatarAvatarUrl(seed));
    setOpen(false);
  };

  return (
    <div className="min-w-0">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => (open ? setOpen(false) : openPicker())}
          aria-expanded={open}
          aria-label={open ? "Close avatar choices" : "Change avatar"}
          title={open ? "Done" : "Change avatar"}
          className={cn(
            shellClass,
            "size-12 ring-2 ring-surface transition-[box-shadow,filter]",
            "hover:brightness-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
            open && "ring-ink",
          )}
        >
          <span className={maskClass}>
            <img src={previewSrc} alt="" className={imageClass} draggable={false} />
          </span>
        </button>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex min-w-0 items-start gap-3">{children}</div>
          {!open ? (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={openPicker}>
                Change avatar
              </Button>
              {!usingDefault ? (
                <Button type="button" variant="ghost" size="sm" leadingIcon={<RotateCcw className="size-3.5" aria-hidden />} onClick={() => onChange(null)}>
                  Use default
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            key="avatar-picker"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={reduceMotion ? { duration: 0.12 } : transitions.base}
          >
            <div className="pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="mr-auto text-sm text-ink-muted">Pick a look that suits you.</p>
                <Button type="button" variant="secondary" size="sm" leadingIcon={<Dices className="size-3.5" aria-hidden />} onClick={reshuffle}>
                  More options
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  leadingIcon={<RotateCcw className="size-3.5" aria-hidden />}
                  onClick={() => {
                    onChange(null);
                    setOpen(false);
                  }}
                  disabled={usingDefault}
                >
                  Use default
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
                  Done
                </Button>
              </div>
              <div className="mt-3 flex flex-wrap gap-3" role="listbox" aria-label="Avatar choices">
                {options.map((seed) => {
                  const selected = seed === selectedSeed;
                  const isDefault = seed === defaultMultiavatarSeed(user);
                  return (
                    <button
                      key={seed}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      aria-label={isDefault ? "Default avatar" : "Avatar option"}
                      onClick={() => pick(seed)}
                      className={cn(
                        shellClass,
                        "size-16 transition-[box-shadow,filter]",
                        "hover:brightness-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                        selected ? "ring-2 ring-ink" : "ring-2 ring-transparent",
                      )}
                    >
                      <span className={maskClass}>
                        <img src={multiavatarDataUri(seed)} alt="" className={imageClass} draggable={false} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
