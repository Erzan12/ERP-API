-- AlterTable
ALTER TABLE "HrLeaveCategory" ADD COLUMN     "description" TEXT,
ADD COLUMN     "is_with_pay" BOOLEAN;

-- CreateTable
CREATE TABLE "HrLeaveCredits" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "tenurity" TEXT,
    "vacation_leave" DOUBLE PRECISION,
    "vl_inc" DOUBLE PRECISION NOT NULL,
    "max_vl" DOUBLE PRECISION,
    "sick_leave" DOUBLE PRECISION,
    "sl_inc" DOUBLE PRECISION NOT NULL,
    "max_sl" DOUBLE PRECISION,
    "base_credit" DOUBLE PRECISION,
    "is_office_based" BOOLEAN,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "HrLeaveCredits_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "HrLeaveCredits" ADD CONSTRAINT "HrLeaveCredits_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrLeaveCredits" ADD CONSTRAINT "HrLeaveCredits_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
