import { z } from "zod";
import {
  ACTIVITY_TYPES,
  MULTIAVATAR_SEED_MAX_LENGTH,
  MULTIAVATAR_URL_PREFIX,
  normalizeHttpUrl,
  normalizePhaseColor,
  SECTION_KINDS,
  SYSTEM_ROLES,
  SECTION_LINK_TITLE_MAX_LENGTH,
  SECTION_NOTE_MAX_LENGTH,
  SECTION_REFERENCE_KINDS,
  CUSTOM_TASK_REMARK_LABEL_MAX_LENGTH,
  PROJECT_NAME_MAX_LENGTH,
  SECTION_TITLE_MAX_LENGTH,
  TASK_TAG_DEFAULT_COLOR,
  TASK_TAG_MAX_LENGTH,
  TASK_TAGS_MAX_COUNT,
  TRACK_ASSIGNED_MAX_LENGTH,
  TRACK_SIDE_STATUSES,
  type ActivityType,
  type SectionKind,
  type SectionReferenceKind,
  type TrackSideStatus,
} from "@scope/contracts";
import { ValidationError } from "../domain/errors.ts";

/**
 * Request validation (the equivalent of Laravel Form Requests). Schemas live
 * next to the controllers that use them; `parse` converts Zod issues into the
 * API's field-error format.
 */
export function parse<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input ?? {});
  if (result.success) return result.data;
  throw new ValidationError(
    result.error.issues.map((issue) => ({ field: issue.path.join(".") || "_", message: issue.message })),
  );
}

function literals<T extends string>(values: readonly T[]): [T, ...T[]] {
  return values as [T, ...T[]];
}

// ---- shared primitives ----------------------------------------------------

export const uuid = z.uuid({ error: "Invalid identifier." });
export const isoDate = z.iso.date({ error: "Use the YYYY-MM-DD format." });
export const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Enter a valid email address." }).max(191));
export const password = z.string().min(8, { error: "Use at least 8 characters." }).max(200);
export const nullableDate = isoDate.nullable();

// ---- auth -----------------------------------------------------------------

export const registerSchema = z.object({
  name: z.string().trim().min(2, { error: "Enter your name." }).max(120),
  email,
  password,
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, { error: "Enter your password." }).max(200),
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({
  token: z.string().min(16).max(200),
  password,
});

const multiavatarAvatarUrl = z
  .string()
  .trim()
  .refine((v) => v.startsWith(MULTIAVATAR_URL_PREFIX), { error: "Choose a valid avatar." })
  .refine((v) => {
    const seed = v.slice(MULTIAVATAR_URL_PREFIX.length).trim();
    return seed.length >= 1 && seed.length <= MULTIAVATAR_SEED_MAX_LENGTH;
  }, { error: "Choose a valid avatar." })
  .transform((v) => `${MULTIAVATAR_URL_PREFIX}${v.slice(MULTIAVATAR_URL_PREFIX.length).trim()}`);

const optionalOrgField = z
  .union([z.null(), z.string().trim().max(160, { error: "Use at most 160 characters." })])
  .optional()
  .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null));

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, { error: "Enter your name." }).max(120).optional(),
    email: email.optional(),
    /** `null` clears a custom Multiavatar; otherwise `multiavatar:<seed>`. */
    avatarUrl: z.union([z.null(), multiavatarAvatarUrl]).optional(),
    agency: optionalOrgField,
    office: optionalOrgField,
    specialDesignation: optionalOrgField,
  })
  .refine(
    (v) =>
      v.name !== undefined ||
      v.email !== undefined ||
      v.avatarUrl !== undefined ||
      v.agency !== undefined ||
      v.office !== undefined ||
      v.specialDesignation !== undefined,
    { error: "Nothing to update.", path: ["_"] },
  );

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, { error: "Enter your current password." }).max(200),
  newPassword: password,
});

export const adminSetPasswordSchema = z.object({ password }).strict();

// ---- projects & checklists -------------------------------------------------

export const createProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: "Enter a project name." })
    .max(PROJECT_NAME_MAX_LENGTH, { error: `Use at most ${PROJECT_NAME_MAX_LENGTH} characters.` }),
  description: z.string().trim().max(2000).optional(),
  startDate: nullableDate.optional(),
  deadline: nullableDate.optional(),
});

