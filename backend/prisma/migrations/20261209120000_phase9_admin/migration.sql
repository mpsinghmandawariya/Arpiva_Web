-- Phase 9: Admin Panel, Complaints, System Settings & Audit Metadata

ALTER TYPE "VerificationStatus" ADD VALUE IF NOT EXISTS 'MORE_INFO_REQUIRED';

DO $$ BEGIN
  CREATE TYPE "ComplaintStatus" AS ENUM (
    'OPEN',
    'UNDER_REVIEW',
    'IN_PROGRESS',
    'RESOLVED',
    'CLOSED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "suspension_reason" TEXT,
  ADD COLUMN IF NOT EXISTS "suspended_at" TIMESTAMP(3);

ALTER TABLE "ngos"
  ADD COLUMN IF NOT EXISTS "info_request_reason" TEXT;

ALTER TABLE "audit_logs"
  ADD COLUMN IF NOT EXISTS "actor_role" "UserRole",
  ADD COLUMN IF NOT EXISTS "before_state" JSONB,
  ADD COLUMN IF NOT EXISTS "after_state" JSONB;

CREATE INDEX IF NOT EXISTS "audit_logs_created_at_idx" ON "audit_logs"("created_at");

CREATE TABLE IF NOT EXISTS "complaints" (
  "id" UUID NOT NULL,
  "complaint_code" TEXT NOT NULL,
  "user_id" UUID NOT NULL,
  "assigned_admin_id" UUID,
  "donation_id" UUID,
  "category" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "attachment_path" TEXT,
  "status" "ComplaintStatus" NOT NULL DEFAULT 'OPEN',
  "internal_notes" TEXT,
  "resolution_notes" TEXT,
  "resolved_at" TIMESTAMP(3),
  "closed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "complaints_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "complaints_complaint_code_key" ON "complaints"("complaint_code");
CREATE INDEX IF NOT EXISTS "complaints_status_category_created_at_idx" ON "complaints"("status", "category", "created_at");
CREATE INDEX IF NOT EXISTS "complaints_user_id_idx" ON "complaints"("user_id");

ALTER TABLE "complaints"
  ADD CONSTRAINT "complaints_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "complaints"
  ADD CONSTRAINT "complaints_assigned_admin_id_fkey"
  FOREIGN KEY ("assigned_admin_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "complaints"
  ADD CONSTRAINT "complaints_donation_id_fkey"
  FOREIGN KEY ("donation_id") REFERENCES "donations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "system_settings" (
  "id" UUID NOT NULL,
  "key" TEXT NOT NULL DEFAULT 'default',
  "allowed_upload_types" TEXT[] NOT NULL DEFAULT ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']::TEXT[],
  "max_upload_size_mb" INTEGER NOT NULL DEFAULT 5,
  "min_money_donation_inr" INTEGER NOT NULL DEFAULT 100,
  "max_money_donation_inr" INTEGER NOT NULL DEFAULT 100000,
  "maintenance_mode" BOOLEAN NOT NULL DEFAULT false,
  "updated_by" UUID,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "system_settings_key_key" ON "system_settings"("key");
