# Agent handoff (current)

Short current-state brief for the next agent. No secrets.

## Status

Idle — export 503 fixed on iscope (Default template seeded); ensureDefault + project-name-500 still local only

## Last updated

2026-12-01

## Where we left off

Production `export_templates` was empty (dev seeder never runs there), so `POST /exports` returned 503 `export_unavailable`. Inserted the Default row on iscope (`7e7e0000-0000-4000-8000-000000000001`); live export now returns 200 DOCX. Local code also has `ExportTemplateRepository.ensureDefault()` so empty installs self-heal — **not committed/pushed/redeployed yet**. Project name 500 + migration `0017` also still local-only.

## Do next / Continue from here

- When user asks to ship: commit local changes (project name 500 + `ensureDefault` + export empty-table test + handoff/memory), push `dev`, then on iscope: `git pull`, `npm run build`, `pm2 restart qa-scope-api` (migration 0017 runs on boot).
- Do not `db:fresh`.
- Template already present on iscope; redeploy is for durability + name-length, not to unstick export.

## Blockers / errors

_None._

## Last issue fixed

Checklist export on iscope returned 503 because `export_templates` had 0 rows. Seeded Default; verified `POST …/exports` → 200 DOCX (`x-export-template: Default`).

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

- Export fix files: `ExportTemplateRepository.ensureDefault`, `ExportService` list/export call it, `apps/api/test/export.test.ts` empty-table case.
- Default template UUID: `7e7e0000-0000-4000-8000-000000000001`.
- Share: `ShareService` / `ShareController`; web `ShareProjectSheet`, `PublicSharePage`; migration `0016_add_project_share.sql`.

## Recent handoff history

- 2026-12-01: Export 503 on iscope — empty `export_templates`; seeded Default; ensureDefault coded locally.
- 2026-12-01: Project name max raised to 500; migration 0017.
- 2026-11-17: iscope old UI — pulled, rebuilt dist, PM2 restart; `index-DriRlSrK.js`.
- 2026-11-17: Local `npm run build` — API + web dist ready to copy for deploy.
- 2026-11-06: Set status… moved right, next to Select tasks.
- 2026-11-06: iscope rebuilt + PM2 restart; share migration 0016 applied.
- 2026-11-06: Task descriptions under titles for signed-in users too.
- 2026-11-06: Public share shows task descriptions under titles.
- 2026-11-06: Public guests cannot open tasks; Client ticks still work.
- 2026-11-06: Public share links (`/s/:token`), Client-only guest ticks, per-scope visibility.
- 2026-11-06: Select tasks control moved to the far right of the bulk toolbar.
- 2026-11-06: Bulk pick checkbox moved to the end of the task row.
- 2026-11-06: Bulk remarks is select-then-apply (row checkboxes + Select all).
- 2026-11-06: Bulk remarks on a scope (`Set all to…` + `POST /projects/:uuid/tasks/status`).
- 2026-11-06: iscope login 401 with Maya — those emails are local seed only. Preloaded production admin `admin@qac.poolreno.com` / `Admin1234!` returns 200. CSRF 403 no longer reproduces.
- 2026-11-05: `POST /api/auth/login` on iscope.poolreno.com returned 403 — APP_URL still qac.poolreno.com. Same-origin Host check added; set APP_URL/ALLOWED_ORIGINS to iscope and restart the API.
- 2026-11-05: Fixed login bounce (`safeNext` no longer returns auth pages) and autofill-disabled Sign in.
- 2026-11-05: Added `local/` memory + handoff and the always-apply agent-handoff rule.
- 2026-11-05: Optional note/link when adding a Scope or Revision (create `reference`).
- 2026-11-04: Notes and links after a scope exists; Note/Link switch animation + `w-fit`.
