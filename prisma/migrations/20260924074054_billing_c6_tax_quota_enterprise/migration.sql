-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "subtotalAmount" DECIMAL(10,2),
ADD COLUMN     "taxAmount" DECIMAL(10,2);

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN     "negotiatedPriceAmount" DECIMAL(10,2);

-- AlterTable
ALTER TABLE "Plan" ADD COLUMN     "aiGenerationsPerMonth" INTEGER;
