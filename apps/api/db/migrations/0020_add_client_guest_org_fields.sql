-- Extra identity captured when a public guest ticks Client (Name already exists).

ALTER TABLE tasks ADD COLUMN client_checked_guest_agency VARCHAR(160) NULL;
ALTER TABLE tasks ADD COLUMN client_checked_guest_office VARCHAR(160) NULL;
ALTER TABLE tasks ADD COLUMN client_checked_guest_designation VARCHAR(160) NULL;
