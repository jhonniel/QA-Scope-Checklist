import { useRef, useState } from "react";
import { ImagePlus, Trash2, Upload } from "lucide-react";
import {
  TASK_MEDIA_IMAGE_MAX_BYTES,
  TASK_MEDIA_IMAGE_TYPES,
  TASK_MEDIA_MAX_PER_TASK,
  TASK_MEDIA_VIDEO_MAX_BYTES,
  TASK_MEDIA_VIDEO_TYPES,
  type Task,
  type TaskAttachment,
} from "@scope/contracts";
import { Button } from "@/design-system";
import { ApiError, attachmentContentUrl } from "@/services/api";
import { useAppStore } from "@/store/useAppStore";

const ACCEPT = [...TASK_MEDIA_IMAGE_TYPES, ...TASK_MEDIA_VIDEO_TYPES].join(",");

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

/** Image / video gallery under the task description, with chunked upload for large videos. */
export function TaskAttachments({ task, canEdit }: { task: Task; canEdit: boolean }) {
  const uploadTaskAttachment = useAppStore((s) => s.uploadTaskAttachment);
  const deleteTaskAttachment = useAppStore((s) => s.deleteTaskAttachment);
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyUuid, setBusyUuid] = useState<string | null>(null);

  const onPick = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file || !canEdit || progress !== null) return;
    setError(null);
    const type = file.type.toLowerCase();
    const isImage = (TASK_MEDIA_IMAGE_TYPES as readonly string[]).includes(type);
    const isVideo = (TASK_MEDIA_VIDEO_TYPES as readonly string[]).includes(type);
    if (!isImage && !isVideo) {
      setError("Use a JPEG, PNG, WebP, GIF, MP4, WebM or QuickTime file.");
      return;
    }
    if (isImage && file.size > TASK_MEDIA_IMAGE_MAX_BYTES) {
      setError("Images must be 20 MB or smaller.");
      return;
    }
    if (isVideo && file.size > TASK_MEDIA_VIDEO_MAX_BYTES) {
      setError("Videos must be 1 GB or smaller.");
      return;
    }
    if (task.attachments.length >= TASK_MEDIA_MAX_PER_TASK) {
      setError(`A task can hold at most ${TASK_MEDIA_MAX_PER_TASK} attachments.`);
      return;
    }
    setProgress(0);
    try {
      await uploadTaskAttachment(task.uuid, file, (ratio) => setProgress(ratio));
    } catch (err) {
      setError(ApiError.message(err));
    } finally {
      setProgress(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const onDelete = async (attachment: TaskAttachment) => {
    setError(null);
    setBusyUuid(attachment.uuid);
    try {
      await deleteTaskAttachment(task.uuid, attachment.uuid);
    } catch (err) {
      setError(ApiError.message(err));
    } finally {
      setBusyUuid(null);
    }
  };

  return (
    <section aria-labelledby="task-media-heading" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 id="task-media-heading" className="text-xs font-medium text-ink-muted">
          Photos &amp; videos
        </h3>
        {canEdit && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPT}
              className="sr-only"
              onChange={(e) => void onPick(e.target.files)}
              disabled={progress !== null}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leadingIcon={<Upload className="size-3.5" aria-hidden />}
              onClick={() => inputRef.current?.click()}
              loading={progress !== null}
              disabled={progress !== null}
            >
              {progress !== null ? `Uploading ${Math.round(progress * 100)}%` : "Add file"}
            </Button>
          </>
        )}
      </div>

      {error && <p className="text-xs text-danger">{error}</p>}

      {task.attachments.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-xs text-ink-faint">
          {canEdit ? "Attach screenshots or walkthrough videos under the description." : "No media attached."}
        </p>
      ) : (
        <ul className="grid gap-3">
          {task.attachments.map((attachment) => (
            <li key={attachment.uuid} className="overflow-hidden rounded-xl border border-line bg-surface-muted/40">
              <div className="bg-ink/5">
                {attachment.kind === "image" ? (
                  <img src={attachmentContentUrl(attachment.url)} alt={attachment.fileName} className="max-h-64 w-full object-contain" loading="lazy" />
                ) : (
                  <video src={attachmentContentUrl(attachment.url)} controls preload="metadata" className="max-h-72 w-full bg-ink/90" />
                )}
              </div>
              <div className="flex items-center gap-2 px-3 py-2">
                <ImagePlus className="size-3.5 shrink-0 text-ink-faint" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-ink">{attachment.fileName}</p>
                  <p className="truncate text-[11px] text-ink-faint">
                    {formatBytes(attachment.sizeBytes)} · {attachment.uploadedBy.name}
                  </p>
                </div>
                {canEdit && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove ${attachment.fileName}`}
                    disabled={busyUuid === attachment.uuid}
                    onClick={() => void onDelete(attachment)}
                  >
                    <Trash2 className="size-3.5 text-danger" aria-hidden />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
