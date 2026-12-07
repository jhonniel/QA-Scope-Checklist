import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Trash2 } from "lucide-react";
import type { Task, TaskCheckSide, TaskPriority, TrackSideStatus } from "@scope/contracts";
import { routes } from "@/app/routes";
import { cn } from "@/lib/cn";
import { formatDateTime, formatRelative } from "@/lib/date";
import { fadeVariants, slideVariants } from "@/lib/motion";
import { canEditProject } from "@/lib/permissions";
import { CHECK_SIDE_LABEL, isResolved } from "@/lib/taskStatus";
import { BottomSheet, Button, Checkbox, ConfirmDialog, Input, MemberAvatar, Select, Skeleton, Textarea } from "@/design-system";
import { FormAlert } from "@/modules/auth/AuthLayout";
import { ApiError } from "@/services/api";
import { useAppStore } from "@/store/useAppStore";
import { TaskActivityLogButton, TaskActivityLogView } from "./TaskActivityLog";
import { TaskAttachments } from "./TaskAttachments";
import { TaskDescriptionField } from "./TaskDescriptionField";
import { TaskStatusBadge } from "./TaskStatusBadge";
import { collectProjectModulePages, TaskTagsEditor } from "./TaskTags";
import { TrackStatusSelect } from "./TrackStatusSelect";
import { useTaskRemarks } from "./useTaskRemarks";
import { useTaskSheet } from "./useTaskSheet";

/**
 * "Rise for task": the task editor rises from the bottom on mobile and docks
 * as a side panel on desktop. Mounted once in the app shell; opened by the
 * `?task=` param from any page.
 */
export function TaskDetailSheet() {
  const { taskUuid, closeTask } = useTaskSheet();
  const tasksByProject = useAppStore((s) => s.tasksByProject);

  const task = useMemo(() => {
    if (!taskUuid) return null;
    for (const tasks of Object.values(tasksByProject)) {
      const found = tasks.find((t) => t.uuid === taskUuid);
      if (found) return found;
    }
    return null;
  }, [taskUuid, tasksByProject]);

  return (
    <BottomSheet open={taskUuid !== null} onClose={closeTask} snapPoints={[0.62, 0.94]} desktop="panel" desktopWidthClassName="max-w-[26rem]" title={task ? undefined : "Task"} hideClose={!!task}>
      {task ? <TaskEditor key={task.uuid} task={task} onClose={closeTask} /> : <TaskEditorSkeleton />}
    </BottomSheet>
  );
}

