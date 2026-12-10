-- Phase 6: Picker Management, Pickup Assignments, Delivery Evidence & In-App Notifications

-- Extend DonationStatus enum
ALTER TYPE "DonationStatus" ADD VALUE IF NOT EXISTS 'RECEIPT_CONFIRMED' AFTER 'DELIVERED';
ALTER TYPE "DonationStatus" ADD VALUE IF NOT EXISTS 'FAILED_PICKUP';

-- Create AssignmentStatus enum
DO $$ BEGIN
  CREATE TYPE "AssignmentStatus" AS ENUM (
    'ASSIGNED',
    'ACCEPTED',
    'ARRIVED_PICKUP',
    'PICKED_UP',
    'IN_TRANSIT',
    'ARRIVED_DELIVERY',
    'DELIVERED',
    'CANCELLED',
    'FAILED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Extend donation_status_events with audit history fields
ALTER TABLE "donation_status_events"
  ADD COLUMN IF NOT EXISTS "previous_status" "DonationStatus",
  ADD COLUMN IF NOT EXISTS "actor_role" "UserRole";

-- Create picker_profiles table
CREATE TABLE IF NOT EXISTS "picker_profiles" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "full_name" TEXT NOT NULL,
  "mobile" TEXT NOT NULL,
  "address_line" TEXT NOT NULL,
  "city" TEXT NOT NULL,
  "pincode" TEXT NOT NULL,
  "profile_image" TEXT,
  "is_available" BOOLEAN NOT NULL DEFAULT true,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "verification_status" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
  "rejection_reason" TEXT,
  "verified_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "picker_profiles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "picker_profiles_user_id_key" ON "picker_profiles"("user_id");
CREATE INDEX IF NOT EXISTS "picker_profiles_verification_status_is_active_is_available_idx"
  ON "picker_profiles"("verification_status", "is_active", "is_available");

ALTER TABLE "picker_profiles"
  ADD CONSTRAINT "picker_profiles_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Create picker_documents table
CREATE TABLE IF NOT EXISTS "picker_documents" (
  "id" UUID NOT NULL,
  "picker_id" UUID NOT NULL,
  "document_type" TEXT NOT NULL,
  "file_path" TEXT NOT NULL,
  "original_filename" TEXT NOT NULL,
  "mime_type" TEXT NOT NULL,
  "file_size" INTEGER NOT NULL,
  "verification_status" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
  "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "picker_documents_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "picker_documents_picker_id_idx" ON "picker_documents"("picker_id");

ALTER TABLE "picker_documents"
  ADD CONSTRAINT "picker_documents_picker_id_fkey"
  FOREIGN KEY ("picker_id") REFERENCES "picker_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Create donation_assignments table
CREATE TABLE IF NOT EXISTS "donation_assignments" (
  "id" UUID NOT NULL,
  "donation_id" UUID NOT NULL,
  "picker_id" UUID NOT NULL,
  "assigned_by" UUID NOT NULL,
  "status" "AssignmentStatus" NOT NULL DEFAULT 'ASSIGNED',
  "cancel_reason" TEXT,
  "notes" TEXT,
  "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "cancelled_at" TIMESTAMP(3),
  "completed_at" TIMESTAMP(3),
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "donation_assignments_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "donation_assignments_donation_id_status_idx"
  ON "donation_assignments"("donation_id", "status");
CREATE INDEX IF NOT EXISTS "donation_assignments_picker_id_status_idx"
  ON "donation_assignments"("picker_id", "status");

ALTER TABLE "donation_assignments"
  ADD CONSTRAINT "donation_assignments_donation_id_fkey"
  FOREIGN KEY ("donation_id") REFERENCES "donations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "donation_assignments"
  ADD CONSTRAINT "donation_assignments_picker_id_fkey"
  FOREIGN KEY ("picker_id") REFERENCES "picker_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "donation_assignments"
  ADD CONSTRAINT "donation_assignments_assigned_by_fkey"
  FOREIGN KEY ("assigned_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Create pickup_jobs table
CREATE TABLE IF NOT EXISTS "pickup_jobs" (
  "id" UUID NOT NULL,
  "assignment_id" UUID NOT NULL,
  "confirmed_at" TIMESTAMP(3),
  "arrived_pickup_at" TIMESTAMP(3),
  "picked_up_at" TIMESTAMP(3),
  "in_transit_at" TIMESTAMP(3),
  "arrived_delivery_at" TIMESTAMP(3),
  "delivered_at" TIMESTAMP(3),
  "ngo_receipt_confirmed_at" TIMESTAMP(3),
  "failure_reason" TEXT,
  "pickup_notes" TEXT,
  "delivery_notes" TEXT,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "pickup_jobs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "pickup_jobs_assignment_id_key" ON "pickup_jobs"("assignment_id");

ALTER TABLE "pickup_jobs"
  ADD CONSTRAINT "pickup_jobs_assignment_id_fkey"
  FOREIGN KEY ("assignment_id") REFERENCES "donation_assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Create notifications table
CREATE TABLE IF NOT EXISTS "notifications" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "reference_id" TEXT,
  "is_read" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "notifications_user_id_is_read_created_at_idx"
  ON "notifications"("user_id", "is_read", "created_at");

ALTER TABLE "notifications"
  ADD CONSTRAINT "notifications_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
