/*
  Warnings:

  - You are about to drop the `HrEvaluationMonitoring` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "HrEmployeeRegularizationActivityLog" DROP CONSTRAINT "HrEmployeeRegularizationActivityLog_evaluation_monitoring__fkey";

-- DropForeignKey
ALTER TABLE "HrEvaluationAttachment" DROP CONSTRAINT "HrEvaluationAttachment_evaluation_monitoring_id_fkey";

-- DropForeignKey
ALTER TABLE "HrEvaluationMonitoring" DROP CONSTRAINT "HrEvaluationMonitoring_created_by_fkey";

-- DropForeignKey
ALTER TABLE "HrEvaluationMonitoring" DROP CONSTRAINT "HrEvaluationMonitoring_employee_id_fkey";

-- DropForeignKey
ALTER TABLE "HrEvaluationMonitoring" DROP CONSTRAINT "HrEvaluationMonitoring_evaluation_id_fkey";

-- DropForeignKey
ALTER TABLE "HrEvaluationMonitoring" DROP CONSTRAINT "HrEvaluationMonitoring_updated_by_fkey";

-- DropTable
DROP TABLE "HrEvaluationMonitoring";

-- CreateTable
CREATE TABLE "HrEmployeeRegularization" (
    "id" UUID NOT NULL,
    "assigned_location" TEXT NOT NULL,
    "hire_date" TIMESTAMP(3) NOT NULL,
    "regularization_date" TIMESTAMP(3) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_applied" BOOLEAN NOT NULL DEFAULT false,
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "HrEmployeeRegularization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrRegularizationEvaluationMonitoring" (
    "id" UUID NOT NULL,
    "regularization_id" UUID NOT NULL,
    "employee_id" UUID,
    "evaluator_id" UUID,
    "verifier_id" UUID,
    "approver_id" UUID,
    "stage" "EvaluationStage" NOT NULL,
    "status" "EvaluationMonitoringStatus" NOT NULL DEFAULT 'pending',
    "date_evaluated" TIMESTAMP(3),
    "scheduled_evaluation_date" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "evaluation_period_start" TIMESTAMP(3),
    "evaluation_period_end" TIMESTAMP(3),
    "is_reviewed" BOOLEAN NOT NULL,
    "overall_rating" INTEGER,
    "recommendation" "EvaluationRecommendation",
    "decision" "EvaluationDecision",
    "comments" TEXT,
    "response" TEXT,
    "evaluated_on" TIMESTAMP(3),
    "acknowledged_on" TIMESTAMP(3),
    "approved_on" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "HrRegularizationEvaluationMonitoring_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrRegularizationEvaluationAttachment" (
    "id" UUID NOT NULL,
    "transaction_type" TEXT NOT NULL,
    "evaluation_monitoring_id" UUID,
    "file_name" TEXT NOT NULL,
    "file_url" TEXT NOT NULL,
    "file_type" TEXT,
    "file_desc" TEXT,
    "file_size" INTEGER,
    "uploaded_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HrRegularizationEvaluationAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HrRegularizationEvaluationMonitoring_regularization_id_idx" ON "HrRegularizationEvaluationMonitoring"("regularization_id");

-- CreateIndex
CREATE INDEX "HrRegularizationEvaluationMonitoring_evaluator_id_idx" ON "HrRegularizationEvaluationMonitoring"("evaluator_id");

-- CreateIndex
CREATE INDEX "HrRegularizationEvaluationMonitoring_employee_id_idx" ON "HrRegularizationEvaluationMonitoring"("employee_id");

-- CreateIndex
CREATE INDEX "HrRegularizationEvaluationMonitoring_verifier_id_idx" ON "HrRegularizationEvaluationMonitoring"("verifier_id");

-- CreateIndex
CREATE INDEX "HrRegularizationEvaluationMonitoring_approver_id_idx" ON "HrRegularizationEvaluationMonitoring"("approver_id");

-- CreateIndex
CREATE INDEX "HrRegularizationEvaluationMonitoring_status_idx" ON "HrRegularizationEvaluationMonitoring"("status");

-- CreateIndex
CREATE INDEX "HrRegularizationEvaluationMonitoring_scheduled_evaluation_d_idx" ON "HrRegularizationEvaluationMonitoring"("scheduled_evaluation_date");

-- CreateIndex
CREATE UNIQUE INDEX "HrRegularizationEvaluationAttachment_evaluation_monitoring__key" ON "HrRegularizationEvaluationAttachment"("evaluation_monitoring_id");

-- CreateIndex
CREATE UNIQUE INDEX "HrRegularizationEvaluationAttachment_uploaded_by_key" ON "HrRegularizationEvaluationAttachment"("uploaded_by");

-- CreateIndex
CREATE INDEX "HrRegularizationEvaluationAttachment_evaluation_monitoring__idx" ON "HrRegularizationEvaluationAttachment"("evaluation_monitoring_id");

-- AddForeignKey
ALTER TABLE "HrEmployeeRegularization" ADD CONSTRAINT "HrEmployeeRegularization_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrEmployeeRegularization" ADD CONSTRAINT "HrEmployeeRegularization_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrRegularizationEvaluationMonitoring" ADD CONSTRAINT "HrRegularizationEvaluationMonitoring_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrRegularizationEvaluationMonitoring" ADD CONSTRAINT "HrRegularizationEvaluationMonitoring_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrRegularizationEvaluationMonitoring" ADD CONSTRAINT "HrRegularizationEvaluationMonitoring_regularization_id_fkey" FOREIGN KEY ("regularization_id") REFERENCES "HrEmployeeRegularization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrRegularizationEvaluationMonitoring" ADD CONSTRAINT "HrRegularizationEvaluationMonitoring_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrRegularizationEvaluationMonitoring" ADD CONSTRAINT "HrRegularizationEvaluationMonitoring_evaluator_id_fkey" FOREIGN KEY ("evaluator_id") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrRegularizationEvaluationMonitoring" ADD CONSTRAINT "HrRegularizationEvaluationMonitoring_verifier_id_fkey" FOREIGN KEY ("verifier_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrRegularizationEvaluationMonitoring" ADD CONSTRAINT "HrRegularizationEvaluationMonitoring_approver_id_fkey" FOREIGN KEY ("approver_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrRegularizationEvaluationAttachment" ADD CONSTRAINT "HrRegularizationEvaluationAttachment_evaluation_monitoring_fkey" FOREIGN KEY ("evaluation_monitoring_id") REFERENCES "HrRegularizationEvaluationMonitoring"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrRegularizationEvaluationAttachment" ADD CONSTRAINT "HrRegularizationEvaluationAttachment_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrEmployeeRegularizationActivityLog" ADD CONSTRAINT "HrEmployeeRegularizationActivityLog_evaluation_monitoring__fkey" FOREIGN KEY ("evaluation_monitoring_id") REFERENCES "HrRegularizationEvaluationMonitoring"("id") ON DELETE CASCADE ON UPDATE CASCADE;
