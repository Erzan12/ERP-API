/*
  Warnings:

  - Added the required column `initiator_id` to the `HrEmployeeActionRecommendation` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "HrEmployeeActionRecommendation" ADD COLUMN     "initiator_id" UUID NOT NULL;

-- AddForeignKey
ALTER TABLE "HrEmployeeActionRecommendation" ADD CONSTRAINT "HrEmployeeActionRecommendation_initiator_id_fkey" FOREIGN KEY ("initiator_id") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
