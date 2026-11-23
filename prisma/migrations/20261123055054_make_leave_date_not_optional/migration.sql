/*
  Warnings:

  - Made the column `leave_date` on table `HrLeaveDates` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "HrLeaveDates" ALTER COLUMN "leave_date" SET NOT NULL;
