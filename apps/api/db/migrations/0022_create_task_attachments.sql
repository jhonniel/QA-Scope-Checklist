-- Image / video attachments on tasks, plus in-progress chunked upload sessions.

CREATE TABLE task_attachments (
  id            {{PK}},
  uuid          CHAR(36)      NOT NULL,
  task_id       {{FK}}        NOT NULL,
  project_id    {{FK}}        NOT NULL,
  uploaded_by   {{FK}}        NOT NULL,
  kind          VARCHAR(10)   NOT NULL,
  file_name     VARCHAR(255)  NOT NULL,
  content_type  VARCHAR(120)  NOT NULL,
  size_bytes    {{FK}}        NOT NULL,
  storage_key   VARCHAR(500)  NOT NULL,
  position      INT           NOT NULL DEFAULT 0,
  created_at    DATETIME      NOT NULL,
  deleted_at    DATETIME      NULL,
  CONSTRAINT task_attachments_task_fk    FOREIGN KEY (task_id)     REFERENCES tasks (id) ON DELETE CASCADE,
  CONSTRAINT task_attachments_project_fk FOREIGN KEY (project_id)  REFERENCES projects (id) ON DELETE CASCADE,
  CONSTRAINT task_attachments_user_fk    FOREIGN KEY (uploaded_by) REFERENCES users (id)
){{ENGINE}};

CREATE UNIQUE INDEX task_attachments_uuid_unique ON task_attachments (uuid);
CREATE INDEX task_attachments_task_idx ON task_attachments (task_id, position, id);

CREATE TABLE task_upload_sessions (
  id             {{PK}},
  uuid           CHAR(36)      NOT NULL,
  task_id        {{FK}}        NOT NULL,
  project_id     {{FK}}        NOT NULL,
  uploaded_by    {{FK}}        NOT NULL,
  file_name      VARCHAR(255)  NOT NULL,
  content_type   VARCHAR(120)  NOT NULL,
  kind           VARCHAR(10)   NOT NULL,
  size_bytes     {{FK}}        NOT NULL,
  chunk_size     INT           NOT NULL,
  chunk_count    INT           NOT NULL,
  received_mask  TEXT          NOT NULL,
  temp_key       VARCHAR(500)  NOT NULL,
  created_at     DATETIME      NOT NULL,
  expires_at     DATETIME      NOT NULL,
  completed_at   DATETIME      NULL,
  CONSTRAINT task_upload_sessions_task_fk    FOREIGN KEY (task_id)     REFERENCES tasks (id) ON DELETE CASCADE,
  CONSTRAINT task_upload_sessions_project_fk FOREIGN KEY (project_id)  REFERENCES projects (id) ON DELETE CASCADE,
  CONSTRAINT task_upload_sessions_user_fk    FOREIGN KEY (uploaded_by) REFERENCES users (id)
){{ENGINE}};

CREATE UNIQUE INDEX task_upload_sessions_uuid_unique ON task_upload_sessions (uuid);
CREATE INDEX task_upload_sessions_task_idx ON task_upload_sessions (task_id, created_at);