export const importProjectCsvSchema = createProjectSchema
  .extend({
    csv: z
      .string()
      .min(1, { error: "Choose a CSV file." })
      .max(2_000_000, { error: "The CSV file is too large." }),
  })
  .strict();

const projectStatus = z.enum(["active", "completed", "archived"]);

export const updateProjectSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, { error: "Enter a project name." })
      .max(PROJECT_NAME_MAX_LENGTH, { error: `Use at most ${PROJECT_NAME_MAX_LENGTH} characters.` })
      .optional(),
    description: z.string().trim().max(2000).optional(),
    startDate: nullableDate.optional(),
    deadline: nullableDate.optional(),
    status: projectStatus.optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { error: "Nothing to update.", path: ["_"] });

export const updateProjectShareSchema = z
  .object({
    enabled: z.boolean().optional(),
    rotateToken: z.boolean().optional(),
    publicSectionUuids: z.array(uuid).max(500).optional(),
  })
  .strict()
  .refine((v) => v.enabled !== undefined || v.rotateToken !== undefined || v.publicSectionUuids !== undefined, {
    error: "Nothing to update.",
    path: ["_"],
  });

export const publicClientCheckSchema = z.object({
  clientChecked: z.boolean(),
  guestName: z.string().trim().max(80).optional(),
  agency: z.string().trim().max(160).optional(),
  office: z.string().trim().max(160).optional(),
  specialDesignation: z.string().trim().max(160).optional(),
});

const sectionKind = z.enum(literals<SectionKind>(SECTION_KINDS));

const sectionTitle = z
  .string()
  .trim()
  .min(1, { error: "Enter a title." })
  .max(SECTION_TITLE_MAX_LENGTH, { error: `Use at most ${SECTION_TITLE_MAX_LENGTH} characters.` });

export const createSectionReferenceSchema = z
  .object({
    kind: z.enum(literals<SectionReferenceKind>(SECTION_REFERENCE_KINDS)),
    body: z.string().trim().min(1, { error: "Write a note or enter a link." }).max(SECTION_NOTE_MAX_LENGTH),
    title: z.string().trim().max(SECTION_LINK_TITLE_MAX_LENGTH).nullable().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.kind === "link" && !normalizeHttpUrl(value.body)) {
      ctx.addIssue({ code: "custom", path: ["body"], message: "Enter a valid http or https link." });
    }
  })
  .transform((value) =>
    value.kind === "note"
      ? { kind: "note" as const, body: value.body, title: null as string | null }
      : { kind: "link" as const, body: normalizeHttpUrl(value.body)!, title: value.title?.trim() || null },
  );

export const createSectionSchema = z.object({
  title: sectionTitle,
  description: z.string().trim().max(2000).nullable().optional(),
  kind: sectionKind.optional(),
  phaseUuid: uuid.nullable().optional(),
  revisionDate: nullableDate.optional(),
  reference: createSectionReferenceSchema.optional(),
});

