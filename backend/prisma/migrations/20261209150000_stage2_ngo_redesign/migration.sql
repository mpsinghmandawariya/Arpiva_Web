-- Stage 2: NGO Redesign (Extended NGO Profile + Distribution Records)

ALTER TABLE "ngos"
ADD COLUMN IF NOT EXISTS "organization_type" TEXT,
ADD COLUMN IF NOT EXISTS "established_date" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "city" TEXT,
ADD COLUMN IF NOT EXISTS "state" TEXT,
ADD COLUMN IF NOT EXISTS "pincode" TEXT,
ADD COLUMN IF NOT EXISTS "website" TEXT;

CREATE TABLE IF NOT EXISTS "distribution_records" (
    "id" UUID NOT NULL,
    "donation_id" UUID NOT NULL,
    "donation_item_id" UUID,
    "ngo_id" UUID NOT NULL,
    "recorded_by" UUID NOT NULL,
    "item_name" TEXT NOT NULL,
    "distributed_quantity" INTEGER NOT NULL,
    "remaining_quantity" INTEGER NOT NULL,
    "unit" TEXT NOT NULL,
    "beneficiary_count" INTEGER,
    "beneficiary_summary" TEXT,
    "distribution_date" TIMESTAMP(3) NOT NULL,
    "remarks" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "distribution_records_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "distribution_records_donation_id_idx" ON "distribution_records"("donation_id");
CREATE INDEX IF NOT EXISTS "distribution_records_ngo_id_distribution_date_idx" ON "distribution_records"("ngo_id", "distribution_date");

DO $$ BEGIN
  ALTER TABLE "distribution_records"
    ADD CONSTRAINT "distribution_records_donation_id_fkey"
    FOREIGN KEY ("donation_id") REFERENCES "donations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "distribution_records"
    ADD CONSTRAINT "distribution_records_donation_item_id_fkey"
    FOREIGN KEY ("donation_item_id") REFERENCES "donation_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "distribution_records"
    ADD CONSTRAINT "distribution_records_ngo_id_fkey"
    FOREIGN KEY ("ngo_id") REFERENCES "ngos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
