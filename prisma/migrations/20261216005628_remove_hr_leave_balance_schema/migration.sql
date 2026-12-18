/*
  Warnings:

  - You are about to drop the column `tenurity` on the `HrLeaveCredits` table. All the data in the column will be lost.
  - You are about to drop the `HrLeaveBalance` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[code,leave_category_id]` on the table `HrLeaveCredits` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `leave_category_id` to the `HrLeaveCredits` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "HrLeaveBalance" DROP CONSTRAINT IF EXISTS "HrLeaveBalance_employee_id_fkey";

-- DropForeignKey
ALTER TABLE "HrLeaveBalance" DROP CONSTRAINT IF EXISTS  "HrLeaveBalance_leave_category_id_fkey";

-- AlterTable
ALTER TABLE "HrLeaveCredits" DROP COLUMN "tenurity",
ADD COLUMN     "leave_category_id" UUID NOT NULL;

-- DropTable
DROP TABLE "HrLeaveBalance";

-- CreateIndex
CREATE UNIQUE INDEX "HrLeaveCredits_code_leave_category_id_key" ON "HrLeaveCredits"("code", "leave_category_id");

-- AddForeignKey
ALTER TABLE "HrLeaveCredits" ADD CONSTRAINT "HrLeaveCredits_leave_category_id_fkey" FOREIGN KEY ("leave_category_id") REFERENCES "HrLeaveCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
