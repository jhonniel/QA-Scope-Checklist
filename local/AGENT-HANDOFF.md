# Agent handoff (current)

Short current-state brief for the next agent. No secrets.

## Status

Idle — public share Sign in hidden locally; not deployed

## Last updated

2026-12-01

## Where we left off

Removed the Sign in link from `PublicSharePage` header (guests on `/s/:token` no longer see it). Local only — needs commit/push + iscope build/restart. Project name 500 already live on iscope (migration 0017).

## Do next / Continue from here

- When shipping: commit/push, then iscope `git pull` + `npm run build` + `pm2 restart qa-scope-api`.
- Do not `db:fresh`.

## Blockers / errors

_None._

## Last issue fixed

Public share header showed Sign in — removed it for guest view.

## Key context

| Item | Value |
|------|--------|
| Stack | React 19 + Vite web, Express 5 API, npm workspaces |
| Auth | `AUTH_PROVIDER=session` (Clerk opt-in only) |
| Dev | `npm run dev` → API `:4000/api`, web `:5173` |
| Prod | iscope.poolreno.com (alias qac.poolreno.com) + PostgreSQL |
| Public IDs | `uuid` only |
| Section notes | `section_references`; create may send `reference` |

### Local seed logins (password for all)

| Name | Email | Role |
|------|-------|------|
| Maya Santos | `maya@infosoft.ph` | admin |
| Daniel Reyes | `daniel@infosoft.ph` | user |
| Priya Nair | `priya@infosoft.ph` | user |
| Jonas Lim | `jonas@infosoft.ph` | viewer on portal |

## Session scratch

- iscope: `/home/QA-Scope-Checklist` = container `/var/www/QA-Scope-Checklist`; PM2 `qa-scope-api`.
- Project name: `PROJECT_NAME_MAX_LENGTH=500`, migration `0017_widen_project_name.sql`.

## Recent handoff history

- 2026-12-01: Public share — hide Sign in button.
- 2026-12-01: iscope project name 160 — rebuilt + restarted; migration 0017 applied.
- 2026-12-01: Public share progress pie charts (scope + revision) via `ProgressChartPreview`.
- 2026-12-01: Public share empty — no `public_visible` scopes; fixed CRMS on iscope; auto-publish on enable locally.
- 2026-12-01: Export 503 on iscope — empty `export_templates`; seeded Default; ensureDefault coded locally.
- 2026-12-01: Project name max raised to 500; migration 0017.
- 2026-11-17: iscope old UI — pulled, rebuilt dist, PM2 restart.
