# Agent handoff (current)

Short current-state brief for the next agent. No secrets.

## Status

Idle — local `npm run dev` running (api :4000, web :5173)

## Last updated

2026-12-08

## Where we left off

Local stack is up. Undeployed work still in the tree: export chart colours + custom remarks on pie, Developer system role, admin project activity access, favicon.

## Do next / Continue from here

- Ship when asked: API + web build/deploy.
- Confirm Resend domain `iscope.com` / `noreply@iscope.com` is verified.
- Rotate the Resend key (it was pasted in chat).
- Do not `db:fresh`.

## Blockers / errors

_None._

## Last issue fixed

Custom remarks show on the export progress chart (label + colour), not only built-in statuses.

## Key context

| Item | Value |
|------|--------|
| Chart colours | `CreateExportInput.chartColors` + ExportPreviewSheet pickers |
| Roles | `admin` \| `developer` \| `user` |
| PM2 | `qa-scope-api` in `laradock-workspace-1` |

## Session scratch

_None._

## Recent handoff history

- 2026-12-07: Export chart colour pickers.
- 2026-12-07: System role Developer.
- 2026-12-07: Admins can read every project's activity log (local).
- 2026-12-07: Favicon added locally.
- 2026-12-07: Task activity log Postgres JSONB LIKE fix deployed.
