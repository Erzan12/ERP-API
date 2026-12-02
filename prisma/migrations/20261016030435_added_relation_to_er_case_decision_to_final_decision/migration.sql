/*
  Warnings:

  - A unique constraint covering the columns `[er_case_decision_id]` on the table `HrErCaseRehabFinalDecision` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "HrErCaseRehabFinalDecision_er_case_decision_id_key" ON "HrErCaseRehabFinalDecision"("er_case_decision_id");

-- AddForeignKey
ALTER TABLE "HrErCaseRehabFinalDecision" ADD CONSTRAINT "HrErCaseRehabFinalDecision_er_case_decision_id_fkey" FOREIGN KEY ("er_case_decision_id") REFERENCES "HrErCaseDecision"("id") ON DELETE CASCADE ON UPDATE CASCADE;
