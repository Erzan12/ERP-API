-- AlterTable
ALTER TABLE "HrRequestApproval" ADD COLUMN     "official_business_request_id" UUID;

-- AddForeignKey
ALTER TABLE "HrRequestApproval" ADD CONSTRAINT "HrRequestApproval_official_business_request_id_fkey" FOREIGN KEY ("official_business_request_id") REFERENCES "HrOfficialBusinessRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
