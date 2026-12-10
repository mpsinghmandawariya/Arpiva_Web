-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "DonationStatus" AS ENUM ('DRAFT', 'PENDING', 'ACCEPTED', 'PICKER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'DISTRIBUTED', 'COMPLETED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ItemCondition" AS ENUM ('NEW', 'GOOD', 'USABLE');

-- CreateEnum
CREATE TYPE "EvidenceType" AS ENUM ('ITEM_PHOTO', 'PICKUP_PROOF', 'DELIVERY_PROOF', 'DISTRIBUTION_PROOF');

-- AlterTable
ALTER TABLE "addresses" ADD COLUMN "landmark" TEXT,
ADD COLUMN "contact_number" TEXT;

-- CreateTable
CREATE TABLE "categories" (
    "id" UUID NOT NULL,
    "category_name" TEXT NOT NULL,
    "description" TEXT,
    "image_path" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ngos" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "organization_name" TEXT NOT NULL,
    "registration_number" TEXT,
    "description" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "address_text" TEXT,
    "contact_person" TEXT,
    "contact_email" TEXT,
    "contact_phone" TEXT,
    "image_url" TEXT,
    "accepted_categories" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "verification_status" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "verified_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ngos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ngo_requirements" (
    "id" UUID NOT NULL,
    "ngo_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "required_by" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ngo_requirements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ngo_requirement_items" (
    "id" UUID NOT NULL,
    "requirement_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "item_name" TEXT NOT NULL,
    "required_quantity" INTEGER NOT NULL,
    "received_quantity" INTEGER NOT NULL DEFAULT 0,
    "unit" TEXT NOT NULL,

    CONSTRAINT "ngo_requirement_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "donations" (
    "id" UUID NOT NULL,
    "donation_code" TEXT NOT NULL,
    "donor_id" UUID NOT NULL,
    "ngo_id" UUID NOT NULL,
    "address_id" UUID NOT NULL,
    "description" TEXT,
    "pickup_date" TIMESTAMP(3) NOT NULL,
    "pickup_time_slot" TEXT NOT NULL,
    "status" "DonationStatus" NOT NULL DEFAULT 'PENDING',
    "idempotency_key" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "donations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "donation_items" (
    "id" UUID NOT NULL,
    "donation_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "item_name" TEXT NOT NULL,
    "description" TEXT,
    "quantity" INTEGER NOT NULL,
    "unit" TEXT NOT NULL,
    "condition" "ItemCondition" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "donation_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidence_files" (
    "id" UUID NOT NULL,
    "donation_id" UUID,
    "uploaded_by" UUID NOT NULL,
    "evidence_type" "EvidenceType" NOT NULL DEFAULT 'ITEM_PHOTO',
    "file_path" TEXT NOT NULL,
    "original_filename" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "file_size" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evidence_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "donation_status_events" (
    "id" UUID NOT NULL,
    "donation_id" UUID NOT NULL,
    "status" "DonationStatus" NOT NULL,
    "updated_by" UUID NOT NULL,
    "remarks" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "donation_status_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "categories_category_name_key" ON "categories"("category_name");

-- CreateIndex
CREATE UNIQUE INDEX "ngos_user_id_key" ON "ngos"("user_id");

-- CreateIndex
CREATE INDEX "ngos_verification_status_is_active_idx" ON "ngos"("verification_status", "is_active");

-- CreateIndex
CREATE INDEX "ngo_requirements_ngo_id_idx" ON "ngo_requirements"("ngo_id");

-- CreateIndex
CREATE INDEX "ngo_requirement_items_requirement_id_idx" ON "ngo_requirement_items"("requirement_id");

-- CreateIndex
CREATE INDEX "ngo_requirement_items_category_id_idx" ON "ngo_requirement_items"("category_id");

-- CreateIndex
CREATE UNIQUE INDEX "donations_donation_code_key" ON "donations"("donation_code");

-- CreateIndex
CREATE INDEX "donations_donor_id_created_at_idx" ON "donations"("donor_id", "created_at");

-- CreateIndex
CREATE INDEX "donations_ngo_id_idx" ON "donations"("ngo_id");

-- CreateIndex
CREATE INDEX "donations_status_idx" ON "donations"("status");

-- CreateIndex
CREATE UNIQUE INDEX "donations_donor_id_idempotency_key_key" ON "donations"("donor_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "donation_items_donation_id_idx" ON "donation_items"("donation_id");

-- CreateIndex
CREATE INDEX "donation_items_category_id_idx" ON "donation_items"("category_id");

-- CreateIndex
CREATE INDEX "evidence_files_donation_id_idx" ON "evidence_files"("donation_id");

-- CreateIndex
CREATE INDEX "evidence_files_uploaded_by_idx" ON "evidence_files"("uploaded_by");

-- CreateIndex
CREATE INDEX "donation_status_events_donation_id_created_at_idx" ON "donation_status_events"("donation_id", "created_at");

-- AddForeignKey
ALTER TABLE "ngos" ADD CONSTRAINT "ngos_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ngo_requirements" ADD CONSTRAINT "ngo_requirements_ngo_id_fkey" FOREIGN KEY ("ngo_id") REFERENCES "ngos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ngo_requirement_items" ADD CONSTRAINT "ngo_requirement_items_requirement_id_fkey" FOREIGN KEY ("requirement_id") REFERENCES "ngo_requirements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ngo_requirement_items" ADD CONSTRAINT "ngo_requirement_items_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donations" ADD CONSTRAINT "donations_donor_id_fkey" FOREIGN KEY ("donor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donations" ADD CONSTRAINT "donations_ngo_id_fkey" FOREIGN KEY ("ngo_id") REFERENCES "ngos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donations" ADD CONSTRAINT "donations_address_id_fkey" FOREIGN KEY ("address_id") REFERENCES "addresses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donation_items" ADD CONSTRAINT "donation_items_donation_id_fkey" FOREIGN KEY ("donation_id") REFERENCES "donations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donation_items" ADD CONSTRAINT "donation_items_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_files" ADD CONSTRAINT "evidence_files_donation_id_fkey" FOREIGN KEY ("donation_id") REFERENCES "donations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_files" ADD CONSTRAINT "evidence_files_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donation_status_events" ADD CONSTRAINT "donation_status_events_donation_id_fkey" FOREIGN KEY ("donation_id") REFERENCES "donations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donation_status_events" ADD CONSTRAINT "donation_status_events_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
