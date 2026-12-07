import { randomUUID } from "node:crypto";
import type { ActivityAction } from "@scope/contracts";
import type { Queryable, SqlParam } from "../../db/database.ts";
import { nowSql } from "../../db/database.ts";
import { userSummaryColumns, type ActivityRow } from "../models.ts";
import { scheduleActivityNotification } from "../services/activityNotifyBridge.ts";

const SELECT = `
  SELECT a.uuid, p.uuid AS project_uuid, a.action, a.subject, a.meta, a.created_at, ${userSummaryColumns("u", "u")}
  FROM activity_logs a
  INNER JOIN projects p ON p.id = a.project_id
  INNER JOIN users u ON u.id = a.actor_id`;

export class ActivityRepository {
  constructor(private readonly db: Queryable) {}

  /** Newest first. `projectIds` scopes the feed; `null` means every project (admins). */
  list(projectIds: number[] | null, limit = 100): Promise<ActivityRow[]> {
    const safeLimit = Math.max(1, Math.min(500, Math.floor(limit)));
    if (projectIds === null) {
      return this.db.query<ActivityRow>(`${SELECT} WHERE p.deleted_at IS NULL ORDER BY a.created_at DESC, a.id DESC LIMIT ${safeLimit}`);
    }
    if (projectIds.length === 0) return Promise.resolve([]);
    const params: SqlParam[] = projectIds;
    return this.db.query<ActivityRow>(
      `${SELECT} WHERE a.project_id IN (${projectIds.map(() => "?").join(", ")}) ORDER BY a.created_at DESC, a.id DESC LIMIT ${safeLimit}`,
      params,
    );
  }

  /**
   * One page of history, newest first. `actions` narrows to a set of action
   * names (undefined = everything). Returns the total for pagination.
   */
  async page(projectIds: number[] | null, options: { page: number; perPage: number; actions?: readonly ActivityAction[] }): Promise<{ rows: ActivityRow[]; total: number }> {
    const where: string[] = [];
    const params: SqlParam[] = [];
    if (projectIds === null) {
      where.push("p.deleted_at IS NULL");
    } else {
      if (projectIds.length === 0) return { rows: [], total: 0 };
      where.push(`a.project_id IN (${projectIds.map(() => "?").join(", ")})`);
      params.push(...projectIds);
    }
    if (options.actions && options.actions.length > 0) {
      where.push(`a.action IN (${options.actions.map(() => "?").join(", ")})`);
      params.push(...options.actions);
    }
    const clause = `WHERE ${where.join(" AND ")}`;
    const perPage = Math.max(1, Math.min(100, Math.floor(options.perPage)));
    const offset = Math.max(0, Math.floor(options.page) - 1) * perPage;

    const count = await this.db.queryOne<{ total: number | string }>(`SELECT COUNT(*) AS total FROM activity_logs a INNER JOIN projects p ON p.id = a.project_id ${clause}`, params);
    const rows = await this.db.query<ActivityRow>(`${SELECT} ${clause} ORDER BY a.created_at DESC, a.id DESC LIMIT ${perPage} OFFSET ${offset}`, params);
    return { rows, total: Number(count?.total ?? 0) };
  }

  /**
   * Newest-first history for one task. Matches the dedicated `task_uuid` column,
   * legacy rows that only stored `meta.taskUuid`, and older title-based task
   * events when `subjectTitle` is provided.
   */
  listForTask(projectId: number, taskUuid: string, options: { subjectTitle?: string; limit?: number } = {}): Promise<ActivityRow[]> {
    const safeLimit = Math.max(1, Math.min(500, Math.floor(options.limit ?? 200)));
    // CONCAT('', meta) coerces JSON/JSONB to text so LIKE works on Postgres (jsonb ~~ text is invalid).
    const match: string[] = ["a.task_uuid = ?", "(a.meta IS NOT NULL AND CONCAT('', a.meta) LIKE ?)"];
    const params: SqlParam[] = [projectId, taskUuid, `%"taskUuid":"${taskUuid}"%`];
    if (options.subjectTitle) {
      match.push(
        `(a.task_uuid IS NULL AND a.subject = ? AND a.action IN ('task.created','task.updated','task.checked','task.unchecked','task.status_changed','task.deleted','task.assigned','comment.added'))`,
      );
      params.push(options.subjectTitle);
    }
    return this.db.query<ActivityRow>(
      `${SELECT} WHERE a.project_id = ? AND (${match.join(" OR ")}) ORDER BY a.created_at DESC, a.id DESC LIMIT ${safeLimit}`,
      params,
    );
  }

  async record(input: {
    projectId: number;
    actorId: number;
    action: ActivityAction;
    subject: string;
    meta?: Record<string, unknown> | null;
    taskUuid?: string | null;
    createdAt?: string;
  }): Promise<void> {
    const meta = input.meta ? { ...input.meta } : input.taskUuid ? {} : null;
    if (meta && input.taskUuid && meta.taskUuid === undefined) meta.taskUuid = input.taskUuid;
    const subject = input.subject.slice(0, 255);
    await this.db.execute("INSERT INTO activity_logs (uuid, project_id, actor_id, action, subject, meta, task_uuid, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", [
      randomUUID(),
      input.projectId,
      input.actorId,
      input.action,
      subject,
      meta ? JSON.stringify(meta) : null,
      input.taskUuid ?? null,
      input.createdAt ?? nowSql(),
    ]);
    scheduleActivityNotification({
      projectId: input.projectId,
      actorId: input.actorId,
      action: input.action,
      subject,
    });
  }
}
