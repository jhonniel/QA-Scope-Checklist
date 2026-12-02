-- Administrators may add custom "Remarks" options beyond the built-in TaskStatus
-- list. Codes are stored on tasks.status (widened to fit `c_…` slugs).

CREATE TABLE custom_task_remarks (
  id          {{PK}},
  uuid        CHAR(36)     NOT NULL,
  code        VARCHAR(64)  NOT NULL,
  label       VARCHAR(80)  NOT NULL,
  color       VARCHAR(7)   NOT NULL DEFAULT '#5b5b64',
  position    INT          NOT NULL DEFAULT 0,
  created_at  DATETIME     NOT NULL,
  updated_at  DATETIME     NOT NULL,
  deleted_at  DATETIME     NULL
){{ENGINE}};

CREATE UNIQUE INDEX custom_task_remarks_uuid_unique ON custom_task_remarks (uuid);
CREATE UNIQUE INDEX custom_task_remarks_code_unique ON custom_task_remarks (code);
CREATE INDEX custom_task_remarks_live_pos_idx ON custom_task_remarks (deleted_at, position, id);

{{WIDEN_TASK_STATUS}};
