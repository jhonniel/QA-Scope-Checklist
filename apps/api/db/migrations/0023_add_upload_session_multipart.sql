-- Multipart upload metadata for DigitalOcean Spaces (S3) chunked uploads.

ALTER TABLE task_upload_sessions ADD COLUMN multipart_upload_id VARCHAR(255) NULL;
ALTER TABLE task_upload_sessions ADD COLUMN part_etags TEXT NULL;
