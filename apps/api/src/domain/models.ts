import type {
  ActivityAction,
  ActivityLog,
  AdminAuditAction,
  AdminAuditEntry,
  AdminErrorLog,
  AdminProject,
  AdminUser,
  ChecklistSection,
  Phase,
  SectionReference,
  ExportTemplate,
  InvitationStatus,
  Project,
  ProjectInvitation,
  ProjectMember,
  ProjectMemberRole,
  ProjectStats,
  ProjectStatus,
  SystemRole,
  Task,
  TaskAttachment,
  TaskAttachmentKind,
  TaskCheck,
  GuestClientInfo,
  TaskComment,
  TaskPriority,
  TaskStatus,
  TaskTrackSide,
  TrackSideStatus,
  User,
  UserSummary,
} from "@scope/contracts";
import { guestUserSummary, normalizePhaseColor, TASK_TAG_DEFAULT_COLOR, TASK_TAG_MAX_LENGTH, TASK_TAGS_MAX_COUNT, type TaskModulePage } from "@scope/contracts";
import { fromSqlDate, fromSqlDateTime, toBool } from "../db/database.ts";

/** Normalize Module Page entries from the DB or a client payload. */
export function parseTaskTags(value: unknown): TaskModulePage[] {
  if (value === null || value === undefined || value === "") return [];
  let raw: unknown = value;
  if (typeof value === "string") {
    try {
      raw = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const tags: TaskModulePage[] = [];
  for (const item of raw) {
    let label = "";
    let color: string = TASK_TAG_DEFAULT_COLOR;
    if (typeof item === "string") {
      label = item === "module_page" ? "MODULE PAGE" : item;
    } else if (item && typeof item === "object" && "label" in item && typeof (item as { label: unknown }).label === "string") {
      const row = item as { label: string; color?: unknown };
      label = row.label === "module_page" ? "MODULE PAGE" : row.label;
      if (typeof row.color === "string") color = normalizePhaseColor(row.color) ?? TASK_TAG_DEFAULT_COLOR;
    } else {
      continue;
    }
    label = label.trim().replace(/\s+/g, " ");
    if (!label || label.length > TASK_TAG_MAX_LENGTH) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push({ label, color });
    if (tags.length >= TASK_TAGS_MAX_COUNT) break;
  }
  return tags;
}

/**
 * Row shapes as returned by the repositories (snake_case, DB types) and the
 * mappers that turn them into the public contracts. Internal `id` columns
 * never leave this module except inside `Actor`/`*Record` types used by
 * services.
 */

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export interface UserRow extends Record<string, unknown> {
  id: number;
  uuid: string;
  name: string;
  email: string;
  password_hash: string;
  role: string;
  avatar_url: string | null;
  agency: string | null;
  office: string | null;
  special_designation: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  /** Set by an administrator; disabled accounts cannot sign in. */
  disabled_at: string | null;
  /** Set when an administrator approved the account; null while waiting. */
  approved_at: string | null;
  /** Clerk user id (`user_…`) once the account is linked; null under the built-in session auth. */
  clerk_user_id: string | null;
}

/** `UserRow` plus the aggregates shown in the admin directory. */
export interface AdminUserRow extends UserRow {
  last_seen_at: string | null;
  owned_projects: number | string;
  memberships: number | string;
}

export function toAdminUser(row: AdminUserRow): AdminUser {
  return {
    ...toUser(row),
    approvedAt: fromSqlDateTime(row.approved_at),
    disabledAt: fromSqlDateTime(row.disabled_at),
    lastSeenAt: fromSqlDateTime(row.last_seen_at),
    ownedProjects: Number(row.owned_projects ?? 0),
    memberships: Number(row.memberships ?? 0),
  };
}

/** The authenticated principal, as needed by services for authorization. */
export interface Actor {
  id: number;
  uuid: string;
  role: SystemRole;
}

export function normalizeSystemRole(role: string): SystemRole {
  return role === "admin" || role === "developer" ? role : "user";
}

export function toUser(row: UserRow): User {
  return {
    uuid: row.uuid,
    name: row.name,
    email: row.email,
    role: normalizeSystemRole(row.role),
    avatarUrl: row.avatar_url,
    agency: row.agency?.trim() || null,
    office: row.office?.trim() || null,
    specialDesignation: row.special_designation?.trim() || null,
    createdAt: fromSqlDateTime(row.created_at)!,
    updatedAt: fromSqlDateTime(row.updated_at)!,
  };
}

export function toUserSummary(row: Pick<UserRow, "uuid" | "name" | "email" | "avatar_url">): UserSummary {
  return { uuid: row.uuid, name: row.name, email: row.email, avatarUrl: row.avatar_url };
}

/** Summary built from prefixed join columns, e.g. `a_uuid`, `a_name`. Null when the join found nothing. */
export function summaryFromPrefix(row: Record<string, unknown>, prefix: string): UserSummary | null {
  const uuid = row[`${prefix}_uuid`];
  if (!uuid) return null;
  return {
    uuid: String(uuid),
    name: String(row[`${prefix}_name`]),
    email: String(row[`${prefix}_email`]),
    avatarUrl: (row[`${prefix}_avatar_url`] as string | null) ?? null,
  };
}

/** SELECT fragment that exposes a joined users alias as prefixed columns. */
export function userSummaryColumns(alias: string, prefix: string): string {
  return `${alias}.uuid AS ${prefix}_uuid, ${alias}.name AS ${prefix}_name, ${alias}.email AS ${prefix}_email, ${alias}.avatar_url AS ${prefix}_avatar_url`;
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export interface ProjectRow extends Record<string, unknown> {
  id: number;
  uuid: string;
  owner_id: number;
  name: string;
  description: string | null;
  status: string;
  start_date: string | null;
  deadline: string | null;
  created_at: string;
  updated_at: string;
  share_enabled?: number | boolean | string | null;
  share_token?: string | null;
  /** Only selected by the admin registry queries; live queries filter it out. */
  deleted_at?: string | null;
  // owner join
  o_uuid: string;
  o_name: string;
  o_email: string;
  o_avatar_url: string | null;
  // last editor join (optional)
  ub_uuid?: string | null;
  ub_name?: string | null;
  ub_email?: string | null;
  ub_avatar_url?: string | null;
}

export interface MemberRow extends Record<string, unknown> {
  id?: number;
  uuid: string;
  project_id: number;
  user_id?: number;
  role: string;
  joined_at: string;
  u_uuid: string;
  u_name: string;
  u_email: string;
  u_avatar_url: string | null;
}

export interface StatsRow extends Record<string, unknown> {
  project_id: number;
  total_tasks: number | string;
  completed_tasks: number | string;
  overdue_tasks: number | string;
  section_count: number | string;
}

export function toMember(row: MemberRow): ProjectMember {
  return {
    uuid: row.uuid,
    user: summaryFromPrefix(row, "u")!,
    role: row.role as ProjectMemberRole,
    joinedAt: fromSqlDateTime(row.joined_at)!,
  };
}

export function toStats(row: StatsRow | undefined): ProjectStats {
  const total = Number(row?.total_tasks ?? 0);
  const completed = Number(row?.completed_tasks ?? 0);
  return {
    totalTasks: total,
    completedTasks: completed,
    completionPercent: total === 0 ? 0 : Math.round((completed / total) * 100),
    sectionCount: Number(row?.section_count ?? 0),
    overdueTasks: Number(row?.overdue_tasks ?? 0),
  };
}

export function toProject(row: ProjectRow, members: ProjectMember[], stats: ProjectStats): Project {
  return {
    uuid: row.uuid,
    name: row.name,
    description: row.description ?? "",
    owner: summaryFromPrefix(row, "o")!,
    status: row.status as ProjectStatus,
    startDate: fromSqlDate(row.start_date),
    deadline: fromSqlDate(row.deadline),
    stats,
    members,
    updatedBy: summaryFromPrefix(row, "ub"),
    createdAt: fromSqlDateTime(row.created_at)!,
    updatedAt: fromSqlDateTime(row.updated_at)!,
  };
}

export function toAdminProject(row: ProjectRow, members: ProjectMember[], stats: ProjectStats): AdminProject {
  return { ...toProject(row, members, stats), deletedAt: fromSqlDateTime(row.deleted_at ?? null) };
}

export interface InvitationRow extends Record<string, unknown> {
  id: number;
  uuid: string;
  project_id: number;
  project_uuid: string;
  project_name: string;
  email: string;
  role: string;
  status: string;
  created_at: string;
  responded_at: string | null;
  // inviter join
  i_uuid: string;
  i_name: string;
  i_email: string;
  i_avatar_url: string | null;
}

export function toInvitation(row: InvitationRow): ProjectInvitation {
  return {
    uuid: row.uuid,
    projectUuid: row.project_uuid,
    projectName: row.project_name,
    email: row.email,
    role: row.role === "editor" || row.role === "client" ? row.role : "viewer",
    status: row.status as InvitationStatus,
    invitedBy: summaryFromPrefix(row, "i")!,
    createdAt: fromSqlDateTime(row.created_at)!,
    respondedAt: fromSqlDateTime(row.responded_at),
  };
}

// ---------------------------------------------------------------------------
// Sections & tasks
// ---------------------------------------------------------------------------

export interface SectionRow extends Record<string, unknown> {
  id: number;
  uuid: string;
  project_id: number;
  project_uuid: string;
  title: string;
  description: string | null;
  kind: string;
  phase_id: number | null;
  phase_uuid: string | null;
  position: number;
  completed_at: string | null;
  revision_date: string | null;
  public_visible?: number | boolean | string | null;
  created_at: string;
  updated_at: string;
}

export function toSection(row: SectionRow): ChecklistSection {
  return {
    uuid: row.uuid,
    projectUuid: row.project_uuid,
    title: row.title,
    description: row.description,
    kind: row.kind === "revision" ? "revision" : "scope",
    references: [],
    phaseUuid: row.phase_uuid,
    position: Number(row.position),
    completedAt: fromSqlDateTime(row.completed_at),
    revisionDate: fromSqlDate(row.revision_date),
    publicVisible: toBool(row.public_visible),
    createdAt: fromSqlDateTime(row.created_at)!,
    updatedAt: fromSqlDateTime(row.updated_at)!,
  };
}

export interface SectionReferenceRow extends Record<string, unknown> {
  id: number;
  uuid: string;
  section_id: number;
  section_uuid: string;
  kind: string;
  body: string;
  title: string | null;
  created_at: string;
  updated_at: string;
}

export function toSectionReference(row: SectionReferenceRow): SectionReference {
  return {
    uuid: row.uuid,
    sectionUuid: row.section_uuid,
    kind: row.kind === "link" ? "link" : "note",
    body: row.body,
    title: row.title,
    author: summaryFromPrefix(row, "u")!,
    createdAt: fromSqlDateTime(row.created_at)!,
    updatedAt: fromSqlDateTime(row.updated_at)!,
  };
}

export interface PhaseRow extends Record<string, unknown> {
  id: number;
  uuid: string;
  project_id: number;
  project_uuid: string;
  title: string;
  color: string;
  position: number;
  created_at: string;
  updated_at: string;
}

export function toPhase(row: PhaseRow): Phase {
  return {
    uuid: row.uuid,
    projectUuid: row.project_uuid,
    title: row.title,
    color: row.color || "indigo",
    position: Number(row.position),
    createdAt: fromSqlDateTime(row.created_at)!,
    updatedAt: fromSqlDateTime(row.updated_at)!,
  };
}

export interface TaskRow extends Record<string, unknown> {
  id: number;
  uuid: string;
  project_id: number;
  project_uuid: string;
  section_id: number;
  section_uuid: string;
  title: string;
  description: string | null;
  status: string;
  developer_checked_at: string | null;
  client_checked_at: string | null;
  client_checked_guest_name: string | null;
  client_checked_guest_agency: string | null;
  client_checked_guest_office: string | null;
  client_checked_guest_designation: string | null;
  due_date: string | null;
  priority: string;
  backend_assigned: string | null;
  backend_status: string | null;
  frontend_assigned: string | null;
  frontend_status: string | null;
  tags: unknown;
  position: number;
  comment_count: number | string;
  created_at: string;
  updated_at: string;
}

function toTrackSide(row: TaskRow, side: "backend" | "frontend"): TaskTrackSide {
  const prefix = side === "backend" ? "ba" : "fa";
  const assigned = (side === "backend" ? row.backend_assigned : row.frontend_assigned)?.trim() || null;
  const statusRaw = side === "backend" ? row.backend_status : row.frontend_status;
  const status = (statusRaw?.trim() || null) as TrackSideStatus | null;
  return {
    assigned,
    assignee: summaryFromPrefix(row, prefix),
    status,
  };
}

function clientOrgFromTask(row: TaskRow): GuestClientInfo | null {
  const agency = row.client_checked_guest_agency?.trim() || null;
  const office = row.client_checked_guest_office?.trim() || null;
  const specialDesignation = row.client_checked_guest_designation?.trim() || null;
  if (!agency && !office && !specialDesignation) return null;
  return { agency, office, specialDesignation };
}

function toCheck(row: TaskRow, prefix: "d" | "c", at: string | null): TaskCheck | null {
  if (!at) return null;
  const guest = prefix === "c" ? clientOrgFromTask(row) : null;
  const by = summaryFromPrefix(row, prefix);
  if (by) return { checkedBy: by, checkedAt: fromSqlDateTime(at)!, guest };
  if (prefix === "c") {
    return {
      checkedBy: guestUserSummary(row.client_checked_guest_name ?? "Guest"),
      checkedAt: fromSqlDateTime(at)!,
      guest: guest ?? {
        agency: row.client_checked_guest_agency,
        office: row.client_checked_guest_office,
        specialDesignation: row.client_checked_guest_designation,
      },
    };
  }
  return null;
}

export function toTask(row: TaskRow, attachments: TaskAttachment[] = []): Task {
  return {
    uuid: row.uuid,
    projectUuid: row.project_uuid,
    sectionUuid: row.section_uuid,
    title: row.title,
    description: row.description,
    status: row.status as TaskStatus,
    developerCheck: toCheck(row, "d", row.developer_checked_at),
    clientCheck: toCheck(row, "c", row.client_checked_at),
    dueDate: fromSqlDate(row.due_date),
    priority: row.priority as TaskPriority,
    assignee: summaryFromPrefix(row, "a"),
    backend: toTrackSide(row, "backend"),
    frontend: toTrackSide(row, "frontend"),
    updatedBy: summaryFromPrefix(row, "ub"),
    attachments,
    tags: parseTaskTags(row.tags),
    position: Number(row.position),
    commentCount: Number(row.comment_count ?? 0),
    createdAt: fromSqlDateTime(row.created_at)!,
    updatedAt: fromSqlDateTime(row.updated_at)!,
  };
}

export interface AttachmentRow extends Record<string, unknown> {
  id: number;
  uuid: string;
  task_id: number;
  task_uuid: string;
  project_id: number;
  kind: string;
  file_name: string;
  content_type: string;
  size_bytes: number | string;
  storage_key: string;
  position: number;
  created_at: string;
  u_uuid: string;
  u_name: string;
  u_email: string;
  u_avatar_url: string | null;
}

export function toAttachment(row: AttachmentRow): TaskAttachment {
  return {
    uuid: row.uuid,
    taskUuid: row.task_uuid,
    kind: row.kind as TaskAttachmentKind,
    fileName: row.file_name,
    contentType: row.content_type,
    sizeBytes: Number(row.size_bytes),
    url: `/attachments/${row.uuid}/content`,
    uploadedBy: summaryFromPrefix(row, "u")!,
    createdAt: fromSqlDateTime(row.created_at)!,
  };
}

export interface UploadSessionRow extends Record<string, unknown> {
  id: number;
  uuid: string;
  task_id: number;
  task_uuid: string;
  project_id: number;
  uploaded_by: number;
  file_name: string;
  content_type: string;
  kind: string;
  size_bytes: number | string;
  chunk_size: number;
  chunk_count: number;
  received_mask: string;
  temp_key: string;
  multipart_upload_id: string | null;
  part_etags: string | null;
  created_at: string;
  expires_at: string;
  completed_at: string | null;
}

export interface CommentRow extends Record<string, unknown> {
  uuid: string;
  task_uuid: string;
  body: string;
  created_at: string;
  updated_at: string;
}

export function toComment(row: CommentRow): TaskComment {
  return {
    uuid: row.uuid,
    taskUuid: row.task_uuid,
    author: summaryFromPrefix(row, "u")!,
    body: row.body,
    createdAt: fromSqlDateTime(row.created_at)!,
    updatedAt: fromSqlDateTime(row.updated_at)!,
  };
}

// ---------------------------------------------------------------------------
// Export templates
// ---------------------------------------------------------------------------

export interface ExportTemplateRow extends Record<string, unknown> {
  id: number;
  uuid: string;
  name: string;
  description: string | null;
  is_default: unknown;
  /** JSON text (SQLite) or parsed object (mysql2). Interpreted by `parseTemplateDefinition`. */
  definition: unknown;
  created_at: string;
  updated_at: string;
}

export function toExportTemplate(row: ExportTemplateRow): ExportTemplate {
  return {
    uuid: row.uuid,
    name: row.name,
    description: row.description,
    isDefault: toBool(row.is_default),
    createdAt: fromSqlDateTime(row.created_at)!,
    updatedAt: fromSqlDateTime(row.updated_at)!,
  };
}

// ---------------------------------------------------------------------------
// Activity
// ---------------------------------------------------------------------------

export interface ActivityRow extends Record<string, unknown> {
  uuid: string;
  project_uuid: string;
  action: string;
  subject: string;
  meta: unknown;
  created_at: string;
}

export function toActivity(row: ActivityRow): ActivityLog {
  let meta: Record<string, unknown> | null = null;
  if (row.meta !== null && row.meta !== undefined) {
    meta = typeof row.meta === "string" ? (JSON.parse(row.meta) as Record<string, unknown>) : (row.meta as Record<string, unknown>);
  }
  return {
    uuid: row.uuid,
    projectUuid: row.project_uuid,
    actor: summaryFromPrefix(row, "u")!,
    action: row.action as ActivityAction,
    subject: row.subject,
    meta,
    createdAt: fromSqlDateTime(row.created_at)!,
  };
}

// ---------------------------------------------------------------------------
// Admin audit
// ---------------------------------------------------------------------------

export interface AdminAuditRow extends Record<string, unknown> {
  uuid: string;
  action: string;
  target_type: string;
  target_uuid: string;
  subject: string;
  meta: unknown;
  created_at: string;
}

export function toAdminAudit(row: AdminAuditRow): AdminAuditEntry {
  let meta: Record<string, unknown> | null = null;
  if (row.meta !== null && row.meta !== undefined) {
    meta = typeof row.meta === "string" ? (JSON.parse(row.meta) as Record<string, unknown>) : (row.meta as Record<string, unknown>);
  }
  return {
    uuid: row.uuid,
    actor: summaryFromPrefix(row, "u")!,
    action: row.action as AdminAuditAction,
    targetType: row.target_type === "project" ? "project" : "user",
    targetUuid: row.target_uuid,
    subject: row.subject,
    meta,
    createdAt: fromSqlDateTime(row.created_at)!,
  };
}

// ---------------------------------------------------------------------------
// Error log
// ---------------------------------------------------------------------------

export interface ErrorLogRow extends Record<string, unknown> {
  uuid: string;
  source: string;
  status: number | string | null;
  code: string | null;
  message: string;
  stack: string | null;
  method: string | null;
  path: string | null;
  user_agent: string | null;
  context: unknown;
  created_at: string;
  /** Null when the actor is unknown (LEFT JOIN). */
  u_uuid: string | null;
}

function parseJsonColumn(value: unknown): Record<string, unknown> | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return value as Record<string, unknown>;
  try {
    return JSON.parse(value) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function toErrorLog(row: ErrorLogRow): AdminErrorLog {
  return {
    uuid: row.uuid,
    source: row.source === "web" ? "web" : "api",
    status: row.status === null || row.status === undefined ? null : Number(row.status),
    code: row.code,
    message: row.message,
    stack: row.stack,
    method: row.method,
    path: row.path,
    actor: summaryFromPrefix(row, "u"),
    userAgent: row.user_agent,
    context: parseJsonColumn(row.context),
    createdAt: fromSqlDateTime(row.created_at)!,
  };
}
