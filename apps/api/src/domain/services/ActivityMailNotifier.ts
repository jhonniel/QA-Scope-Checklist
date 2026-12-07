import type { ActivityAction } from "@scope/contracts";
import type { Database } from "../../db/database.ts";
import { runAfterCommit } from "../../db/afterCommit.ts";
import { activityNotificationMail } from "../mail/templates.ts";
import { repositories } from "../repositories/index.ts";
import type { MailService } from "./MailService.ts";

export interface ActivityMailNotifierOptions {
  mail: MailService;
  appUrl: string;
  /** When false, activity rows are stored but no notification e-mails are sent. */
  enabled: boolean;
  log?: (message: string, error?: unknown) => void;
}

/**
 * E-mails every project member (except the actor) after an activity row is
 * recorded. Delivery is deferred until the surrounding transaction commits.
 */
export class ActivityMailNotifier {
  constructor(
    private readonly db: Database,
    private readonly options: ActivityMailNotifierOptions,
  ) {}

  schedule(input: { projectId: number; actorId: number; action: ActivityAction; subject: string }): void {
    if (!this.options.enabled) return;
    const snapshot = { ...input };
    runAfterCommit(() => this.deliver(snapshot));
  }

  private async deliver(input: { projectId: number; actorId: number; action: ActivityAction; subject: string }): Promise<void> {
    const log = this.options.log ?? console.error;
    try {
      const repos = repositories(this.db);
      const project = await repos.projects.findById(input.projectId);
      if (!project || project.deleted_at) return;
      const actor = await repos.users.findById(input.actorId);
      const members = await repos.projects.membersFor([input.projectId]);
      const recipients = members.filter((m) => m.user_id !== input.actorId && Boolean(m.u_email));
      if (recipients.length === 0) return;

      const projectUrl = `${this.options.appUrl.replace(/\/$/, "")}/projects/${project.uuid}`;
      const rendered = activityNotificationMail({
        actorName: actor?.name?.trim() || "Someone",
        projectName: project.name,
        action: input.action,
        subject: input.subject,
        projectUrl,
      });

      await Promise.all(
        recipients.map((member) =>
          this.options.mail
            .send({
              to: member.u_email,
              subject: rendered.subject,
              text: rendered.text,
              html: rendered.html,
            })
            .catch((error) => log(`[mail] activity notify failed for ${member.u_email}`, error)),
        ),
      );
    } catch (error) {
      log("[mail] activity notify failed", error);
    }
  }
}
