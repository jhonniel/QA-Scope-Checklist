import type { CreateExportInput, ExportTemplate, UserSummary } from "@scope/contracts";
import type { Database } from "../../db/database.ts";
import { ValidationError } from "../errors.ts";
import { buildChecklistDocument, countItems, documentFileName } from "../export/document.ts";
import type { DocumentGenerator, GeneratedFile } from "../export/DocumentGenerator.ts";
import { parseTemplateDefinition } from "../export/template.ts";
import { toExportTemplate, toPhase, toSection, toSectionReference, toTask, type Actor } from "../models.ts";
import { repositories } from "../repositories/index.ts";
import type { ProjectService } from "./ProjectService.ts";

export interface ExportServiceOptions {
  /** IANA zone used when the client does not send one. */
  defaultTimeZone: string;
}

export interface ExportResult {
  file: GeneratedFile;
  fileName: string;
  template: ExportTemplate;
  sectionCount: number;
  taskCount: number;
}

/**
 * Orchestrates one export: authorizes, loads the checklist, resolves the
 * template, hands a `ChecklistDocument` to the generator and records the
 * export in the activity log. Rendering details live in `domain/export`.
 */
export class ExportService {
  constructor(
    private readonly db: Database,
    private readonly projects: ProjectService,
    private readonly generator: DocumentGenerator,
    private readonly options: ExportServiceOptions,
  ) {}

  async listTemplates(): Promise<ExportTemplate[]> {
    const repos = repositories(this.db);
    await repos.exportTemplates.ensureDefault();
    return (await repos.exportTemplates.listAll()).map(toExportTemplate);
  }

  /** Any member (viewers included) may export — it is a read of the checklist. */
  async export(actor: Actor, generatedBy: UserSummary, projectUuid: string, input: CreateExportInput): Promise<ExportResult> {
    const { project: row } = await this.projects.requireViewable(actor, projectUuid);
    const repos = repositories(this.db);

    let templateRow = input.templateUuid ? await repos.exportTemplates.findByUuid(input.templateUuid) : await repos.exportTemplates.findDefault();
    if (!templateRow && !input.templateUuid) templateRow = await repos.exportTemplates.ensureDefault();
    if (!templateRow) {
      throw new ValidationError([{ field: "templateUuid", message: "That document template does not exist." }]);
    }

    const [project, sectionRows, phases, tasks] = await Promise.all([
      this.projects.hydrate([row]).then((list) => list[0]),
      repos.sections.listByProject(row.id),
      repos.phases.listByProject(row.id).then((rows) => rows.map(toPhase)),
      repos.tasks.listByProject(row.id).then((rows) => rows.map((task) => toTask(task))),
    ]);
    const refs = await repos.references.listBySectionIds(sectionRows.map((s) => s.id));
    const refsBySection = new Map<string, ReturnType<typeof toSectionReference>[]>();
    for (const ref of refs) {
      const list = refsBySection.get(ref.section_uuid) ?? [];
      list.push(toSectionReference(ref));
      refsBySection.set(ref.section_uuid, list);
    }
    const allSections = sectionRows.map((s) => ({ ...toSection(s), references: refsBySection.get(s.uuid) ?? [] }));

    let sections = allSections;
    if (input.sectionUuids) {
      const wanted = new Set(input.sectionUuids);
      const known = new Set(allSections.map((s) => s.uuid));
      for (const uuid of wanted) {
        if (!known.has(uuid)) throw new ValidationError([{ field: "sectionUuids", message: "One of the selected scopes or revisions no longer exists. Refresh and try again." }]);
      }
      sections = allSections.filter((s) => wanted.has(s.uuid));
    }
    if (sections.length === 0) throw new ValidationError([{ field: "sectionUuids", message: "Select at least one scope or revision to include." }]);

    const timeZone = resolveTimeZone(input.timeZone, this.options.defaultTimeZone);
    const doc = buildChecklistDocument({
      project,
      sections,
      phases,
      tasks,
      options: {
        includeDescriptions: input.includeDescriptions ?? true,
        includeCheckDetails: input.includeCheckDetails ?? true,
        includeChart: input.includeChart ?? true,
        timeZone,
      },
      generatedBy,
    });

    const template = toExportTemplate(templateRow);
    const definition = parseTemplateDefinition(templateRow.definition);
    for (const remark of await repos.customRemarks.listLive()) {
      definition.statusLabels[remark.code] = remark.label;
      definition.chart.colors[remark.code] = remark.color.replace(/^#/, "").toUpperCase();
      definition.statusColors[remark.code] = { fill: "EDEDF0", text: remark.color.replace(/^#/, "").toUpperCase() };
    }
    if (input.chartColors) {
      for (const [code, hex] of Object.entries(input.chartColors)) {
        definition.chart.colors[code] = hex.replace(/^#/, "").toUpperCase();
      }
    }
    const file = await this.generator.generate(doc, definition);
    const fileName = documentFileName(doc, file.extension);
    const taskCount = countItems(doc);

    await repos.activity.record({
      projectId: row.id,
      actorId: actor.id,
      action: "export.generated",
      subject: fileName,
      meta: { template: template.name, sections: sections.length, tasks: taskCount, partial: sections.length !== allSections.length },
    });

    return { file, fileName, template, sectionCount: sections.length, taskCount };
  }
}

/** Accepts any zone ICU knows; anything else is a 422 on `timeZone`. */
function resolveTimeZone(requested: string | undefined, fallback: string): string {
  if (!requested) return fallback;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: requested });
    return requested;
  } catch {
    throw new ValidationError([{ field: "timeZone", message: "Unknown time zone." }]);
  }
}
