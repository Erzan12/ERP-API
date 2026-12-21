/*
  Warnings:

  - You are about to drop the column `acknowledged_on` on the `HrEmployeeEvaluation` table. All the data in the column will be lost.
  - You are about to drop the column `approved_on` on the `HrEmployeeEvaluation` table. All the data in the column will be lost.
  - You are about to drop the column `evaluated_on` on the `HrEmployeeEvaluation` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "HrEmployeeEvaluation" DROP COLUMN "acknowledged_on",
DROP COLUMN "approved_on",
DROP COLUMN "evaluated_on",
ADD COLUMN     "acknowledged_at" TIMESTAMP(3),
ADD COLUMN     "approved_at" TIMESTAMP(3),
ADD COLUMN     "evaluated_at" TIMESTAMP(3),
ADD COLUMN     "verified_at" TIMESTAMP(3);
