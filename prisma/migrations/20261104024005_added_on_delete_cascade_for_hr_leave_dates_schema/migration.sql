-- DropForeignKey
ALTER TABLE "HrLeaveDates" DROP CONSTRAINT "HrLeaveDates_hr_extended_leave_request_id_fkey";

-- DropForeignKey
ALTER TABLE "HrLeaveDates" DROP CONSTRAINT "HrLeaveDates_hr_leave_request_id_fkey";

-- AddForeignKey
ALTER TABLE "HrLeaveDates" ADD CONSTRAINT "HrLeaveDates_hr_extended_leave_request_id_fkey" FOREIGN KEY ("hr_extended_leave_request_id") REFERENCES "HrExtendedLeaveRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrLeaveDates" ADD CONSTRAINT "HrLeaveDates_hr_leave_request_id_fkey" FOREIGN KEY ("hr_leave_request_id") REFERENCES "HrLeaveRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
