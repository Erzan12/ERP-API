-- AlterTable
ALTER TABLE "HrLeaveRequest" ADD COLUMN     "leave_credit_id" UUID;

-- AddForeignKey
ALTER TABLE "HrLeaveRequest" ADD CONSTRAINT "HrLeaveRequest_leave_credit_id_fkey" FOREIGN KEY ("leave_credit_id") REFERENCES "HrEmployeeLeaveCredits"("id") ON DELETE SET NULL ON UPDATE CASCADE;
