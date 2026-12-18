-- PlayHub migration 0006: editable public profile biography.
ALTER TABLE profiles ADD COLUMN bio TEXT NOT NULL DEFAULT '';
