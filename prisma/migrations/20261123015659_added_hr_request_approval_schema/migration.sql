/*
  Warnings:

  - You are about to drop the column `approver_id` on the `HrExtendedLeaveRequest` table. All the data in the column will be lost.
  - You are about to drop the column `approver_id` on the `HrLeaveRequest` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "LeaveStage" AS ENUM ('leave_request', 'leave_monitoring', 'case_closed');

-- CreateEnum
CREATE TYPE "HrRequestType" AS ENUM ('leave_request_approval', 'extended_leave_request_approval', 'overtime_request_approval', 'undertime_request_approval', 'official_business_request_approval');

-- CreateEnum
CREATE TYPE "HrRequestApprovalStatus" AS ENUM ('pending', 'approved', 'revise', 'rejected');

-- DropForeignKey
ALTER TABLE "HrExtendedLeaveRequest" DROP CONSTRAINT "HrExtendedLeaveRequest_approver_id_fkey";

-- DropForeignKey
ALTER TABLE "HrLeaveRequest" DROP CONSTRAINT "HrLeaveRequest_approver_id_fkey";

-- AlterTable
ALTER TABLE "HrExtendedLeaveRequest" DROP COLUMN "approver_id";

-- AlterTable
ALTER TABLE "HrLeaveRequest" DROP COLUMN "approver_id",
ADD COLUMN     "stage" "LeaveStage" DEFAULT 'leave_request';

-- CreateTable
CREATE TABLE "HrRequestApproval" (
    "id" UUID NOT NULL,
    "step_type" "HrRequestType" NOT NULL,
    "leave_request_id" UUID,
    "extended_leave_request_id" UUID,
    "approver_id" UUID NOT NULL,
    "status" "HrRequestApprovalStatus" NOT NULL DEFAULT 'pending',
    "remarks" TEXT,
    "approved_at" TIMESTAMP(3),
    "sequence" INTEGER NOT NULL DEFAULT 0,
    "created_by" UUID,
    "updated_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrRequestApproval_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HrRequestApproval_leave_request_id_idx" ON "HrRequestApproval"("leave_request_id");

-- CreateIndex
CREATE INDEX "HrRequestApproval_extended_leave_request_id_idx" ON "HrRequestApproval"("extended_leave_request_id");

-- AddForeignKey
ALTER TABLE "HrRequestApproval" ADD CONSTRAINT "HrRequestApproval_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrRequestApproval" ADD CONSTRAINT "HrRequestApproval_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrRequestApproval" ADD CONSTRAINT "HrRequestApproval_leave_request_id_fkey" FOREIGN KEY ("leave_request_id") REFERENCES "HrLeaveRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrRequestApproval" ADD CONSTRAINT "HrRequestApproval_extended_leave_request_id_fkey" FOREIGN KEY ("extended_leave_request_id") REFERENCES "HrExtendedLeaveRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrRequestApproval" ADD CONSTRAINT "HrRequestApproval_approver_id_fkey" FOREIGN KEY ("approver_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
