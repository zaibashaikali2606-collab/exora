-- Safe, idempotent migration to allow STUDENT, TEACHER, and ADMIN roles in users.
-- Existing rows are preserved and no unrelated tables are modified.
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('STUDENT', 'TEACHER', 'ADMIN'));