function TaskEditor({ task, onClose }: { task: Task; onClose: () => void }) {
  const project = useAppStore((s) => s.projects.find((p) => p.uuid === task.projectUuid));
  const currentUser = useAppStore((s) => s.currentUser);
  const canEdit = canEditProject(project, currentUser);
  const sections = useAppStore((s) => s.sectionsByProject[task.projectUuid]);
  const projectTasks = useAppStore((s) => s.tasksByProject[task.projectUuid] ?? []);
  const comments = useAppStore((s) => s.commentsByTask[task.uuid]);
  const projectModulePages = useMemo(() => collectProjectModulePages(projectTasks), [projectTasks]);
  const toggleCheck = useAppStore((s) => s.toggleCheck);
  const setTaskStatus = useAppStore((s) => s.setTaskStatus);
  const updateTask = useAppStore((s) => s.updateTask);
  const deleteTask = useAppStore((s) => s.deleteTask);
  const loadComments = useAppStore((s) => s.loadComments);
  const addComment = useAppStore((s) => s.addComment);
  const { remarks } = useTaskRemarks();

  const [checkError, setCheckError] = useState<string | null>(null);
  const [title, setTitle] = useState(task.title);

  const onToggleCheck = async (side: TaskCheckSide) => {
    setCheckError(null);
    try {
      await toggleCheck(task.uuid, side);
    } catch (err) {
      const detail = ApiError.is(err) && err.fields[0] ? err.fields[0].message : ApiError.message(err);
      setCheckError(detail);
    }
  };
  const [description, setDescription] = useState(task.description ?? "");
  const [comment, setComment] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [postingComment, setPostingComment] = useState(false);
  const [showActivity, setShowActivity] = useState(false);
  const [activityDirection, setActivityDirection] = useState(1);
  const reduceMotion = useReducedMotion();
  const viewMotion = reduceMotion ? fadeVariants : slideVariants;

  useEffect(() => {
    void loadComments(task.uuid);
  }, [task.uuid, loadComments]);

  useEffect(() => {
    setShowActivity(false);
    setActivityDirection(1);
  }, [task.uuid]);

  const section = sections?.find((s) => s.uuid === task.sectionUuid);

  const openActivity = () => {
    setActivityDirection(1);
    setShowActivity(true);
  };

  const closeActivity = () => {
    setActivityDirection(-1);
    setShowActivity(false);
  };

  const commitTitle = () => {
    const next = title.trim();
    if (!next) {
      setTitle(task.title);
      return;
    }
    if (next !== task.title) void updateTask(task.uuid, { title: next });
  };

  const commitDescription = (nextValue?: string) => {
    const next = (nextValue ?? description).trim();
    if (next !== (task.description ?? "")) void updateTask(task.uuid, { description: next || null });
  };

  const submitComment = async (e: FormEvent) => {
    e.preventDefault();
    const body = comment.trim();
    if (!body || postingComment) return;
    setPostingComment(true);
    try {
      await addComment(task.uuid, body);
      setComment("");
    } finally {
      setPostingComment(false);
    }
  };

  return (
    <div className="relative overflow-hidden">
      <AnimatePresence mode="wait" initial={false} custom={activityDirection}>
        {showActivity ? (
          <motion.div
            key="activity"
            custom={activityDirection}
            variants={viewMotion}
            initial="initial"
            animate="animate"
            exit="exit"
            className="will-change-transform"
          >
            <TaskActivityLogView taskUuid={task.uuid} onBack={closeActivity} onClose={onClose} />
          </motion.div>
        ) : (
          <motion.div
            key="editor"
            custom={activityDirection}
            variants={viewMotion}
            initial="initial"
            animate="animate"
            exit="exit"
            className="flex flex-col gap-6 pt-1 will-change-transform lg:pt-0"
          >
      {/* Top bar: breadcrumb · Activity log · Done */}
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 truncate text-xs text-ink-muted">
          {project?.name ?? "Project"}
          {section && <span className="text-ink-faint"> / {section.title}</span>}
        </p>
        <div className="flex shrink-0 items-center gap-3">
          <TaskActivityLogButton onOpen={openActivity} />
          <button type="button" onClick={onClose} className="text-xs font-medium text-ink-muted hover:text-ink">
            Done
          </button>
        </div>
      </div>

      {/* Title */}
      <div>
        <textarea
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={commitTitle}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              (e.target as HTMLTextAreaElement).blur();
            }
          }}
          rows={1}
          aria-label="Task title"
          readOnly={!canEdit}
          data-autofocus={!task.title && canEdit ? true : undefined}
          className={cn("field-sizing-content w-full resize-none bg-transparent text-lg leading-7 font-semibold text-ink focus:outline-none", isResolved(task) && "text-ink-muted")}
        />
        <TaskStatusBadge status={task.status} remarks={remarks} className="mt-1.5" />
      </div>

      {/* Remarks status — the picker from the scope document */}
      <Select label="Remarks" value={task.status} onChange={(e) => void setTaskStatus(task.uuid, e.target.value)} disabled={!canEdit}>
        {remarks.map((option) => (
          <option key={option.code} value={option.code}>
            {option.label}
          </option>
        ))}
      </Select>

      {/* Backend / Frontend — members only (hidden on public share) */}
      <section aria-labelledby="task-track-heading" className="rounded-xl border border-line">
        <h3 id="task-track-heading" className="border-b border-line px-3 py-2 text-xs font-medium text-ink-muted">
          Backend &amp; Frontend
        </h3>
        <div className="grid gap-4 p-3 sm:grid-cols-2">
          <TrackSideEditor
            label="Backend"
            task={task}
            side="backend"
            members={project?.members.map((m) => m.user) ?? []}
            canEdit={canEdit}
            onSave={(patch) => void updateTask(task.uuid, patch)}
          />
          <TrackSideEditor
            label="Frontend"
            task={task}
            side="frontend"
            members={project?.members.map((m) => m.user) ?? []}
            canEdit={canEdit}
            onSave={(patch) => void updateTask(task.uuid, patch)}
          />
        </div>
      </section>

      {/* Checked by — Developer / Client, each with who + when */}
      <section aria-labelledby="task-checks-heading" className="rounded-xl border border-line">
        <h3 id="task-checks-heading" className="border-b border-line px-3 py-2 text-xs font-medium text-ink-muted">
          Checked by
        </h3>
        <ul className="divide-y divide-line">
          {(["developer", "client"] as TaskCheckSide[]).map((side) => {
            const check = side === "developer" ? task.developerCheck : task.clientCheck;
            return (
              <li key={side} className="flex items-center gap-3 px-3 py-2.5">
                <Checkbox checked={check !== null} onChange={() => void onToggleCheck(side)} disabled={!canEdit} label={check ? `Clear ${CHECK_SIDE_LABEL[side]} check` : `Mark checked by ${CHECK_SIDE_LABEL[side]}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">{CHECK_SIDE_LABEL[side]}</p>
                  {check ? (
                    <div className="mt-0.5 text-xs text-ink-muted">
                      <p className="truncate">
                        {check.checkedBy.name} · <time dateTime={check.checkedAt}>{formatDateTime(check.checkedAt)}</time>
                      </p>
                      {check.guest && (check.guest.agency || check.guest.office || check.guest.specialDesignation) && (
                        <p className="mt-0.5 truncate text-ink-faint">
                          {[check.guest.agency, check.guest.office, check.guest.specialDesignation].filter(Boolean).join(" · ")}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="mt-0.5 text-xs text-ink-faint">Not yet checked</p>
                  )}
                </div>
                {check && <MemberAvatar user={check.checkedBy} size="sm" />}
              </li>
            );
          })}
        </ul>
        {checkError ? (
          <div className="border-t border-line px-3 py-2">
            <FormAlert>
              {checkError}{" "}
              <Link to={routes.profile()} className="font-medium underline underline-offset-2">
                Open Profile
              </Link>
            </FormAlert>
          </div>
        ) : null}
      </section>

      <TaskTagsEditor
        tags={task.tags ?? []}
        projectTags={projectModulePages}
        disabled={!canEdit}
        onChange={(tags) => void updateTask(task.uuid, { tags })}
      />

      <TaskDescriptionField
        value={description}
        onChange={setDescription}
        onCommit={commitDescription}
        readOnly={!canEdit}
      />

      <TaskAttachments task={task} canEdit={canEdit} />

      {/* Fields */}
      <div className="grid grid-cols-2 gap-3">
        <Input label="Due date" type="date" value={task.dueDate ?? ""} onChange={(e) => void updateTask(task.uuid, { dueDate: e.target.value || null })} disabled={!canEdit} />
        <Select label="Priority" value={task.priority} onChange={(e) => void updateTask(task.uuid, { priority: e.target.value as TaskPriority })} disabled={!canEdit}>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </Select>
        <Select label="Assignee" value={task.assignee?.uuid ?? ""} onChange={(e) => void updateTask(task.uuid, { assigneeUuid: e.target.value || null })} disabled={!canEdit}>
          <option value="">Unassigned</option>
          {project?.members.map((m) => (
            <option key={m.user.uuid} value={m.user.uuid}>
              {m.user.name}
            </option>
          ))}
        </Select>
        <Select label="Scope or revision" value={task.sectionUuid} onChange={(e) => void updateTask(task.uuid, { sectionUuid: e.target.value })} disabled={!canEdit}>
          {sections?.map((s) => (
            <option key={s.uuid} value={s.uuid}>
              {s.title}
            </option>
          ))}
        </Select>
      </div>

      {/* Comments */}
      <section aria-labelledby="task-comments-heading" className="flex flex-col gap-3">
        <h3 id="task-comments-heading" className="text-xs font-medium text-ink-muted">
          Comments {task.commentCount > 0 && <span className="text-ink-faint">· {task.commentCount}</span>}
        </h3>
        {comments === undefined ? (
          <div className="space-y-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-[80%]" />
          </div>
        ) : comments.length === 0 ? (
          <p className="text-sm text-ink-faint">No comments yet.</p>
        ) : (
          <ul className="space-y-3">
            {comments.map((c) => (
              <li key={c.uuid} className="flex gap-2.5">
                <MemberAvatar user={c.author} size="sm" className="mt-0.5" />
                <div className="min-w-0 flex-1 rounded-xl rounded-tl-sm bg-surface-muted px-3 py-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-xs font-medium text-ink">{c.author.name}</span>
                    <span className="shrink-0 text-[11px] text-ink-faint">{formatRelative(c.createdAt)}</span>
                  </div>
                  <p className="mt-0.5 text-sm leading-relaxed text-ink">{c.body}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={submitComment} className="flex items-end gap-2">
          <Textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Write a comment"
            aria-label="New comment"
            className="min-h-10 py-2"
            rows={1}
            wrapperClassName="flex-1"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void submitComment(e);
            }}
          />
          <Button type="submit" variant="secondary" size="md" disabled={!comment.trim()} loading={postingComment}>
            Post
          </Button>
        </form>
      </section>

      {/* Actions */}
      <div className="mt-2 flex items-center gap-2 border-t border-line pt-4">
        {canEdit ? (
          <Button variant="ghost" size="sm" leadingIcon={<Trash2 className="size-4" aria-hidden />} className="text-danger hover:bg-danger-soft hover:text-danger" onClick={() => setConfirmDelete(true)}>
            Delete
          </Button>
        ) : (
          <span className="text-xs text-ink-faint">View only · you can comment</span>
        )}
        <div className="flex-1" />
        <p className="text-xs text-ink-faint">
          {task.updatedBy ? (
            <>
              Last edited by <span className="font-medium text-ink-muted">{task.updatedBy.name}</span>
              {" · "}
              <time dateTime={task.updatedAt}>{formatRelative(task.updatedAt)}</time>
            </>
          ) : (
            <>
              Updated <time dateTime={task.updatedAt}>{formatRelative(task.updatedAt)}</time>
            </>
          )}
        </p>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await deleteTask(task.uuid);
          onClose();
        }}
        title="Delete this task?"
        description={
          <>
            <span className="font-medium text-ink">“{task.title}”</span> and its comments will be removed from the checklist. This cannot be undone.
          </>
        }
        confirmLabel="Delete task"
        destructive
      />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function TrackSideEditor({
  label,
  task,
  side,
  members,
  canEdit,
  onSave,
}: {
  label: string;
  task: Task;
  side: "backend" | "frontend";
  members: { uuid: string; name: string }[];
  canEdit: boolean;
  onSave: (patch: {
    backendAssigned?: string | null;
    backendAssigneeUuid?: string | null;
    backendStatus?: TrackSideStatus | null;
    frontendAssigned?: string | null;
    frontendAssigneeUuid?: string | null;
    frontendStatus?: TrackSideStatus | null;
  }) => void;
}) {
  const track = task[side];
  const freeText =
    track.assigned && !track.assignee && !members.some((m) => m.name.toLowerCase() === track.assigned!.toLowerCase())
      ? track.assigned
      : null;
  const assignedValue = track.assignee?.uuid ?? (freeText ? `name:${freeText}` : "");

  const commitAssigned = (raw: string) => {
    if (!raw) {
      if (side === "backend") onSave({ backendAssigneeUuid: null, backendAssigned: null });
      else onSave({ frontendAssigneeUuid: null, frontendAssigned: null });
      return;
    }
    if (raw.startsWith("name:")) {
      const name = raw.slice("name:".length);
      if (side === "backend") onSave({ backendAssigneeUuid: null, backendAssigned: name });
      else onSave({ frontendAssigneeUuid: null, frontendAssigned: name });
      return;
    }
    const member = members.find((m) => m.uuid === raw);
    if (!member) return;
    if (side === "backend") onSave({ backendAssigneeUuid: member.uuid, backendAssigned: member.name });
    else onSave({ frontendAssigneeUuid: member.uuid, frontendAssigned: member.name });
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-medium text-ink">{label}</p>
      <Select
        label={`${label} Assigned`}
        value={assignedValue}
        disabled={!canEdit}
        onChange={(e) => commitAssigned(e.target.value)}
      >
        <option value="">Unassigned</option>
        {freeText && <option value={`name:${freeText}`}>{freeText}</option>}
        {members.map((m) => (
          <option key={m.uuid} value={m.uuid}>
            {m.name}
          </option>
        ))}
      </Select>
      <TrackStatusSelect
        label={`${label} Status`}
        value={track.status}
        disabled={!canEdit}
        onChange={(value) => {
          if (side === "backend") onSave({ backendStatus: value });
          else onSave({ frontendStatus: value });
        }}
      />
    </div>
  );
}

function TaskEditorSkeleton() {
  return (
    <div className="space-y-5 pt-2">
      <Skeleton className="h-3 w-32" />
      <Skeleton className="h-7 w-[80%]" />
      <Skeleton className="h-20 w-full" />
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
      </div>
    </div>
  );
}
