-- AlterTable
ALTER TABLE "PayrollAdjustmentPolicy" ADD COLUMN     "jurisdictionRule" JSONB;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "erased_at" TIMESTAMP(3);
