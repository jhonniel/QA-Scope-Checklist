-- Link activity rows to a task so the task sheet can list its own history.

ALTER TABLE activity_logs ADD COLUMN task_uuid CHAR(36) NULL;

CREATE INDEX activity_logs_task_uuid_idx ON activity_logs (task_uuid);
