-- AlterTable
ALTER TABLE "HrLeaveRequest" ADD COLUMN     "closed_by" UUID,
ADD COLUMN     "closing_remarks" TEXT;

-- CreateTable
CREATE TABLE "HrLeaveRequestActivityLog" (
    "id" UUID NOT NULL,
    "leave_request_id" UUID NOT NULL,
    "extended_leave_id" UUID,
    "actor_id" UUID,
    "stage" "LeaveStage",
    "action" TEXT NOT NULL,
    "metadata" JSONB,
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HrLeaveRequestActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HrLeaveRequestActivityLog_leave_request_id_occurred_at_idx" ON "HrLeaveRequestActivityLog"("leave_request_id", "occurred_at");

-- CreateIndex
CREATE INDEX "HrLeaveRequestActivityLog_extended_leave_id_idx" ON "HrLeaveRequestActivityLog"("extended_leave_id");

-- AddForeignKey
ALTER TABLE "HrLeaveRequest" ADD CONSTRAINT "HrLeaveRequest_closed_by_fkey" FOREIGN KEY ("closed_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrLeaveRequestActivityLog" ADD CONSTRAINT "HrLeaveRequestActivityLog_leave_request_id_fkey" FOREIGN KEY ("leave_request_id") REFERENCES "HrLeaveRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrLeaveRequestActivityLog" ADD CONSTRAINT "HrLeaveRequestActivityLog_extended_leave_id_fkey" FOREIGN KEY ("extended_leave_id") REFERENCES "HrExtendedLeaveRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrLeaveRequestActivityLog" ADD CONSTRAINT "HrLeaveRequestActivityLog_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
