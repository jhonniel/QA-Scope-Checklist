/**
 * Outbound e-mail copy — plain text + HTML for Resend.
 * Keep subjects short; bodies stay framework-free (inline styles only).
 */

import type { ActivityAction } from "@scope/contracts";

export interface RenderedMail {
  subject: string;
  text: string;
  html: string;
}

const BRAND = "Scope Checklist";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function layout(options: { title: string; preheader: string; bodyHtml: string; footerNote?: string }): string {
  const footer = options.footerNote ?? `You received this from ${BRAND}. Replies to this address are not monitored.`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(options.title)}</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#18181b;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(options.preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f4f5;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #e4e4e7;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="padding:20px 24px;background:#18181b;color:#fafafa;font-size:16px;font-weight:600;letter-spacing:0.02em;">
              ${escapeHtml(BRAND)}
            </td>
          </tr>
          <tr>
            <td style="padding:28px 24px 8px;font-size:15px;line-height:1.55;">
              ${options.bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:16px 24px 24px;font-size:12px;line-height:1.45;color:#71717a;">
              ${escapeHtml(footer)}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function cta(href: string, label: string): string {
  return `<p style="margin:24px 0 8px;">
  <a href="${escapeHtml(href)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 18px;border-radius:8px;">${escapeHtml(label)}</a>
</p>
<p style="margin:0 0 16px;font-size:12px;color:#71717a;word-break:break-all;">Or open this link:<br /><a href="${escapeHtml(href)}" style="color:#4f46e5;">${escapeHtml(href)}</a></p>`;
}

export function passwordResetMail(input: { name: string; link: string; expiresMinutes: number }): RenderedMail {
  const subject = `Reset your ${BRAND} password`;
  const text = `Hi ${input.name},

Use the link below to choose a new password. It expires in ${input.expiresMinutes} minutes.

${input.link}

If you did not request this, you can ignore this message.

— ${BRAND}`;
  const html = layout({
    title: subject,
    preheader: `Reset link expires in ${input.expiresMinutes} minutes.`,
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(input.name)},</p>
      <p style="margin:0 0 12px;">We received a request to reset your password. Use the button below to choose a new one. This link expires in <strong>${input.expiresMinutes} minutes</strong>.</p>
      ${cta(input.link, "Reset password")}
      <p style="margin:0;">If you did not request this, you can ignore this message — your password stays the same.</p>
    `,
  });
  return { subject, text, html };
}

export function projectInviteMail(input: {
  inviteeEmail: string;
  inviterName: string;
  projectName: string;
  role: string;
  link: string;
}): RenderedMail {
  const subject = `${input.inviterName} invited you to “${input.projectName}” on ${BRAND}`;
  const text = `${input.inviterName} invited you to collaborate on the project “${input.projectName}” as ${input.role}.

Open the link below to accept. If you do not have an account yet, register with ${input.inviteeEmail} first — an administrator must approve new accounts before you can sign in.

${input.link}

If you were not expecting this, you can ignore this message.

— ${BRAND}`;
  const html = layout({
    title: subject,
    preheader: `${input.inviterName} invited you to ${input.projectName}.`,
    bodyHtml: `
      <p style="margin:0 0 12px;"><strong>${escapeHtml(input.inviterName)}</strong> invited you to collaborate on <strong>${escapeHtml(input.projectName)}</strong> as <strong>${escapeHtml(input.role)}</strong>.</p>
      <p style="margin:0 0 12px;">Accept with the button below. If you do not have an account yet, register with <strong>${escapeHtml(input.inviteeEmail)}</strong> first — an administrator must approve new accounts before you can sign in.</p>
      ${cta(input.link, "View invitation")}
      <p style="margin:0;">If you were not expecting this, you can ignore this message.</p>
    `,
  });
  return { subject, text, html };
}

/** Short labels for activity e-mail subjects and bodies. */
export const ACTIVITY_ACTION_LABEL: Record<ActivityAction, string> = {
  "project.created": "created the project",
  "project.updated": "updated the project",
  "project.status_changed": "changed the project status",
  "project.deleted": "deleted the project",
  "project.restored": "restored the project",
  "project.share_updated": "updated public sharing",
  "project.ownership_transferred": "transferred project ownership",
  "section.created": "added a scope",
  "section.updated": "updated a scope",
  "section.deleted": "deleted a scope",
  "section.completed": "completed a scope",
  "section.note_added": "added a note",
  "section.link_added": "added a link",
  "section.reference_deleted": "removed a note or link",
  "phase.created": "added a phase",
  "phase.updated": "updated a phase",
  "phase.deleted": "deleted a phase",
  "task.created": "created a task",
  "task.updated": "updated a task",
  "task.checked": "checked a task",
  "task.unchecked": "unchecked a task",
  "task.status_changed": "changed a task remark",
  "task.deleted": "deleted a task",
  "task.assigned": "assigned a task",
  "task.attachment_added": "added a file to a task",
  "task.attachment_deleted": "removed a file from a task",
  "comment.added": "commented on a task",
  "member.invited": "invited a member",
  "member.joined": "joined the project",
  "member.removed": "removed a member",
  "member.left": "left the project",
  "member.role_changed": "changed a member role",
  "member.invitation_declined": "declined an invitation",
  "member.invitation_revoked": "revoked an invitation",
  "export.generated": "exported the checklist",
};

export function activityNotificationMail(input: {
  actorName: string;
  projectName: string;
  action: ActivityAction;
  subject: string;
  projectUrl: string;
}): RenderedMail {
  const verb = ACTIVITY_ACTION_LABEL[input.action] ?? input.action;
  const mailSubject = `${input.projectName}: ${input.actorName} ${verb}`;
  const text = `${input.actorName} ${verb} in “${input.projectName}”.

${input.subject}

Open the project:
${input.projectUrl}

— ${BRAND}`;
  const html = layout({
    title: mailSubject,
    preheader: `${input.actorName} ${verb}: ${input.subject}`,
    bodyHtml: `
      <p style="margin:0 0 12px;"><strong>${escapeHtml(input.actorName)}</strong> ${escapeHtml(verb)} in <strong>${escapeHtml(input.projectName)}</strong>.</p>
      <p style="margin:0 0 12px;padding:12px 14px;background:#f4f4f5;border-radius:8px;font-size:14px;">${escapeHtml(input.subject)}</p>
      ${cta(input.projectUrl, "Open project")}
    `,
  });
  return { subject: mailSubject.slice(0, 200), text, html };
}
