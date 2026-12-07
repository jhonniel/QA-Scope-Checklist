import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, History } from "lucide-react";
import type { ActivityLog, TaskCheckSide, TaskStatus } from "@scope/contracts";
import { formatDateTime } from "@/lib/date";
import { fadeVariants, riseIn, staggerChildren, transitions } from "@/lib/motion";
import { CHECK_SIDE_LABEL, statusLabel } from "@/lib/taskStatus";
import { MemberAvatar, Skeleton } from "@/design-system";
import { api } from "@/services/api";

/** Top-bar control that switches the task sheet into the activity log view. */
export function TaskActivityLogButton({ onOpen }: { onOpen: () => void }) {
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      whileTap={{ scale: 0.97 }}
      transition={transitions.fast}
      className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink"
    >
      <History className="size-3.5 shrink-0" aria-hidden />
      Activity log
    </motion.button>
  );
}

/** In-sheet activity list — who changed what, with date and time. */
export function TaskActivityLogView({ taskUuid, onBack, onClose }: { taskUuid: string; onBack: () => void; onClose?: () => void }) {
  const reduceMotion = useReducedMotion();
  const [items, setItems] = useState<ActivityLog[] | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    setItems(null);
    void api
      .listTaskActivity(taskUuid)
      .then((rows) => {
        if (!cancelled) setItems(rows);
      })
      .catch(() => {
        if (!cancelled) {
          setError(true);
          setItems([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [taskUuid]);

  return (
    <div className="flex flex-col gap-4 pt-1 lg:pt-0">
      <div className="flex items-center gap-3">
        <motion.button
          type="button"
          onClick={onBack}
          whileTap={{ scale: 0.97 }}
          transition={transitions.fast}
          className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="size-3.5 shrink-0" aria-hidden />
          Back to task
        </motion.button>
        <p className="min-w-0 flex-1 truncate text-xs font-medium text-ink-muted">Activity log</p>
        {onClose ? (
          <button type="button" onClick={onClose} className="shrink-0 text-xs font-medium text-ink-muted hover:text-ink">
            Done
          </button>
        ) : null}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {loading ? (
          <motion.ul
            key="loading"
            className="space-y-3"
            aria-busy="true"
            aria-label="Loading activity"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={transitions.fast}
          >
            {[0, 1, 2, 3].map((i) => (
              <li key={i} className="flex items-start gap-2.5">
                <Skeleton className="mt-0.5 size-7 rounded-full" />
                <div className="min-w-0 flex-1 space-y-1.5 pt-1">
                  <Skeleton className="h-3 w-[75%]" />
                  <Skeleton className="h-2.5 w-[40%]" />
                </div>
              </li>
            ))}
          </motion.ul>
        ) : error ? (
          <motion.p key="error" className="py-6 text-center text-sm text-ink-faint" variants={fadeVariants} initial="initial" animate="animate" exit="exit">
            Could not load activity for this task.
          </motion.p>
        ) : items && items.length === 0 ? (
          <motion.p key="empty" className="py-6 text-center text-sm text-ink-faint" variants={fadeVariants} initial="initial" animate="animate" exit="exit">
            No updates logged for this task yet.
          </motion.p>
        ) : items ? (
          <motion.ol
            key="list"
            className="m-0 list-none space-y-4 p-0"
            variants={reduceMotion ? undefined : staggerChildren(0.04)}
            initial={reduceMotion ? false : "hidden"}
            animate="visible"
          >
            {items.map((entry) => (
              <motion.li
                key={entry.uuid}
                className="flex items-start gap-2.5"
                variants={reduceMotion ? undefined : riseIn}
              >
                <MemberAvatar user={entry.actor} size="sm" className="mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-5 text-ink">
                    <span className="font-medium">{entry.actor.name}</span>
                    <span className="text-ink-muted">{` ${describeTaskEvent(entry)}`}</span>
                  </p>
                  <time className="mt-0.5 block text-xs text-ink-faint" dateTime={entry.createdAt} title={formatDateTime(entry.createdAt)}>
                    {formatDateTime(entry.createdAt)}
                  </time>
                </div>
              </motion.li>
            ))}
          </motion.ol>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function describeTaskEvent(entry: ActivityLog): string {
  switch (entry.action) {
    case "task.created":
      return "created this task";
    case "task.updated":
      return "updated this task";
    case "task.deleted":
      return "deleted this task";
    case "task.assigned": {
      const assignee = entry.meta?.assignee as string | null | undefined;
      return assignee ? `assigned this task to ${assignee}` : "updated the assignee";
    }
    case "task.checked": {
      const side = entry.meta?.side as TaskCheckSide | undefined;
      return side ? `checked as ${CHECK_SIDE_LABEL[side]}` : "checked this task";
    }
    case "task.unchecked": {
      const side = entry.meta?.side as TaskCheckSide | undefined;
      return side ? `cleared the ${CHECK_SIDE_LABEL[side]} check` : "cleared a check";
    }
    case "task.status_changed": {
      const to = entry.meta?.to as string | undefined;
      return to ? `changed remarks to ${statusLabel(to as TaskStatus)}` : "changed remarks";
    }
    case "task.attachment_added":
      return `added attachment “${entry.subject}”`;
    case "task.attachment_deleted":
      return `removed attachment “${entry.subject}”`;
    case "comment.added":
      return "added a comment";
    default:
      return entry.action.replace(".", " ");
  }
}
