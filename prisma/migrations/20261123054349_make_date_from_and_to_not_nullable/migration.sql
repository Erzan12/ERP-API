/*
  Warnings:

  - Made the column `date_from` on table `HrLeaveRequest` required. This step will fail if there are existing NULL values in that column.
  - Made the column `date_to` on table `HrLeaveRequest` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "HrLeaveRequest" ALTER COLUMN "date_from" SET NOT NULL,
ALTER COLUMN "date_to" SET NOT NULL;
