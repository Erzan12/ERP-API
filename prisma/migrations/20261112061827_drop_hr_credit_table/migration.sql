/*
  Warnings:

  - You are about to drop the `HrLeaveCredits` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "HrLeaveCredits" DROP CONSTRAINT "HrLeaveCredits_created_by_fkey";

-- DropForeignKey
ALTER TABLE "HrLeaveCredits" DROP CONSTRAINT "HrLeaveCredits_updated_by_fkey";

-- DropTable
DROP TABLE "HrLeaveCredits";
