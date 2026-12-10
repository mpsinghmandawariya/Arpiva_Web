ALTER TABLE "system_settings"
ALTER COLUMN "min_money_donation_inr" SET DEFAULT 1;

UPDATE "system_settings"
SET "min_money_donation_inr" = 1
WHERE "key" = 'default';
