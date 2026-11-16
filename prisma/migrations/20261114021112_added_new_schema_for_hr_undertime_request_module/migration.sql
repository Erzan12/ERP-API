-- AlterTable
ALTER TABLE "HrOvertimeRequest" ADD COLUMN     "case_code" TEXT,
ADD COLUMN     "control_number" INTEGER;

-- CreateTable
CREATE TABLE "HrUndertimeRequest" (
    "id" UUID NOT NULL,
    "control_number" INTEGER,
    "case_code" TEXT,
    "employee_id" UUID NOT NULL,
    "user_location_id" UUID,
    "date_filed" TIMESTAMP(3) NOT NULL,
    "undertime_date" TIMESTAMP(3) NOT NULL,
    "time_from" TIME,
    "time_to" TIME,
    "total_hours" DOUBLE PRECISION NOT NULL,
    "reason" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "status" "OvertimeStatus" NOT NULL DEFAULT 'draft',
    "is_computed" BOOLEAN DEFAULT false,
    "is_flagged" BOOLEAN DEFAULT false,
    "verifier_id" UUID,
    "approver_id" UUID,
    "created_by" UUID,
    "updated_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrUndertimeRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HrUndertimeRequest_employee_id_idx" ON "HrUndertimeRequest"("employee_id");

-- AddForeignKey
ALTER TABLE "HrUndertimeRequest" ADD CONSTRAINT "HrUndertimeRequest_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrUndertimeRequest" ADD CONSTRAINT "HrUndertimeRequest_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrUndertimeRequest" ADD CONSTRAINT "HrUndertimeRequest_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrUndertimeRequest" ADD CONSTRAINT "HrUndertimeRequest_verifier_id_fkey" FOREIGN KEY ("verifier_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrUndertimeRequest" ADD CONSTRAINT "HrUndertimeRequest_approver_id_fkey" FOREIGN KEY ("approver_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrUndertimeRequest" ADD CONSTRAINT "HrUndertimeRequest_user_location_id_fkey" FOREIGN KEY ("user_location_id") REFERENCES "UserLocation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
