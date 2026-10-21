import { Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { AttachmentUploadService } from './attachment-upload.service';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { ErCaseAttachmentController } from './module/er-case-attachment/er-case-attachment.controller';
import { ErCaseAttachmentService } from './module/er-case-attachment/er-case-attachment.service';
import { EvaluationMonitoringAttachmentService } from './module/evaluation-monitoring-attachment/evaluation-monitoring-attachment.service';

@Module({
  imports: [AuthModule],
  providers: [
    PrismaService,
    AttachmentUploadService,
    ErCaseAttachmentService,
    EvaluationMonitoringAttachmentService,
  ],
  controllers: [ErCaseAttachmentController],
})
export class AttachmentUploadModule {}
