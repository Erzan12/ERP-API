-- AlterTable
ALTER TABLE "HrLeaveRequest" ADD COLUMN     "date_approved" TIMESTAMP(3),
ADD COLUMN     "date_filed" TIMESTAMP(3),
ADD COLUMN     "date_processed" TIMESTAMP(3),
ADD COLUMN     "is_computed" BOOLEAN DEFAULT false,
ADD COLUMN     "is_with_pay" BOOLEAN,
ADD COLUMN     "processed_by" TEXT;
