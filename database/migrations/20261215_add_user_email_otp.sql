-- Migrasi idempoten: menambahkan kolom email pemulihan & OTP reset password di tabel users.
-- Aman dijalankan berulang kali di Supabase SQL Editor tanpa menghapus data pengguna yang sudah ada.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email VARCHAR(160),
  ADD COLUMN IF NOT EXISTS reset_otp_hash TEXT,
  ADD COLUMN IF NOT EXISTS reset_otp_expires_at TIMESTAMPTZ;

DO $$ BEGIN
  ALTER TABLE users
    ADD CONSTRAINT chk_users_email_format
    CHECK (email IS NULL OR email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower
  ON users (LOWER(email))
  WHERE email IS NOT NULL;

UPDATE users
SET email = 'egi@royalstore.id'
WHERE id > 0 AND email IS NULL;
