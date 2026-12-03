# Agent handoff (current)

Short current-state brief for the next agent. No secrets.

## Status

In progress — custom remark re-add after delete fixed locally; not committed/deployed

## Last updated

2026-12-03

## Where we left off

User could not add custom remark **Re-test** on iscope. Prod error: `duplicate key … custom_task_remarks_code_unique` for `c_re_test` — remark was soft-deleted earlier but code stayed unique. Fix: `TaskRemarkService.create` restores soft-deleted same code; live duplicate → ConflictError. Test added. Local only — needs commit/push + iscope build/restart.

## Do next / Continue from here

- Commit/push when asked, then iscope: `git pull` + `npm run build` + `pm2 restart` (`PM2_HOME=/root/.pm2`, pm2 at laradock nvm path).
- Do not `db:fresh`.

## Blockers / errors

_None locally._ Prod still broken until deploy.

## Last issue fixed

Re-adding deleted custom remark “Re-test” collided on soft-deleted `c_re_test` — restore path added.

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

- Soft-deleted remark codes still unique; create must restore or uniquify against all rows.

## Recent handoff history

- 2026-12-03: Fix re-add custom remark after soft-delete (`c_re_test`).
- 2026-12-02: Deployed CSV import + Backend/Frontend + remarks to iscope.
