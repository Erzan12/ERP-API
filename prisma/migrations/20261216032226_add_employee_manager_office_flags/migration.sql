-- AlterTable
ALTER TABLE "Employee" ADD COLUMN     "is_manager" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "is_office_based" BOOLEAN NOT NULL DEFAULT true;
