-- Internal Backend / Frontend track on each task (signed-in members only; stripped on public share).
-- Assigned may be free text and/or a linked project member.

ALTER TABLE tasks ADD COLUMN backend_assigned VARCHAR(120) NULL;
ALTER TABLE tasks ADD COLUMN backend_assignee_id {{FK}} NULL;
ALTER TABLE tasks ADD COLUMN backend_status VARCHAR(32) NULL;
ALTER TABLE tasks ADD COLUMN frontend_assigned VARCHAR(120) NULL;
ALTER TABLE tasks ADD COLUMN frontend_assignee_id {{FK}} NULL;
ALTER TABLE tasks ADD COLUMN frontend_status VARCHAR(32) NULL;

CREATE INDEX tasks_backend_assignee_idx ON tasks (backend_assignee_id);
CREATE INDEX tasks_frontend_assignee_idx ON tasks (frontend_assignee_id);
