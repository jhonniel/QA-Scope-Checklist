import { randomUUID } from "node:crypto";
import type { Readable } from "node:stream";
import {
  TASK_MEDIA_DEFAULT_CHUNK_BYTES,
  TASK_MEDIA_IMAGE_MAX_BYTES,
  TASK_MEDIA_IMAGE_TYPES,
  TASK_MEDIA_MAX_CHUNK_BYTES,
  TASK_MEDIA_MAX_PER_TASK,
  TASK_MEDIA_VIDEO_MAX_BYTES,
  TASK_MEDIA_VIDEO_TYPES,
  type InitiateTaskUploadInput,
  type TaskAttachment,
  type TaskAttachmentKind,
  type TaskUploadSession,
} from "@scope/contracts";
import { fromSqlDateTime, toBool, type Database, type Queryable } from "../../db/database.ts";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "../errors.ts";
import { toAttachment, type Actor, type AttachmentRow, type UploadSessionRow } from "../models.ts";
import { repositories } from "../repositories/index.ts";
import type { MediaStorage } from "../storage/MediaStorage.ts";
import { assertCanEdit, type ProjectService } from "./ProjectService.ts";

const IMAGE_TYPES = new Set<string>(TASK_MEDIA_IMAGE_TYPES);
const VIDEO_TYPES = new Set<string>(TASK_MEDIA_VIDEO_TYPES);

function maskToMissing(mask: string, chunkCount: number): number[] {
  const missing: number[] = [];
  for (let i = 0; i < chunkCount; i += 1) {
    if (mask[i] !== "1") missing.push(i);
  }
  return missing;
}

function setMaskBit(mask: string, index: number): string {
  const chars = mask.split("");
  chars[index] = "1";
  return chars.join("");
}

function parseEtags(raw: string | null | undefined): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function classifyMedia(contentType: string): { kind: TaskAttachmentKind; max: number } {
  const type = contentType.trim().toLowerCase();
  if (IMAGE_TYPES.has(type)) return { kind: "image", max: TASK_MEDIA_IMAGE_MAX_BYTES };
  if (VIDEO_TYPES.has(type)) return { kind: "video", max: TASK_MEDIA_VIDEO_MAX_BYTES };
  throw new ValidationError([{ field: "contentType", message: "Only JPEG, PNG, WebP, GIF, MP4, WebM and QuickTime are supported." }]);
}

