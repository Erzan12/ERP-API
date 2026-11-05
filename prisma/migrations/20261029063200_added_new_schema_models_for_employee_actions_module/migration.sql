-- CreateEnum
CREATE TYPE "HrEmployeeActionRecommendationSubject" AS ENUM ('promotion', 'salary_alignment', 'transfer', 'developmental_assignment', 'regularization', 'others');

-- CreateEnum
CREATE TYPE "HrEmployeeActionReviewPath" AS ENUM ('direct_review', 'developmental_assignment');

-- CreateEnum
CREATE TYPE "HrEmployeeActionStatus" AS ENUM ('draft', 'for_verification', 'for_approval', 'for_processing', 'approved', 'applied', 'cancelled');

-- CreateTable
CREATE TABLE "HrEmployeeActionRecommendation" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "evaluation_id" UUID NOT NULL,
    "control_number" INTEGER NOT NULL,
    "recommendation_subject" "HrEmployeeActionRecommendationSubject" NOT NULL,
    "review_path" "HrEmployeeActionReviewPath" NOT NULL,
    "recommendation" TEXT,
    "others" TEXT,
    "employee_name" TEXT NOT NULL,
    "employee_group" TEXT NOT NULL,
    "status" "HrEmployeeActionStatus" NOT NULL DEFAULT 'draft',
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "is_applied" BOOLEAN NOT NULL DEFAULT false,
    "verifier_id" UUID,
    "approver_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "HrEmployeeActionRecommendation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrEmployeeActionRecommendationDetails" (
    "id" UUID NOT NULL,
    "action_recommendation_id" UUID NOT NULL,
    "effectivity_date" TIMESTAMP(3) NOT NULL,
    "value_changed" TEXT,
    "other" TEXT,
    "previous_id" TEXT,
    "current_id" TEXT,
    "start_date" TIMESTAMP(3),
    "end_date" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" UUID,
    "updated_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrEmployeeActionRecommendationDetails_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrEmployeeActionRecommendationAttachment" (
    "id" UUID NOT NULL,
    "transaction_type" TEXT NOT NULL,
    "action_recommendation_id" UUID,
    "file_name" TEXT NOT NULL,
    "file_url" TEXT NOT NULL,
    "file_type" TEXT,
    "file_desc" TEXT,
    "file_size" INTEGER,
    "uploaded_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HrEmployeeActionRecommendationAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HrEmployeeActionRecommendation_company_id_idx" ON "HrEmployeeActionRecommendation"("company_id");

-- CreateIndex
CREATE INDEX "HrEmployeeActionRecommendation_employee_id_idx" ON "HrEmployeeActionRecommendation"("employee_id");

-- CreateIndex
CREATE UNIQUE INDEX "HrEmployeeActionRecommendationDetails_action_recommendation_key" ON "HrEmployeeActionRecommendationDetails"("action_recommendation_id");

-- CreateIndex
CREATE UNIQUE INDEX "HrEmployeeActionRecommendationAttachment_action_recommendat_key" ON "HrEmployeeActionRecommendationAttachment"("action_recommendation_id");

-- CreateIndex
CREATE INDEX "HrEmployeeActionRecommendationAttachment_action_recommendat_idx" ON "HrEmployeeActionRecommendationAttachment"("action_recommendation_id");

-- AddForeignKey
ALTER TABLE "HrEmployeeActionRecommendation" ADD CONSTRAINT "HrEmployeeActionRecommendation_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrEmployeeActionRecommendation" ADD CONSTRAINT "HrEmployeeActionRecommendation_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrEmployeeActionRecommendation" ADD CONSTRAINT "HrEmployeeActionRecommendation_verifier_id_fkey" FOREIGN KEY ("verifier_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrEmployeeActionRecommendation" ADD CONSTRAINT "HrEmployeeActionRecommendation_approver_id_fkey" FOREIGN KEY ("approver_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrEmployeeActionRecommendation" ADD CONSTRAINT "HrEmployeeActionRecommendation_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrEmployeeActionRecommendation" ADD CONSTRAINT "HrEmployeeActionRecommendation_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrEmployeeActionRecommendation" ADD CONSTRAINT "HrEmployeeActionRecommendation_evaluation_id_fkey" FOREIGN KEY ("evaluation_id") REFERENCES "HrEmployeeEvaluation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrEmployeeActionRecommendationDetails" ADD CONSTRAINT "HrEmployeeActionRecommendationDetails_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrEmployeeActionRecommendationDetails" ADD CONSTRAINT "HrEmployeeActionRecommendationDetails_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrEmployeeActionRecommendationDetails" ADD CONSTRAINT "HrEmployeeActionRecommendationDetails_action_recommendatio_fkey" FOREIGN KEY ("action_recommendation_id") REFERENCES "HrEmployeeActionRecommendation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrEmployeeActionRecommendationAttachment" ADD CONSTRAINT "HrEmployeeActionRecommendationAttachment_action_recommenda_fkey" FOREIGN KEY ("action_recommendation_id") REFERENCES "HrEmployeeActionRecommendation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrEmployeeActionRecommendationAttachment" ADD CONSTRAINT "HrEmployeeActionRecommendationAttachment_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
