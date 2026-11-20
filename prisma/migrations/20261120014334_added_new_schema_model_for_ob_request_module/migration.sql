-- CreateEnum
CREATE TYPE "OfficialBusinessStatus" AS ENUM ('draft', 'submitted', 'for_verification', 'verified', 'for_approval', 'approved', 'for_processing', 'processed', 'cancelled', 'rejected');

-- AlterTable
ALTER TABLE "HrLeaveRequest" ADD COLUMN     "date_computed" TIMESTAMP(3),
ADD COLUMN     "date_verified" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "HrOfficialBusinessRequest" (
    "id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "control_number" INTEGER,
    "ob_case_code" TEXT,
    "date_from" TIMESTAMP(3),
    "date_to" TIMESTAMP(3),
    "date_filed" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "no_of_days" DOUBLE PRECISION,
    "status" "OfficialBusinessStatus" NOT NULL DEFAULT 'draft',
    "reason" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_computed" BOOLEAN DEFAULT false,
    "verifier_id" UUID,
    "approver_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "date_verified" TIMESTAMP(3),
    "date_processed" TIMESTAMP(3),
    "date_approved" TIMESTAMP(3),
    "date_computed" TIMESTAMP(3),
    "processed_by" TEXT NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "HrOfficialBusinessRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrOfficialBusinessDates" (
    "id" UUID NOT NULL,
    "hr_ob_request_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "fraction" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "ob_date" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrOfficialBusinessDates_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "HrOfficialBusinessRequest" ADD CONSTRAINT "HrOfficialBusinessRequest_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrOfficialBusinessRequest" ADD CONSTRAINT "HrOfficialBusinessRequest_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrOfficialBusinessRequest" ADD CONSTRAINT "HrOfficialBusinessRequest_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrOfficialBusinessRequest" ADD CONSTRAINT "HrOfficialBusinessRequest_verifier_id_fkey" FOREIGN KEY ("verifier_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrOfficialBusinessRequest" ADD CONSTRAINT "HrOfficialBusinessRequest_approver_id_fkey" FOREIGN KEY ("approver_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrOfficialBusinessDates" ADD CONSTRAINT "HrOfficialBusinessDates_hr_ob_request_id_fkey" FOREIGN KEY ("hr_ob_request_id") REFERENCES "HrOfficialBusinessRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrOfficialBusinessDates" ADD CONSTRAINT "HrOfficialBusinessDates_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
