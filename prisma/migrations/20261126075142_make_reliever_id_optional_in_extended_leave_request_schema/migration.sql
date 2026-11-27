-- DropForeignKey
ALTER TABLE "HrExtendedLeaveRequest" DROP CONSTRAINT "HrExtendedLeaveRequest_reliever_id_fkey";

-- AlterTable
ALTER TABLE "HrExtendedLeaveRequest" ALTER COLUMN "reliever_id" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "HrExtendedLeaveRequest" ADD CONSTRAINT "HrExtendedLeaveRequest_reliever_id_fkey" FOREIGN KEY ("reliever_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
