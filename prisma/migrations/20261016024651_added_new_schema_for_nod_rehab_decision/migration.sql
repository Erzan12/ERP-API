-- CreateEnum
CREATE TYPE "HrErRehabFinalDecisionType" AS ENUM ('for_dismissal', 'return_to_work');

-- CreateTable
CREATE TABLE "HrErCaseRehabFinalDecision" (
    "id" UUID NOT NULL,
    "er_case_decision_id" UUID NOT NULL,
    "final_decision" "HrErRehabFinalDecisionType" NOT NULL,
    "effectivity_start" TIMESTAMP(3),
    "effectivity_end" TIMESTAMP(3),
    "issued_at" TIMESTAMP(3),
    "signed_file_url" TEXT,
    "supporting_file_url" TEXT,
    "remarks" TEXT,
    "status" "HrErDecisionStatus" NOT NULL DEFAULT 'draft',
    "created_by" UUID,
    "updated_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrErCaseRehabFinalDecision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrErCaseDecisionSignedNodAttachment" (
    "id" UUID NOT NULL,
    "transaction_type" TEXT NOT NULL,
    "decision_rehab_id" UUID,
    "file_name" TEXT NOT NULL,
    "file_url" TEXT NOT NULL,
    "file_type" TEXT,
    "file_desc" TEXT,
    "file_size" INTEGER,
    "uploaded_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HrErCaseDecisionSignedNodAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrErCaseDecisionSupportingAttachment" (
    "id" UUID NOT NULL,
    "transaction_type" TEXT NOT NULL,
    "decision_rehab_id" UUID,
    "file_name" TEXT NOT NULL,
    "file_url" TEXT NOT NULL,
    "file_type" TEXT,
    "file_desc" TEXT,
    "file_size" INTEGER,
    "uploaded_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HrErCaseDecisionSupportingAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "HrErCaseDecisionSignedNodAttachment_decision_rehab_id_key" ON "HrErCaseDecisionSignedNodAttachment"("decision_rehab_id");

-- CreateIndex
CREATE INDEX "HrErCaseDecisionSignedNodAttachment_decision_rehab_id_idx" ON "HrErCaseDecisionSignedNodAttachment"("decision_rehab_id");

-- CreateIndex
CREATE INDEX "HrErCaseDecisionSupportingAttachment_decision_rehab_id_idx" ON "HrErCaseDecisionSupportingAttachment"("decision_rehab_id");

-- AddForeignKey
ALTER TABLE "HrErCaseRehabFinalDecision" ADD CONSTRAINT "HrErCaseRehabFinalDecision_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrErCaseRehabFinalDecision" ADD CONSTRAINT "HrErCaseRehabFinalDecision_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrErCaseDecisionSignedNodAttachment" ADD CONSTRAINT "HrErCaseDecisionSignedNodAttachment_decision_rehab_id_fkey" FOREIGN KEY ("decision_rehab_id") REFERENCES "HrErCaseRehabFinalDecision"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrErCaseDecisionSignedNodAttachment" ADD CONSTRAINT "HrErCaseDecisionSignedNodAttachment_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrErCaseDecisionSupportingAttachment" ADD CONSTRAINT "HrErCaseDecisionSupportingAttachment_decision_rehab_id_fkey" FOREIGN KEY ("decision_rehab_id") REFERENCES "HrErCaseRehabFinalDecision"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrErCaseDecisionSupportingAttachment" ADD CONSTRAINT "HrErCaseDecisionSupportingAttachment_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
