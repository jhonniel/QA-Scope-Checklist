import { nowSql, type Queryable, type SqlParam } from "../../db/database.ts";

export interface CustomTaskRemarkRow extends Record<string, unknown> {
  id: number;
  uuid: string;
  code: string;
  label: string;
  color: string;
  position: number;
  created_at: string | Date;
  updated_at: string | Date;
  deleted_at: string | Date | null;
}

const SELECT =
  "SELECT id, uuid, code, label, color, position, created_at, updated_at, deleted_at FROM custom_task_remarks";

/** Admin-created remarks stored alongside the built-in TaskStatus list. */
export class CustomTaskRemarkRepository {
  constructor(private readonly db: Queryable) {}

  listLive(): Promise<CustomTaskRemarkRow[]> {
    return this.db.query<CustomTaskRemarkRow>(`${SELECT} WHERE deleted_at IS NULL ORDER BY position ASC, id ASC`);
  }

  findLiveByUuid(uuid: string): Promise<CustomTaskRemarkRow | null> {
    return this.db.queryOne<CustomTaskRemarkRow>(`${SELECT} WHERE uuid = ? AND deleted_at IS NULL`, [uuid]);
  }

  findLiveByCode(code: string): Promise<CustomTaskRemarkRow | null> {
    return this.db.queryOne<CustomTaskRemarkRow>(`${SELECT} WHERE code = ? AND deleted_at IS NULL`, [code]);
  }

  /** Includes soft-deleted rows — codes stay unique forever. */
  findByCode(code: string): Promise<CustomTaskRemarkRow | null> {
    return this.db.queryOne<CustomTaskRemarkRow>(`${SELECT} WHERE code = ?`, [code]);
  }

  async restore(id: number, patch: { label: string; color: string; position: number }): Promise<CustomTaskRemarkRow> {
    const at = nowSql();
    await this.db.execute(
      "UPDATE custom_task_remarks SET label = ?, color = ?, position = ?, deleted_at = NULL, updated_at = ? WHERE id = ?",
      [patch.label, patch.color, patch.position, at, id],
    );
    return (await this.db.queryOne<CustomTaskRemarkRow>(`${SELECT} WHERE id = ?`, [id]))!;
  }

  async nextPosition(): Promise<number> {
    const row = await this.db.queryOne<{ n: number | string | null }>(
      "SELECT MAX(position) AS n FROM custom_task_remarks WHERE deleted_at IS NULL",
    );
    return row?.n === null || row?.n === undefined ? 0 : Number(row.n) + 1;
  }

  async create(input: { uuid: string; code: string; label: string; color: string; position: number }): Promise<CustomTaskRemarkRow> {
    const at = nowSql();
    await this.db.execute(
      "INSERT INTO custom_task_remarks (uuid, code, label, color, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [input.uuid, input.code, input.label, input.color, input.position, at, at],
    );
    return (await this.findLiveByUuid(input.uuid))!;
  }

  async update(id: number, patch: { label?: string; color?: string }): Promise<CustomTaskRemarkRow> {
    const sets: string[] = [];
    const params: SqlParam[] = [];
    if (patch.label !== undefined) {
      sets.push("label = ?");
      params.push(patch.label);
    }
    if (patch.color !== undefined) {
      sets.push("color = ?");
      params.push(patch.color);
    }
    sets.push("updated_at = ?");
    params.push(nowSql(), id);
    await this.db.execute(`UPDATE custom_task_remarks SET ${sets.join(", ")} WHERE id = ?`, params);
    return (await this.db.queryOne<CustomTaskRemarkRow>(`${SELECT} WHERE id = ?`, [id]))!;
  }

  async softDelete(id: number): Promise<void> {
    const at = nowSql();
    await this.db.execute("UPDATE custom_task_remarks SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL", [at, at, id]);
  }
}
