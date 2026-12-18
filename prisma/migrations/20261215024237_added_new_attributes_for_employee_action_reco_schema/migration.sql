-- AlterTable
ALTER TABLE "HrEmployeeActionRecommendation" ADD COLUMN     "date_approved" TIMESTAMP(3),
ADD COLUMN     "date_computed" TIMESTAMP(3),
ADD COLUMN     "date_processed" TIMESTAMP(3),
ADD COLUMN     "date_verified" TIMESTAMP(3),
ADD COLUMN     "processed_by" TEXT;
