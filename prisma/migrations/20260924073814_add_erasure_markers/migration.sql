/*
  Warnings:

  - You are about to drop the column `erased_at` on the `User` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Staff" ADD COLUMN     "erasedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "User" DROP COLUMN "erased_at",
ADD COLUMN     "erasedAt" TIMESTAMP(3);
