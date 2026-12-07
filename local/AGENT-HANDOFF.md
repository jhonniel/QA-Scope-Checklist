# Agent handoff (current)

Short current-state brief for the next agent. No secrets.

## Status

In progress — favicon added locally, not deployed

## Last updated

2026-12-07

## Where we left off

Browser tab icon matches the sidebar mark (indigo rounded square + white check). Files: `apps/web/public/favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`, linked from `apps/web/index.html`. Needs a web build + deploy before production shows it.

## Do next / Continue from here

- Ship favicon when asked (web build; API restart not required).
- Confirm Resend domain `iscope.com` / `noreply@iscope.com` is verified.
- Rotate the Resend key (it was pasted in chat).
- Do not `db:fresh`.

## Blockers / errors

_None._

## Last issue fixed

Task activity GET 500 on Postgres: coerce JSONB `meta` via `CONCAT('', a.meta)` before `LIKE`. Favicon added after that (not deployed).

## Key context

| Item | Value |
|------|--------|
| Fix | `apps/api/src/domain/repositories/ActivityRepository.ts` `listForTask` |
| Commit | `163f6ee` |
| PM2 | `qa-scope-api` in `laradock-workspace-1`; CLI `/home/laradock/.nvm/versions/node/v22.3.0/bin/pm2`; `PM2_HOME=/root/.pm2` |
| Host path | `/home/QA-Scope-Checklist` (= container `/var/www/QA-Scope-Checklist`) |

## Session scratch

_None._

## Recent handoff history

- 2026-12-07: Favicon (sidebar check mark) added locally.
- 2026-12-07: Task activity log Postgres JSONB LIKE fix deployed.
- 2026-12-07: HTML mail templates + activity notifications.
- 2026-12-07: Resend outbound mail.
- 2026-12-07: Module Page reuse across tasks in a project.
