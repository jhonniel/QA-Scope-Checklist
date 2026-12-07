# Agent handoff (current)

Short current-state brief for the next agent. No secrets.

## Status

Idle — HTML mail templates + activity notify; still not committed/deployed

## Last updated

2026-12-07

## Where we left off

Resend sends HTML templates for password reset and project invites. Every activity log entry also e-mails other project members (actor excluded), after commit. From address: `Scope Checklist <noreply@iscope.com>`. Activity fan-out is off under `NODE_ENV=test` (`MAIL_ACTIVITY_NOTIFICATIONS`).

## Do next / Continue from here

- Verify `noreply@iscope.com` (or domain) in Resend; put key + `MAIL_FROM` on iscope `api.env`.
- Ship when asked: commit/push (no secrets), migrate, build, pm2 restart.
- Do not `db:fresh`. Rotate Resend key if it was pasted in chat.

## Blockers / errors

_None._

## Last issue fixed

Invite / forgot-password HTML templates + activity notification e-mails via Resend noreply.

## Key context

| Item | Value |
|------|--------|
| Templates | `apps/api/src/domain/mail/templates.ts` |
| Activity mail | `ActivityMailNotifier` + `runAfterCommit` |
| From | `MAIL_FROM=Scope Checklist <noreply@iscope.com>` |
| Toggle | `MAIL_ACTIVITY_NOTIFICATIONS` |

## Session scratch

_None._

## Recent handoff history

- 2026-12-07: HTML mail templates + activity notifications.
- 2026-12-07: Resend outbound mail.
- 2026-12-07: Module Page reuse across tasks in a project.
