# Agent handoff (current)

Short current-state brief for the next agent. No secrets.

## Status

Idle — Backend/Frontend track + CSV import done locally; not committed/deployed

## Last updated

2026-12-02

## Where we left off

Tasks have an internal **Backend / Frontend** track (assigned + status), members-only — stripped on public share. Statuses: Pending, Done, In Development, For QA, ONHOLD, Backlog. Assigned is free text and/or a project member. Migration `0019_add_task_backend_frontend_track.sql`. CSV import reads Backend Assigned/Status + Frontend Assigned/Status. UI: task detail “Backend & Frontend” editors; list row shows BE/FE chips when signed in. Also still local: CSV project import + custom remarks (0018). Typecheck + import/share/checklist tests pass.

## Do next / Continue from here

- When shipping: commit/push, iscope `git pull` + `npm run build` + `pm2 restart qa-scope-api` (migrations 0018–0019 on boot).
- Do not `db:fresh`.

## Blockers / errors

_None._

## Last issue fixed

Backend/Frontend Assigned + Status on tasks (user-only, not public); CSV maps those columns; statuses match PO chips.

## Key context

| Item | Value |
|------|--------|
| Stack | React 19 + Vite web, Express 5 API, npm workspaces |
| Auth | `AUTH_PROVIDER=session` (Clerk opt-in only) |
| Dev | `npm run dev` → API `:4000/api`, web `:5173` |
| Prod | iscope.poolreno.com + PostgreSQL |
| Public IDs | `uuid` only |

### Local seed logins (password for all)

| Name | Email | Role |
|------|-------|------|
| Maya Santos | `maya@infosoft.ph` | admin |
| Daniel Reyes | `daniel@infosoft.ph` | user |
| Priya Nair | `priya@infosoft.ph` | user |
| Jonas Lim | `jonas@infosoft.ph` | viewer on portal |

## Session scratch

- Track: `Task.backend` / `Task.frontend` (`TaskTrackSide`), `TRACK_SIDE_STATUSES`, migration 0019.
- CSV import + custom remarks may still be unshipped with this.

## Recent handoff history

- 2026-12-02: Backend/Frontend track on tasks (0019); members-only; CSV + UI.
- 2026-12-02: PO checklist CSV → project import (API + New project From CSV UI).
- 2026-12-02: Admin-only custom Remarks (migration 0018 + admin tab).
- 2026-12-01: Public share — hide Sign in on iscope after rebuild.
