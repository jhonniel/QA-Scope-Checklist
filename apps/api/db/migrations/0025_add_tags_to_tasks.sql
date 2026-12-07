-- Optional labels on a task (e.g. MODULE PAGE), shown under the Dev/Client checks.

ALTER TABLE tasks ADD COLUMN tags {{JSON}} NULL;
