/*
  Warnings:

  - You are about to drop the column `user_id` on the `Employee` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Employee" DROP COLUMN "user_id";

-- AlterTable
ALTER TABLE "WorkflowAction" ALTER COLUMN "acted_by" DROP NOT NULL;
