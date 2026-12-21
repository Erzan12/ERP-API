/*
  Warnings:

  - Made the column `fraction` on table `HrLeaveDates` required. This step will fail if there are existing NULL values in that column.
  - Made the column `leave_compensation` on table `HrLeaveDates` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "HrLeaveDates" ALTER COLUMN "fraction" SET NOT NULL,
ALTER COLUMN "leave_compensation" SET NOT NULL;