function sanitizeFileName(name: string): string {
  const cleaned = name.replace(/[/\\?%*:|"<>]/g, "_").trim();
  if (cleaned.length < 1) throw new ValidationError([{ field: "fileName", message: "Give the file a name." }]);
  return cleaned.slice(0, 255);
}

function toSession(row: UploadSessionRow): TaskUploadSession {
  const chunkCount = Number(row.chunk_count);
  return {
    uuid: row.uuid,
    taskUuid: row.task_uuid,
    fileName: row.file_name,
    contentType: row.content_type,
    kind: row.kind as TaskAttachmentKind,
    sizeBytes: Number(row.size_bytes),
    chunkSize: Number(row.chunk_size),
    chunkCount,
    missingChunks: maskToMissing(row.received_mask, chunkCount),
    expiresAt: fromSqlDateTime(row.expires_at)!,
  };
}

/** Chunked image/video uploads attached under a task description. */
export class TaskMediaService {
  constructor(
    private readonly db: Database,
    private readonly projects: ProjectService,
    private readonly storage: MediaStorage,
  ) {}

  async listForProject(projectId: number): Promise<Map<number, TaskAttachment[]>> {
    const rows = await repositories(this.db).attachments.listByProject(projectId);
    const map = new Map<number, TaskAttachment[]>();
    for (const row of rows) {
      const list = map.get(row.task_id) ?? [];
      list.push(toAttachment(row));
      map.set(row.task_id, list);
    }
    return map;
  }

  async initiate(actor: Actor, taskUuid: string, input: InitiateTaskUploadInput): Promise<TaskUploadSession> {
    const { task, projectId } = await this.requireEditableTask(actor, taskUuid);
    const fileName = sanitizeFileName(input.fileName);
    const contentType = input.contentType.trim().toLowerCase();
    const sizeBytes = Math.floor(input.sizeBytes);
    if (!Number.isFinite(sizeBytes) || sizeBytes < 1) {
      throw new ValidationError([{ field: "sizeBytes", message: "The file size is required." }]);
    }
    const { kind, max } = classifyMedia(contentType);
    if (sizeBytes > max) {
      throw new ValidationError([
        {
          field: "sizeBytes",
          message: kind === "image" ? "Images must be 20 MB or smaller." : "Videos must be 1 GB or smaller.",
        },
      ]);
    }

    const repos = repositories(this.db);
    const count = await repos.attachments.countByTask(task.id);
    if (count >= TASK_MEDIA_MAX_PER_TASK) {
      throw new ValidationError([{ field: "fileName", message: `A task can hold at most ${TASK_MEDIA_MAX_PER_TASK} attachments.` }]);
    }

    const minChunk = this.storage.minChunkBytes;
    let chunkSize = Math.floor(input.chunkSize ?? Math.max(TASK_MEDIA_DEFAULT_CHUNK_BYTES, minChunk));
    if (!Number.isFinite(chunkSize)) chunkSize = Math.max(TASK_MEDIA_DEFAULT_CHUNK_BYTES, minChunk);
    chunkSize = Math.min(TASK_MEDIA_MAX_CHUNK_BYTES, Math.max(minChunk, chunkSize));
    const chunkCount = Math.ceil(sizeBytes / chunkSize);
    const sessionUuid = randomUUID();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60_000).toISOString().slice(0, 19).replace("T", " ");
    const objectKey = this.storage.objectKey({ projectId, taskId: task.id, fileUuid: sessionUuid });

    await this.storage.ensureReady();
    const begun = await this.storage.beginUpload({ sessionUuid, contentType, objectKey });
    const session = await repos.attachments.createSession({
      taskId: task.id,
      projectId,
      uploadedBy: actor.id,
      fileName,
      contentType,
      kind,
      sizeBytes,
      chunkSize,
      chunkCount,
      receivedMask: "0".repeat(chunkCount),
      tempKey: begun.objectKey,
      multipartUploadId: begun.handle,
      partEtags: "{}",
      expiresAt,
      uuid: sessionUuid,
    });
    return toSession(session);
  }

  async putChunk(actor: Actor, taskUuid: string, uploadUuid: string, index: number, body: Buffer): Promise<TaskUploadSession> {
    const session = await this.requireOpenSession(actor, taskUuid, uploadUuid);
    const chunkCount = Number(session.chunk_count);
    const chunkSize = Number(session.chunk_size);
    const sizeBytes = Number(session.size_bytes);
    if (!Number.isInteger(index) || index < 0 || index >= chunkCount) {
      throw new ValidationError([{ field: "index", message: "That chunk index is out of range." }]);
    }
    const expected = index === chunkCount - 1 ? sizeBytes - chunkSize * (chunkCount - 1) : chunkSize;
    if (body.length !== expected) {
      throw new ValidationError([{ field: "body", message: `Chunk ${index} must be exactly ${expected} bytes.` }]);
    }

    const handle = session.multipart_upload_id ?? session.uuid;
    const written = await this.storage.writeChunk({
      handle,
      sessionUuid: session.uuid,
      objectKey: session.temp_key,
      index,
      data: body,
    });
    const mask = setMaskBit(session.received_mask, index);
    const etags = parseEtags(session.part_etags);
    if (written.etag) etags[String(index)] = written.etag;
    const partEtags = JSON.stringify(etags);
    await repositories(this.db).attachments.updateSessionProgress(session.id, mask, partEtags);
    return toSession({ ...session, received_mask: mask, part_etags: partEtags });
  }

  async complete(actor: Actor, taskUuid: string, uploadUuid: string): Promise<TaskAttachment> {
    return this.db.transaction(async (tx) => {
      const repos = repositories(tx);
      const session = await this.requireOpenSession(actor, taskUuid, uploadUuid, tx);
      const chunkCount = Number(session.chunk_count);
      const missing = maskToMissing(session.received_mask, chunkCount);
      if (missing.length > 0) {
        throw new ValidationError([{ field: "uploadUuid", message: `Missing chunks: ${missing.slice(0, 8).join(", ")}${missing.length > 8 ? "…" : ""}.` }]);
      }

      const count = await repos.attachments.countByTask(session.task_id);
      if (count >= TASK_MEDIA_MAX_PER_TASK) {
        throw new ValidationError([{ field: "fileName", message: `A task can hold at most ${TASK_MEDIA_MAX_PER_TASK} attachments.` }]);
      }

      const etagMap = parseEtags(session.part_etags);
      const etags = Array.from({ length: chunkCount }, (_, i) => etagMap[String(i)] ?? null);
      const handle = session.multipart_upload_id ?? session.uuid;
      await this.storage.completeUpload({
        handle,
        sessionUuid: session.uuid,
        objectKey: session.temp_key,
        chunkCount,
        etags,
      });

      const row = await repos.attachments.create({
        uuid: session.uuid,
        taskId: session.task_id,
        projectId: session.project_id,
        uploadedBy: actor.id,
        kind: session.kind,
        fileName: session.file_name,
        contentType: session.content_type,
        sizeBytes: Number(session.size_bytes),
        storageKey: session.temp_key,
        position: await repos.attachments.nextPosition(session.task_id),
      });
      await repos.attachments.completeSession(session.id);
      await repos.attachments.deleteSession(session.id);
      await repos.projects.touch(session.project_id, actor.id);
      await repos.activity.record({
        projectId: session.project_id,
        actorId: actor.id,
        action: "task.attachment_added",
        subject: session.file_name,
        meta: { kind: session.kind },
        taskUuid: session.task_uuid,
      });
      return toAttachment(row);
    });
  }

  async remove(actor: Actor, taskUuid: string, attachmentUuid: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const { task, projectId } = await this.requireEditableTask(actor, taskUuid, tx);
      const repos = repositories(tx);
      const row = await repos.attachments.findByUuid(attachmentUuid);
      if (!row || row.task_id !== task.id) throw new NotFoundError("Attachment");
      await repos.attachments.softDelete(row.id);
      await this.storage.removeFile(row.storage_key).catch(() => undefined);
      await repos.projects.touch(projectId, actor.id);
      await repos.activity.record({
        projectId,
        actorId: actor.id,
        action: "task.attachment_deleted",
        subject: row.file_name,
        meta: { kind: row.kind },
        taskUuid: task.uuid,
      });
    });
  }

  async openContent(actor: Actor, attachmentUuid: string): Promise<{ row: AttachmentRow; stream?: Readable; size?: number; redirectUrl?: string }> {
    const repos = repositories(this.db);
    const row = await repos.attachments.findByUuid(attachmentUuid);
    if (!row) throw new NotFoundError("Attachment");
    const project = await repos.projects.findById(row.project_id);
    if (!project) throw new NotFoundError("Attachment");
    const access = await this.projects.accessFor(actor, project);
    if (!access) throw new NotFoundError("Attachment");
    if (this.storage.signedGetUrl) {
      return { row, redirectUrl: await this.storage.signedGetUrl(row.storage_key) };
    }
    const opened = await this.storage.open(row.storage_key);
    return { row, ...opened };
  }

  async openPublicContent(token: string, attachmentUuid: string): Promise<{ row: AttachmentRow; stream?: Readable; size?: number; redirectUrl?: string }> {
    const repos = repositories(this.db);
    const project = await repos.projects.findByShareToken(token);
    if (!project) throw new NotFoundError("Attachment");
    const row = await repos.attachments.findByUuid(attachmentUuid);
    if (!row || row.project_id !== project.id) throw new NotFoundError("Attachment");
    const task = await repos.tasks.findById(row.task_id);
    if (!task) throw new NotFoundError("Attachment");
    const section = await repos.sections.findById(task.section_id);
    if (!section || !toBool(section.public_visible)) throw new NotFoundError("Attachment");
    if (this.storage.signedGetUrl) {
      return { row, redirectUrl: await this.storage.signedGetUrl(row.storage_key) };
    }
    const opened = await this.storage.open(row.storage_key);
    return { row, ...opened };
  }

  private async requireEditableTask(actor: Actor, taskUuid: string, q: Queryable = this.db) {
    const repos = repositories(q);
    const task = await repos.tasks.findByUuid(taskUuid);
    if (!task) throw new NotFoundError("Task");
    const project = await repos.projects.findById(task.project_id);
    if (!project) throw new NotFoundError("Task");
    const { access } = await this.projects.requireViewable(actor, project.uuid, q);
    assertCanEdit(access);
    return { task, projectId: project.id };
  }

  private async requireOpenSession(actor: Actor, taskUuid: string, uploadUuid: string, q: Queryable = this.db): Promise<UploadSessionRow> {
    await this.requireEditableTask(actor, taskUuid, q);
    const session = await repositories(q).attachments.findSessionByUuid(uploadUuid);
    if (!session || session.task_uuid !== taskUuid) throw new NotFoundError("Upload");
    if (session.completed_at) throw new ConflictError("This upload was already completed.");
    if (session.uploaded_by !== actor.id && actor.role !== "admin") throw new ForbiddenError("Only the uploader can send chunks for this session.");
    const expiresIso = fromSqlDateTime(session.expires_at);
    if (expiresIso && Date.parse(expiresIso) < Date.now()) {
      const handle = session.multipart_upload_id ?? session.uuid;
      await this.storage.abortUpload({ handle, sessionUuid: session.uuid, objectKey: session.temp_key }).catch(() => undefined);
      await repositories(q).attachments.deleteSession(session.id);
      throw new ConflictError("This upload session expired. Start again.");
    }
    return session;
  }
}
