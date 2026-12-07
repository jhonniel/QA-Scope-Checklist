import { randomUUID } from "node:crypto";
import type { Queryable } from "../../db/database.ts";
import { nowSql } from "../../db/database.ts";
import { userSummaryColumns, type AttachmentRow, type UploadSessionRow } from "../models.ts";

const ATTACHMENT_SELECT = `
  SELECT a.id, a.uuid, a.task_id, t.uuid AS task_uuid, a.project_id, a.kind, a.file_name, a.content_type,
         a.size_bytes, a.storage_key, a.position, a.created_at,
         ${userSummaryColumns("u", "u")}
  FROM task_attachments a
  INNER JOIN tasks t ON t.id = a.task_id
  INNER JOIN users u ON u.id = a.uploaded_by`;

const SESSION_SELECT = `
  SELECT s.id, s.uuid, s.task_id, t.uuid AS task_uuid, s.project_id, s.uploaded_by, s.file_name, s.content_type,
         s.kind, s.size_bytes, s.chunk_size, s.chunk_count, s.received_mask, s.temp_key,
         s.multipart_upload_id, s.part_etags, s.created_at, s.expires_at, s.completed_at
  FROM task_upload_sessions s
  INNER JOIN tasks t ON t.id = s.task_id`;

export class TaskAttachmentRepository {
  constructor(private readonly db: Queryable) {}

  listByProject(projectId: number): Promise<AttachmentRow[]> {
    return this.db.query<AttachmentRow>(
      `${ATTACHMENT_SELECT} WHERE a.project_id = ? AND a.deleted_at IS NULL ORDER BY a.task_id ASC, a.position ASC, a.id ASC`,
      [projectId],
    );
  }

  listByTask(taskId: number): Promise<AttachmentRow[]> {
    return this.db.query<AttachmentRow>(
      `${ATTACHMENT_SELECT} WHERE a.task_id = ? AND a.deleted_at IS NULL ORDER BY a.position ASC, a.id ASC`,
      [taskId],
    );
  }

  findByUuid(uuid: string): Promise<AttachmentRow | null> {
    return this.db.queryOne<AttachmentRow>(`${ATTACHMENT_SELECT} WHERE a.uuid = ? AND a.deleted_at IS NULL`, [uuid]);
  }

  async countByTask(taskId: number): Promise<number> {
    const row = await this.db.queryOne<{ n: number | string }>("SELECT COUNT(*) AS n FROM task_attachments WHERE task_id = ? AND deleted_at IS NULL", [taskId]);
    return Number(row?.n ?? 0);
  }

  async nextPosition(taskId: number): Promise<number> {
    const row = await this.db.queryOne<{ n: number | string | null }>("SELECT MAX(position) AS n FROM task_attachments WHERE task_id = ? AND deleted_at IS NULL", [taskId]);
    return row?.n === null || row?.n === undefined ? 0 : Number(row.n) + 1;
  }

  async create(input: {
    taskId: number;
    projectId: number;
    uploadedBy: number;
    kind: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
    storageKey: string;
    position: number;
    uuid?: string;
  }): Promise<AttachmentRow> {
    const now = nowSql();
    const result = await this.db.execute(
      `INSERT INTO task_attachments (uuid, task_id, project_id, uploaded_by, kind, file_name, content_type, size_bytes, storage_key, position, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.uuid ?? randomUUID(),
        input.taskId,
        input.projectId,
        input.uploadedBy,
        input.kind,
        input.fileName,
        input.contentType,
        input.sizeBytes,
        input.storageKey,
        input.position,
        now,
      ],
    );
    return (await this.db.queryOne<AttachmentRow>(`${ATTACHMENT_SELECT} WHERE a.id = ?`, [result.insertId]))!;
  }

  async softDelete(id: number): Promise<void> {
    await this.db.execute("UPDATE task_attachments SET deleted_at = ? WHERE id = ?", [nowSql(), id]);
  }

  findSessionByUuid(uuid: string): Promise<UploadSessionRow | null> {
    return this.db.queryOne<UploadSessionRow>(`${SESSION_SELECT} WHERE s.uuid = ?`, [uuid]);
  }

  async createSession(input: {
    taskId: number;
    projectId: number;
    uploadedBy: number;
    fileName: string;
    contentType: string;
    kind: string;
    sizeBytes: number;
    chunkSize: number;
    chunkCount: number;
    receivedMask: string;
    tempKey: string;
    multipartUploadId?: string | null;
    partEtags?: string | null;
    expiresAt: string;
    uuid?: string;
  }): Promise<UploadSessionRow> {
    const now = nowSql();
    const result = await this.db.execute(
      `INSERT INTO task_upload_sessions
        (uuid, task_id, project_id, uploaded_by, file_name, content_type, kind, size_bytes, chunk_size, chunk_count, received_mask, temp_key, multipart_upload_id, part_etags, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.uuid ?? randomUUID(),
        input.taskId,
        input.projectId,
        input.uploadedBy,
        input.fileName,
        input.contentType,
        input.kind,
        input.sizeBytes,
        input.chunkSize,
        input.chunkCount,
        input.receivedMask,
        input.tempKey,
        input.multipartUploadId ?? null,
        input.partEtags ?? "{}",
        now,
        input.expiresAt,
      ],
    );
    return (await this.db.queryOne<UploadSessionRow>(`${SESSION_SELECT} WHERE s.id = ?`, [result.insertId]))!;
  }

  async updateSessionProgress(id: number, receivedMask: string, partEtags: string): Promise<void> {
    await this.db.execute("UPDATE task_upload_sessions SET received_mask = ?, part_etags = ? WHERE id = ?", [receivedMask, partEtags, id]);
  }

  async completeSession(id: number): Promise<void> {
    await this.db.execute("UPDATE task_upload_sessions SET completed_at = ? WHERE id = ?", [nowSql(), id]);
  }

  async deleteSession(id: number): Promise<void> {
    await this.db.execute("DELETE FROM task_upload_sessions WHERE id = ?", [id]);
  }
}

export type { AttachmentRow, UploadSessionRow };