export const updateSectionSchema = z
  .object({
    title: sectionTitle.optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    kind: sectionKind.optional(),
    phaseUuid: uuid.nullable().optional(),
    revisionDate: nullableDate.optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { error: "Nothing to update.", path: ["_"] });

export const reorderSectionsSchema = z.object({
  orderedSectionUuids: z.array(uuid).min(1).max(500),
});

const phaseColor = z
  .string()
  .trim()
  .min(1, { error: "Choose a colour." })
  .max(20)
  .refine((value) => normalizePhaseColor(value) !== null, { error: "Use a named colour or a #rrggbb hex code." })
  .transform((value) => normalizePhaseColor(value)!);

export const createPhaseSchema = z.object({
  title: z.string().trim().min(1, { error: "Enter a phase title." }).max(160),
  color: phaseColor.optional(),
});

export const updatePhaseSchema = z
  .object({
    title: z.string().trim().min(1, { error: "Enter a phase title." }).max(160).optional(),
    color: phaseColor.optional(),
  })
  .strict()
  .refine((v) => v.title !== undefined || v.color !== undefined, { error: "Nothing to update.", path: ["_"] });

export const reorderPhasesSchema = z.object({
  orderedPhaseUuids: z.array(uuid).min(1).max(500),
});

const priority = z.enum(["low", "medium", "high"]);
/** Built-in or admin-created remark code; the service checks it against the catalogue. */
const remarkStatus = z
  .string()
  .trim()
  .min(1, { error: "Choose a remark." })
  .max(64, { error: "That remark code is too long." });

const trackSideStatus = z.enum(literals(TRACK_SIDE_STATUSES) as [TrackSideStatus, ...TrackSideStatus[]]);
const nullableTrackAssigned = z.string().trim().max(TRACK_ASSIGNED_MAX_LENGTH).nullable();
const trackFields = {
  backendAssigned: nullableTrackAssigned.optional(),
  backendAssigneeUuid: uuid.nullable().optional(),
  backendStatus: trackSideStatus.nullable().optional(),
  frontendAssigned: nullableTrackAssigned.optional(),
  frontendAssigneeUuid: uuid.nullable().optional(),
  frontendStatus: trackSideStatus.nullable().optional(),
};

const taskTagColor = z
  .string()
  .trim()
  .transform((value, ctx) => {
    const normalized = normalizePhaseColor(value);
    if (!normalized) {
      ctx.addIssue({ code: "custom", message: "Pick a valid colour." });
      return z.NEVER;
    }
    return normalized;
  });
const taskTag = z
  .object({
    label: z
      .string()
      .trim()
      .min(1, { error: "Enter a module page." })
      .max(TASK_TAG_MAX_LENGTH, { error: `Use at most ${TASK_TAG_MAX_LENGTH} characters.` })
      .transform((value) => value.replace(/\s+/g, " ")),
    color: taskTagColor.optional().default(TASK_TAG_DEFAULT_COLOR),
  })
  .strict();
const taskTags = z
  .array(taskTag)
  .max(TASK_TAGS_MAX_COUNT, { error: `Use at most ${TASK_TAGS_MAX_COUNT} module pages.` })
  .transform((values) => {
    const seen = new Set<string>();
    const out: { label: string; color: string }[] = [];
    for (const value of values) {
      const key = value.label.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(value);
    }
    return out;
  });

export const createTaskSchema = z.object({
  sectionUuid: uuid,
  title: z.string().trim().min(1, { error: "Enter a task title." }).max(255),
  description: z.string().trim().max(5000).nullable().optional(),
  dueDate: nullableDate.optional(),
  priority: priority.optional(),
  assigneeUuid: uuid.nullable().optional(),
  tags: taskTags.optional(),
  ...trackFields,
});

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(1, { error: "Enter a task title." }).max(255).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    dueDate: nullableDate.optional(),
    priority: priority.optional(),
    assigneeUuid: uuid.nullable().optional(),
    sectionUuid: uuid.optional(),
    status: remarkStatus.optional(),
    developerChecked: z.boolean().optional(),
    clientChecked: z.boolean().optional(),
    tags: taskTags.optional(),
    ...trackFields,
  })
  .strict();

export const reorderTasksSchema = z.object({
  sectionUuid: uuid,
  orderedTaskUuids: z.array(uuid).max(1000),
});

export const bulkUpdateTaskStatusSchema = z.object({
  sectionUuid: uuid,
  status: remarkStatus,
  taskUuids: z.array(uuid).min(1).max(1000).optional(),
});

