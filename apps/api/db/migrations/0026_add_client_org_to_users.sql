-- Client identity for signed-in members (Name is users.name).
-- Copied onto tasks when the member ticks Client, same fields as public guests.

ALTER TABLE users ADD COLUMN agency VARCHAR(160) NULL;
ALTER TABLE users ADD COLUMN office VARCHAR(160) NULL;
ALTER TABLE users ADD COLUMN special_designation VARCHAR(160) NULL;
