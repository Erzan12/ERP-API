-- AlterTable
ALTER TABLE "HrLeaveDates" ALTER COLUMN "fraction" DROP NOT NULL,
ALTER COLUMN "leave_date" DROP NOT NULL,
ALTER COLUMN "leave_compensation" DROP NOT NULL;
