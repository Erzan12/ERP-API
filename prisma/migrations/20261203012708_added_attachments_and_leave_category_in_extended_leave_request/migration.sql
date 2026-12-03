-- AlterTable
ALTER TABLE "HrExtendedLeaveRequest" ADD COLUMN     "leave_category_id" UUID;

-- AlterTable
ALTER TABLE "HrRequestCaseAttachment" ADD COLUMN     "extended_leave_request_id" UUID;

-- AddForeignKey
ALTER TABLE "HrRequestCaseAttachment" ADD CONSTRAINT "HrRequestCaseAttachment_extended_leave_request_id_fkey" FOREIGN KEY ("extended_leave_request_id") REFERENCES "HrExtendedLeaveRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrExtendedLeaveRequest" ADD CONSTRAINT "HrExtendedLeaveRequest_leave_category_id_fkey" FOREIGN KEY ("leave_category_id") REFERENCES "HrLeaveCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
