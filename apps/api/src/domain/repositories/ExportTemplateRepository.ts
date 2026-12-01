import { nowSql, type Queryable } from "../../db/database.ts";
import type { ExportTemplateRow } from "../models.ts";

const SELECT = "SELECT id, uuid, name, description, is_default, definition, created_at, updated_at FROM export_templates";

/** Matches the Default row in the development seeder / mock fixtures. */
export const DEFAULT_EXPORT_TEMPLATE_UUID = "7e7e0000-0000-4000-8000-000000000001";

/** Partial layout — `parseTemplateDefinition` fills the rest from defaults. */
const DEFAULT_EXPORT_DEFINITION = JSON.stringify({
  layout: "checked-by-table",
  page: { size: "A4", orientation: "portrait", marginPt: 54 },
  colors: { headerFill: "8EA9DB" },
});

/** Document templates are reference data: seeded, read by the export service, never deleted. */
export class ExportTemplateRepository {
  constructor(private readonly db: Queryable) {}

  /** Default first, then alphabetical. */
  listAll(): Promise<ExportTemplateRow[]> {
    return this.db.query<ExportTemplateRow>(`${SELECT} ORDER BY is_default DESC, name ASC`);
  }

  findByUuid(uuid: string): Promise<ExportTemplateRow | null> {
    return this.db.queryOne<ExportTemplateRow>(`${SELECT} WHERE uuid = ?`, [uuid]);
  }

  findDefault(): Promise<ExportTemplateRow | null> {
    return this.db.queryOne<ExportTemplateRow>(`${SELECT} ORDER BY is_default DESC, id ASC LIMIT 1`);
  }

  /**
   * Production installs that never ran the development seeder have an empty
   * `export_templates` table. Create the Default row once so export works.
   */
  async ensureDefault(): Promise<ExportTemplateRow> {
    const existing = await this.findDefault();
    if (existing) return existing;

    const at = nowSql();
    try {
      await this.db.execute(
        "INSERT INTO export_templates (uuid, name, description, is_default, definition, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [
          DEFAULT_EXPORT_TEMPLATE_UUID,
          "Default",
          "Checked by (Developer | Client) · Item Description · Remarks",
          true,
          DEFAULT_EXPORT_DEFINITION,
          at,
          at,
        ],
      );
    } catch {
      // Concurrent first export may race on the unique uuid; re-read below.
    }

    const created = await this.findDefault();
    if (!created) throw new Error("Failed to create the default export template.");
    return created;
  }
}
