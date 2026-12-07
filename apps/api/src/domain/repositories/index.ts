import type { Queryable } from "../../db/database.ts";
import { ActivityRepository } from "./ActivityRepository.ts";
import { AdminAuditRepository } from "./AdminAuditRepository.ts";
import { CommentRepository } from "./CommentRepository.ts";
import { CustomTaskRemarkRepository } from "./CustomTaskRemarkRepository.ts";
import { ErrorLogRepository, type ErrorLogInput } from "./ErrorLogRepository.ts";
import { ExportTemplateRepository } from "./ExportTemplateRepository.ts";
import { InvitationRepository } from "./InvitationRepository.ts";
import { PasswordResetRepository } from "./PasswordResetRepository.ts";
import { PhaseRepository } from "./PhaseRepository.ts";
import { ProjectRepository } from "./ProjectRepository.ts";
import { SectionReferenceRepository } from "./SectionReferenceRepository.ts";
import { SectionRepository } from "./SectionRepository.ts";
import { SessionRepository } from "./SessionRepository.ts";
import { StatsRepository } from "./StatsRepository.ts";
import { TaskAttachmentRepository } from "./TaskAttachmentRepository.ts";
import { TaskRepository } from "./TaskRepository.ts";
import { UserRepository } from "./UserRepository.ts";

export interface Repositories {
  users: UserRepository;
  sessions: SessionRepository;
  passwordResets: PasswordResetRepository;
  projects: ProjectRepository;
  phases: PhaseRepository;
  sections: SectionRepository;
  references: SectionReferenceRepository;
  tasks: TaskRepository;
  attachments: TaskAttachmentRepository;
  comments: CommentRepository;
  activity: ActivityRepository;
  invitations: InvitationRepository;
  exportTemplates: ExportTemplateRepository;
  customRemarks: CustomTaskRemarkRepository;
  adminAudit: AdminAuditRepository;
  errorLogs: ErrorLogRepository;
  stats: StatsRepository;
}

/** Bind every repository to one connection (or transaction). */
export function repositories(db: Queryable): Repositories {
  return {
    users: new UserRepository(db),
    sessions: new SessionRepository(db),
    passwordResets: new PasswordResetRepository(db),
    projects: new ProjectRepository(db),
    phases: new PhaseRepository(db),
    sections: new SectionRepository(db),
    references: new SectionReferenceRepository(db),
    tasks: new TaskRepository(db),
    attachments: new TaskAttachmentRepository(db),
    comments: new CommentRepository(db),
    activity: new ActivityRepository(db),
    invitations: new InvitationRepository(db),
    exportTemplates: new ExportTemplateRepository(db),
    customRemarks: new CustomTaskRemarkRepository(db),
    adminAudit: new AdminAuditRepository(db),
    errorLogs: new ErrorLogRepository(db),
    stats: new StatsRepository(db),
  };
}

export type { ErrorLogInput };
export {
  ActivityRepository,
  AdminAuditRepository,
  CommentRepository,
  CustomTaskRemarkRepository,
  ErrorLogRepository,
  ExportTemplateRepository,
  InvitationRepository,
  PasswordResetRepository,
  PhaseRepository,
  ProjectRepository,
  SectionReferenceRepository,
  SectionRepository,
  SessionRepository,
  StatsRepository,
  TaskAttachmentRepository,
  TaskRepository,
  UserRepository,
};
