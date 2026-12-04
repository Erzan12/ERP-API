/*
  Warnings:

  - You are about to drop the column `extended_leave_request_status` on the `HrExtendedLeaveRequest` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "HrExtendedLeaveRequest" DROP COLUMN "extended_leave_request_status",
ADD COLUMN     "status" "LeaveRequestStatus" NOT NULL DEFAULT 'draft';
