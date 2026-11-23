-- DropForeignKey
ALTER TABLE "HrLeaveRequest" DROP CONSTRAINT "HrLeaveRequest_reliever_id_fkey";

-- AlterTable
ALTER TABLE "HrLeaveRequest" ALTER COLUMN "reliever_id" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "HrLeaveRequest" ADD CONSTRAINT "HrLeaveRequest_reliever_id_fkey" FOREIGN KEY ("reliever_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
