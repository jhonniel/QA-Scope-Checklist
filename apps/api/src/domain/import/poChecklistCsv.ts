import {
  SECTION_TITLE_MAX_LENGTH,
  TASK_STATUS_LABELS,
  TASK_STATUSES,
  TRACK_ASSIGNED_MAX_LENGTH,
  TRACK_SIDE_STATUS_LABELS,
  TRACK_SIDE_STATUSES,
  type TaskStatus,
  type TrackSideStatus,
} from "@scope/contracts";
import { ValidationError } from "../errors.ts";

export interface ParsedImportTask {
  title: string;
  description: string | null;
  status: string;
  backendAssigned: string | null;
  backendStatus: TrackSideStatus | null;
  frontendAssigned: string | null;
  frontendStatus: TrackSideStatus | null;
}

export interface ParsedImportSection {
  title: string;
  kind: "scope" | "revision";
  tasks: ParsedImportTask[];
}

export interface ParsedPoChecklistCsv {
  sections: ParsedImportSection[];
  taskCount: number;
}

const STATUS_BY_LABEL = new Map<string, TaskStatus>([
  ...TASK_STATUSES.map((code) => [normalizeKey(TASK_STATUS_LABELS[code]), code] as const),
  ["pending", "not_started"],
  ["done for production", "done_for_production"],
  ["on hold", "on_hold"],
  ["on-hold", "on_hold"],
  ["not applicable", "not_applicable"],
  ["task not yet started", "not_started"],
]);

function normalizeKey(value: string): string {
  return value.trim().toLowerCase().replace(/[–—]/g, "-").replace(/\s+/g, " ");
}

/** RFC-style CSV parse that keeps quoted newlines inside a field. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const input = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    const next = input[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === ",") {
      row.push(field);
      field = "";
      continue;
    }
    if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && next === "\n") i += 1;
      row.push(field);
      field = "";
      if (row.some((cell) => cell.trim() !== "")) rows.push(row);
      row = [];
      continue;
    }
    field += ch;
  }
  row.push(field);
  if (row.some((cell) => cell.trim() !== "")) rows.push(row);
  return rows;
}

function collapseWhitespace(value: string): string {
  return value.replace(/\r\n/g, "\n").replace(/\s+/g, " ").trim();
}

function mapStatus(label: string): string {
  const key = normalizeKey(label);
  if (!key) return "not_started";
  const mapped = STATUS_BY_LABEL.get(key);
  if (mapped) return mapped;
  // Allow already-stored codes from our app.
  if ((TASK_STATUSES as readonly string[]).includes(key.replace(/ /g, "_"))) return key.replace(/ /g, "_");
  return "not_started";
}

const TRACK_STATUS_BY_LABEL = new Map<string, TrackSideStatus>([
  ...TRACK_SIDE_STATUSES.map((code) => [normalizeKey(TRACK_SIDE_STATUS_LABELS[code]), code] as const),
  ["onhold", "on_hold"],
  ["on hold", "on_hold"],
  ["on-hold", "on_hold"],
]);

function mapTrackStatus(label: string): TrackSideStatus | null {
  const key = normalizeKey(label);
  if (!key) return null;
  return TRACK_STATUS_BY_LABEL.get(key) ?? TRACK_STATUS_BY_LABEL.get(key.replace(/ /g, "_")) ?? null;
}

function mapAssigned(value: string): string | null {
  const cleaned = collapseWhitespace(value).slice(0, TRACK_ASSIGNED_MAX_LENGTH);
  return cleaned || null;
}

function isRevisionBanner(title: string): boolean {
  return /^revision\b/i.test(title) || /^suggestion\b/i.test(title);
}

/**
 * Parse a PO checklist CSV (Item / Subitem / Item Description / PO Statuses / …)
 * into scopes/revisions and tasks for project import.
 */
export function parsePoChecklistCsv(csv: string): ParsedPoChecklistCsv {
  const rows = parseCsv(csv);
  if (rows.length === 0) throw new ValidationError([{ field: "csv", message: "The CSV file is empty." }]);

  const headerIndex = rows.findIndex((row) => row.some((cell) => normalizeKey(cell) === "item description"));
  if (headerIndex < 0) {
    throw new ValidationError([{ field: "csv", message: "Could not find an “Item Description” column. Use the PO checklist CSV template." }]);
  }

  const header = rows[headerIndex].map((cell) => normalizeKey(cell));
  const col = (name: string) => header.findIndex((cell) => cell === name);
  const descriptionCol = col("item description");
  const statusCol = col("po statuses");
  const linkCol = col("clickup links");
  const backendAssignedCol = col("backend assigned");
  const backendStatusCol = col("backend status");
  const frontendAssignedCol = col("frontend assigned");
  const frontendStatusCol = col("frontend status");
  if (descriptionCol < 0) {
    throw new ValidationError([{ field: "csv", message: "Could not find an “Item Description” column. Use the PO checklist CSV template." }]);
  }

  const sections: ParsedImportSection[] = [];
  let taskCount = 0;

  const ensureSection = (title: string) => {
    const cleaned = collapseWhitespace(title).slice(0, SECTION_TITLE_MAX_LENGTH) || "Imported scope";
    const last = sections[sections.length - 1];
    if (last && last.tasks.length === 0) {
      last.title = cleaned;
      last.kind = isRevisionBanner(cleaned) ? "revision" : "scope";
      return last;
    }
    const section: ParsedImportSection = { title: cleaned, kind: isRevisionBanner(cleaned) ? "revision" : "scope", tasks: [] };
    sections.push(section);
    return section;
  };

  for (const row of rows.slice(headerIndex + 1)) {
    const description = collapseWhitespace(row[descriptionCol] ?? "");
    if (!description) continue;

    const poStatus = statusCol >= 0 ? collapseWhitespace(row[statusCol] ?? "") : "";
    const link = linkCol >= 0 ? collapseWhitespace(row[linkCol] ?? "") : "";

    if (poStatus) {
      const active = sections.length > 0 ? sections[sections.length - 1] : ensureSection("General");
      const title = description.length > 255 ? `${description.slice(0, 252)}…` : description;
      const details: string[] = [];
      if (description.length > 255) details.push(description);
      if (link) details.push(link);
      active.tasks.push({
        title,
        description: details.length > 0 ? details.join("\n") : null,
        status: mapStatus(poStatus),
        backendAssigned: backendAssignedCol >= 0 ? mapAssigned(row[backendAssignedCol] ?? "") : null,
        backendStatus: backendStatusCol >= 0 ? mapTrackStatus(row[backendStatusCol] ?? "") : null,
        frontendAssigned: frontendAssignedCol >= 0 ? mapAssigned(row[frontendAssignedCol] ?? "") : null,
        frontendStatus: frontendStatusCol >= 0 ? mapTrackStatus(row[frontendStatusCol] ?? "") : null,
      });
      taskCount += 1;
      continue;
    }

    ensureSection(description);
  }

  const live = sections.filter((section) => section.tasks.length > 0 || !/^system modules\b/i.test(section.title));
  const withTasks = live.filter((section) => section.tasks.length > 0);
  if (withTasks.length === 0) {
    throw new ValidationError([{ field: "csv", message: "No checklist items with a PO Status were found in the CSV." }]);
  }

  return { sections: withTasks, taskCount };
}
