import { randomUUID } from "node:crypto";
import {
  CUSTOM_TASK_REMARK_LABEL_MAX_LENGTH,
  RESOLVED_TASK_STATUSES,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  type CreateCustomTaskRemarkInput,
  type TaskRemarkOption,
  type TaskStatus,
  type UpdateCustomTaskRemarkInput,
} from "@scope/contracts";
import type { Database } from "../../db/database.ts";
import { ConflictError, NotFoundError, ValidationError } from "../errors.ts";
import type { Actor } from "../models.ts";
import { repositories } from "../repositories/index.ts";
import { AdminService } from "./AdminService.ts";

/** Default chip colours for built-in remarks (same palette as the web UI). */
const SYSTEM_COLORS: Record<TaskStatus, string> = {
  not_started: "#2a4fd6",
  in_development: "#e8c75a",
  for_qa: "#f08c2e",
  for_revision: "#6b3a1e",
  done_for_production: "#2e9d4a",
  for_user_acceptance: "#c9b6e4",
  done: "#34a853",
  for_beta_testing: "#c7c9d1",
  completed: "#0f6b3f",
  on_hold: "#3c3c43",
  not_applicable: "#8a8a93",
};

const DEFAULT_CUSTOM_COLOR = "#5b5b64";
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

function systemOptions(): TaskRemarkOption[] {
  return TASK_STATUSES.map((code) => ({
    code,
    label: TASK_STATUS_LABELS[code],
    color: SYSTEM_COLORS[code],
    isSystem: true,
    isResolved: (RESOLVED_TASK_STATUSES as readonly string[]).includes(code),
    uuid: null,
  }));
}

function slugifyLabel(label: string): string {
  const base = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
  return `c_${base || "remark"}`;
}

function normalizeColor(color: string | undefined): string {
  if (!color) return DEFAULT_CUSTOM_COLOR;
  const trimmed = color.trim();
  if (!HEX_COLOR.test(trimmed)) {
    throw new ValidationError([{ field: "color", message: "Use a colour like #5b5b64." }]);
  }
  return trimmed.toLowerCase();
}

function normalizeLabel(label: string): string {
  const trimmed = label.trim().replace(/\s+/g, " ");
  if (trimmed.length < 2) throw new ValidationError([{ field: "label", message: "Enter a remark label." }]);
  if (trimmed.length > CUSTOM_TASK_REMARK_LABEL_MAX_LENGTH) {
    throw new ValidationError([{ field: "label", message: `Use at most ${CUSTOM_TASK_REMARK_LABEL_MAX_LENGTH} characters.` }]);
  }
  return trimmed;
}

/** Built-in + admin-created remarks shown in task pickers. */
export class TaskRemarkService {
  constructor(private readonly db: Database) {}

  /** Any signed-in member may list remarks to populate pickers. */
  async listOptions(_actor: Actor): Promise<TaskRemarkOption[]> {
    const custom = await repositories(this.db).customRemarks.listLive();
    return [
      ...systemOptions(),
      ...custom.map((row) => ({
        code: row.code,
        label: row.label,
        color: row.color,
        isSystem: false,
        isResolved: false,
        uuid: row.uuid,
      })),
    ];
  }

  /** True when the code is a built-in status or a live custom remark. */
  async isAllowedStatus(code: string): Promise<boolean> {
    if ((TASK_STATUSES as readonly string[]).includes(code)) return true;
    return (await repositories(this.db).customRemarks.findLiveByCode(code)) !== null;
  }

  async create(actor: Actor, input: CreateCustomTaskRemarkInput): Promise<TaskRemarkOption> {
    AdminService.assertAdmin(actor);
    const label = normalizeLabel(input.label);
    const color = normalizeColor(input.color);
    const repos = repositories(this.db);
    const position = await repos.customRemarks.nextPosition();

    let code = slugifyLabel(label);
    const existing = await repos.customRemarks.findByCode(code);
    if (existing && !existing.deleted_at) {
      throw new ConflictError(`“${existing.label}” is already a remark.`);
    }
    // Soft-deleted same code → bring it back instead of colliding on the unique index.
    if (existing?.deleted_at) {
      const row = await repos.customRemarks.restore(existing.id, { label, color, position });
      await repos.adminAudit.record({
        actorId: actor.id,
        action: "remark.created",
        targetType: "remark",
        targetUuid: row.uuid,
        subject: row.label,
        meta: { code: row.code, restored: true },
      });
      return {
        code: row.code,
        label: row.label,
        color: row.color,
        isSystem: false,
        isResolved: false,
        uuid: row.uuid,
      };
    }

    if ((TASK_STATUSES as readonly string[]).includes(code)) {
      code = `${code}_${randomUUID().slice(0, 8)}`;
    }

    const row = await repos.customRemarks.create({
      uuid: randomUUID(),
      code,
      label,
      color,
      position,
    });
    await repos.adminAudit.record({
      actorId: actor.id,
      action: "remark.created",
      targetType: "remark",
      targetUuid: row.uuid,
      subject: row.label,
      meta: { code: row.code },
    });
    return {
      code: row.code,
      label: row.label,
      color: row.color,
      isSystem: false,
      isResolved: false,
      uuid: row.uuid,
    };
  }

  async update(actor: Actor, remarkUuid: string, input: UpdateCustomTaskRemarkInput): Promise<TaskRemarkOption> {
    AdminService.assertAdmin(actor);
    if (input.label === undefined && input.color === undefined) {
      throw new ValidationError([{ field: "label", message: "Nothing to update." }]);
    }
    const repos = repositories(this.db);
    const existing = await repos.customRemarks.findLiveByUuid(remarkUuid);
    if (!existing) throw new NotFoundError("Remark");

    const patch: { label?: string; color?: string } = {};
    if (input.label !== undefined) patch.label = normalizeLabel(input.label);
    if (input.color !== undefined) patch.color = normalizeColor(input.color);

    const row = await repos.customRemarks.update(existing.id, patch);
    await repos.adminAudit.record({
      actorId: actor.id,
      action: "remark.updated",
      targetType: "remark",
      targetUuid: row.uuid,
      subject: row.label,
      meta: { code: row.code },
    });
    return {
      code: row.code,
      label: row.label,
      color: row.color,
      isSystem: false,
      isResolved: false,
      uuid: row.uuid,
    };
  }

  async remove(actor: Actor, remarkUuid: string): Promise<void> {
    AdminService.assertAdmin(actor);
    const repos = repositories(this.db);
    const existing = await repos.customRemarks.findLiveByUuid(remarkUuid);
    if (!existing) throw new NotFoundError("Remark");

    const inUse = await this.db.queryOne<{ n: number | string }>(
      "SELECT COUNT(*) AS n FROM tasks WHERE status = ? AND deleted_at IS NULL",
      [existing.code],
    );
    if (Number(inUse?.n ?? 0) > 0) {
      throw new ConflictError("This remark is still used on one or more tasks. Change those tasks first.");
    }

    await repos.customRemarks.softDelete(existing.id);
    await repos.adminAudit.record({
      actorId: actor.id,
      action: "remark.deleted",
      targetType: "remark",
      targetUuid: existing.uuid,
      subject: existing.label,
      meta: { code: existing.code },
    });
  }
}