export const createCustomTaskRemarkSchema = z
  .object({
    label: z
      .string()
      .trim()
      .min(2, { error: "Enter a remark label." })
      .max(CUSTOM_TASK_REMARK_LABEL_MAX_LENGTH, { error: `Use at most ${CUSTOM_TASK_REMARK_LABEL_MAX_LENGTH} characters.` }),
    color: z
      .string()
      .trim()
      .regex(/^#[0-9a-fA-F]{6}$/, { error: "Use a colour like #5b5b64." })
      .optional(),
  })
  .strict();

export const updateCustomTaskRemarkSchema = z
  .object({
    label: z
      .string()
      .trim()
      .min(2, { error: "Enter a remark label." })
      .max(CUSTOM_TASK_REMARK_LABEL_MAX_LENGTH, { error: `Use at most ${CUSTOM_TASK_REMARK_LABEL_MAX_LENGTH} characters.` })
      .optional(),
    color: z
      .string()
      .trim()
      .regex(/^#[0-9a-fA-F]{6}$/, { error: "Use a colour like #5b5b64." })
      .optional(),
  })
  .strict();

export const initiateTaskUploadSchema = z
  .object({
    fileName: z.string().trim().min(1, "Give the file a name.").max(255),
    contentType: z.string().trim().min(3, "Content type is required.").max(120),
    sizeBytes: z.number().int().positive("The file size is required."),
    chunkSize: z.number().int().positive().optional(),
  })
  .strict();

export const addCommentSchema = z.object({
  body: z.string().trim().min(1, { error: "Write a comment." }).max(5000),
});

export const activityQuerySchema = z.object({
  project: uuid.optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  // Paged mode (any of these present → `data` is one page, paging in `meta`).
  page: z.coerce.number().int().min(1).optional(),
  perPage: z.coerce.number().int().min(1).max(100).optional(),
  type: z.enum(literals<ActivityType>(ACTIVITY_TYPES)).optional(),
});

// ---- membership & invitations ---------------------------------------------

const memberRole = z.enum(["editor", "client", "viewer"]);

export const inviteMemberSchema = z.object({
  email,
  role: memberRole,
});

export const updateMemberRoleSchema = z.object({ role: memberRole }).strict();

export const transferOwnershipSchema = z.object({ memberUuid: uuid });

export const acceptInvitationByTokenSchema = z.object({ token: z.string().min(16).max(200) });

// ---- administration -------------------------------------------------------

const pageParams = {
  page: z.coerce.number().int().min(1).optional(),
  perPage: z.coerce.number().int().min(1).max(100).optional(),
};

export const pageQuerySchema = z.object(pageParams);

export const adminUserQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  role: z.enum(literals(["all", ...SYSTEM_ROLES] as const)).optional(),
  status: z.enum(["all", "active", "pending", "disabled"]).optional(),
  ...pageParams,
});

export const adminUpdateUserSchema = z
  .object({
    name: z.string().trim().min(2, { error: "Enter a name." }).max(120).optional(),
    email: email.optional(),
    agency: optionalOrgField,
    office: optionalOrgField,
    specialDesignation: optionalOrgField,
    role: z.enum(literals(SYSTEM_ROLES)).optional(),
  })
  .strict()
  .refine(
    (v) =>
      v.name !== undefined ||
      v.email !== undefined ||
      v.agency !== undefined ||
      v.office !== undefined ||
      v.specialDesignation !== undefined ||
      v.role !== undefined,
    { error: "Nothing to update.", path: ["_"] },
  );

export const adminProductivityQuerySchema = z.object({
  period: z.enum(["7d", "30d", "90d", "all"]).optional(),
});

export const adminProjectQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(["all", "active", "completed", "archived", "deleted"]).optional(),
  ...pageParams,
});

export const adminErrorQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  source: z.enum(["all", "api", "web"]).optional(),
  ...pageParams,
});

// ---- error reporting --------------------------------------------------------

/** What the web app may send about a client-side failure. Sizes are capped; the repository caps again. */
export const clientErrorReportSchema = z
  .object({
    message: z.string().trim().min(1, { error: "A message is required." }).max(2000),
    name: z.string().trim().max(80).optional(),
    stack: z.string().max(8000).optional(),
    path: z.string().max(2048).optional(),
    context: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

// ---- export ---------------------------------------------------------------

const chartColorHex = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, { error: "Use a colour like #5b5b64." })
  .transform((value) => value.toLowerCase());

export const createExportSchema = z
  .object({
    sectionUuids: z.array(uuid).min(1, { error: "Select at least one scope or revision to include." }).max(500).optional(),
    includeDescriptions: z.boolean().optional(),
    includeCheckDetails: z.boolean().optional(),
    /** Accepted for backward compatibility with older clients; the document no longer has a signature area. */
    includeSignature: z.boolean().optional(),
    includeChart: z.boolean().optional(),
    chartColors: z
      .record(z.string().trim().min(1).max(40), chartColorHex)
      .refine((value) => Object.keys(value).length <= 50, { error: "Too many chart colours." })
      .optional(),
    templateUuid: uuid.optional(),
    timeZone: z.string().trim().min(1).max(64).optional(),
  })
  .strict();
