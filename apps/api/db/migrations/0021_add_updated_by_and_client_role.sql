-- Last content editor stamps + document that project_members.role may be `client`.

ALTER TABLE projects ADD COLUMN updated_by {{FK}} NULL;
ALTER TABLE tasks ADD COLUMN updated_by {{FK}} NULL;

CREATE INDEX projects_updated_by_idx ON projects (updated_by);
CREATE INDEX tasks_updated_by_idx ON tasks (updated_by);
