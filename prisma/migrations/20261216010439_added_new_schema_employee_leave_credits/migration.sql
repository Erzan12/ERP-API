-- CreateTable
CREATE TABLE "HrEmployeeLeaveCredits" (
    "id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "leave_category_id" UUID NOT NULL,
    "leave_credit_id" UUID,
    "year" INTEGER NOT NULL,
    "total" DOUBLE PRECISION NOT NULL,
    "used" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "transaction_type" "LeaveTransactionType" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrEmployeeLeaveCredits_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HrEmployeeLeaveCredits_employee_id_year_idx" ON "HrEmployeeLeaveCredits"("employee_id", "year");

-- CreateIndex
CREATE UNIQUE INDEX "HrEmployeeLeaveCredits_employee_id_leave_category_id_year_key" ON "HrEmployeeLeaveCredits"("employee_id", "leave_category_id", "year");

-- AddForeignKey
ALTER TABLE "HrEmployeeLeaveCredits" ADD CONSTRAINT "HrEmployeeLeaveCredits_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrEmployeeLeaveCredits" ADD CONSTRAINT "HrEmployeeLeaveCredits_leave_category_id_fkey" FOREIGN KEY ("leave_category_id") REFERENCES "HrLeaveCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrEmployeeLeaveCredits" ADD CONSTRAINT "HrEmployeeLeaveCredits_leave_credit_id_fkey" FOREIGN KEY ("leave_credit_id") REFERENCES "HrLeaveCredits"("id") ON DELETE SET NULL ON UPDATE CASCADE;
