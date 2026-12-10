ALTER TABLE "ngos"
ADD COLUMN IF NOT EXISTS "upi_id" TEXT,
ADD COLUMN IF NOT EXISTS "upi_merchant_name" TEXT;

CREATE TABLE IF NOT EXISTS "money_donations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "reference_code" TEXT NOT NULL,
  "donor_id" UUID NOT NULL,
  "ngo_id" UUID NOT NULL,
  "amount_inr" INTEGER NOT NULL,
  "upi_id_used" TEXT NOT NULL,
  "upi_merchant_name" TEXT NOT NULL,
  "upi_uri" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'QR_GENERATED',
  "donor_note" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "money_donations_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "money_donations_reference_code_key" ON "money_donations"("reference_code");
CREATE INDEX IF NOT EXISTS "money_donations_donor_id_created_at_idx" ON "money_donations"("donor_id", "created_at");
CREATE INDEX IF NOT EXISTS "money_donations_ngo_id_created_at_idx" ON "money_donations"("ngo_id", "created_at");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'money_donations_donor_id_fkey'
  ) THEN
    ALTER TABLE "money_donations"
      ADD CONSTRAINT "money_donations_donor_id_fkey"
      FOREIGN KEY ("donor_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'money_donations_ngo_id_fkey'
  ) THEN
    ALTER TABLE "money_donations"
      ADD CONSTRAINT "money_donations_ngo_id_fkey"
      FOREIGN KEY ("ngo_id") REFERENCES "ngos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
