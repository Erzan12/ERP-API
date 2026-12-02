-- DropForeignKey
ALTER TABLE "HrPerformanceEvaluationDetails" DROP CONSTRAINT "HrPerformanceEvaluationDetails_evaluation_id_fkey";

-- AddForeignKey
ALTER TABLE "HrPerformanceEvaluationDetails" ADD CONSTRAINT "HrPerformanceEvaluationDetails_evaluation_id_fkey" FOREIGN KEY ("evaluation_id") REFERENCES "HrEmployeeEvaluation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
