-- CreateTable
CREATE TABLE "HrRequestCaseAttachment" (
    "id" UUID NOT NULL,
    "transaction_type" TEXT NOT NULL,
    "leave_request_id" UUID,
    "file_name" TEXT NOT NULL,
    "file_url" TEXT NOT NULL,
    "file_type" TEXT,
    "file_desc" TEXT,
    "file_size" INTEGER,
    "uploaded_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HrRequestCaseAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HrRequestCaseAttachment_leave_request_id_idx" ON "HrRequestCaseAttachment"("leave_request_id");

-- AddForeignKey
ALTER TABLE "HrRequestCaseAttachment" ADD CONSTRAINT "HrRequestCaseAttachment_leave_request_id_fkey" FOREIGN KEY ("leave_request_id") REFERENCES "HrLeaveRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
