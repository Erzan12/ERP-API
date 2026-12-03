import {
  Controller,
  Param,
  ParseUUIDPipe,
  Put,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { HrRequestCaseAttachmentService } from './hr-request-case-attachment.service';
import { FilesInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { ApiPostResponse } from 'src/utils/helpers/swagger-response.helper';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';

@ApiTags('Attachment/Documents Upload - Time and Attendance')
@Controller({ path: 'hr-request-case-attachment', version: '2' })
export class HrRequestCaseAttachmentController {
  constructor(
    private readonly hrRequestCaseAttachmentService: HrRequestCaseAttachmentService,
  ) {}

  @Put('leave-request/:leaveRequestId/uploads')
  @UseInterceptors(
    FilesInterceptor('files', 5, {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        files: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
          nullable: true,
        },
      },
    },
  })
  @ApiOperation({ summary: 'Upload Attachments for Leave Request' })
  @ApiPostResponse('Attachment uploaded successfully')
  uploadLeaveRequestAttachment(
    @Param('leaveRequestId', ParseUUIDPipe) leaveRequestId: string,
    @SessionUser() user: RequestUser,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.hrRequestCaseAttachmentService.uploadLeaveRequestDocs(
      leaveRequestId,
      user,
      files,
    );
  }

  @Put('extended-leave-request/:extendedLeaveRequestId/uploads')
  @UseInterceptors(
    FilesInterceptor('files', 5, {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        files: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
          nullable: true,
        },
      },
    },
  })
  @ApiOperation({ summary: 'Upload Attachments for Extended Leave Request' })
  @ApiPostResponse('Attachment uploaded successfully')
  uploadExtendedLeaveRequestAttachment(
    @Param('extendedLeaveRequestId', ParseUUIDPipe)
    extendedLeaveRequestId: string,
    @SessionUser() user: RequestUser,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.hrRequestCaseAttachmentService.uploadExtendedLeaveRequestDocs(
      extendedLeaveRequestId,
      user,
      files,
    );
  }
}
