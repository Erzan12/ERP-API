import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import {
  buildFileUrl,
  MINIO_BUCKETS,
  minioClient,
} from 'src/config/minio/minio.config';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { TRANSACTION_TYPE } from 'src/utils/constants/transaction-type.constants';
import { RequestUser } from 'src/utils/types/request-user.interface';

@Injectable()
export class HrRequestCaseAttachmentService {
  constructor(private readonly prisma: PrismaService) {}

  // Helper for auth check
  private async assertHrAccess(userId: string) {
    const requestUser = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        employee: { include: { person: true, position: true } },
        user_roles: true,
      },
    });

    if (!requestUser?.employee?.person) {
      throw new BadRequestException('User does not exist.');
    }

    const allowedRoles = [
      'Administrator',
      'Super Administrator',
      'HR Administrator',
      'HR Manager',
      'HR Clerk',
      'HR Staff',
    ];
    const canView = requestUser.user_roles.some((role) =>
      allowedRoles.includes(role.role_name),
    );

    if (!canView) {
      throw new ForbiddenException(
        'You are not authorized to perform this action',
      );
    }

    return requestUser;
  }

  private async attachFilesForLeaveCase(
    params: {
      files: Express.Multer.File[];
      transaction_type: string;
      leave_request_id?: string;
      document_types?: string[];
      user_id?: string;
    },
    tx?: Prisma.TransactionClient,
  ) {
    const prisma = tx || this.prisma;
    const {
      files,
      transaction_type,
      leave_request_id,
      document_types,
      user_id,
    } = params;

    if (document_types && files.length !== document_types?.length) {
      throw new BadRequestException(
        'Files and document types count must match',
      );
    }

    const bucket = MINIO_BUCKETS.DOCUMENTS;

    // Upload each file to MinIO and build attachment records
    const data = await Promise.all(
      files.map(async (file) => {
        // Guard: catch missing buffer early
        if (!file.buffer) {
          throw new BadRequestException(
            `File "${file.originalname}" has no buffer. Ensure multer is using memoryStorage.`,
          );
        }

        const extension =
          file.originalname.split('.').pop()?.toLowerCase() || 'bin';
        const fileName = `time-case-documents/leave-request/${randomUUID()}.${extension}`;

        await minioClient.putObject(bucket, fileName, file.buffer, file.size, {
          'Content-Type': file.mimetype,
        });

        const fileUrl = buildFileUrl(bucket, fileName);

        return {
          transaction_type,
          leave_request_id,
          file_name: file.originalname,
          file_url: fileUrl,
          file_type: file.mimetype,
          file_size: file.size,
          uploaded_by: user_id,
        };
      }),
    );

    return prisma.hrRequestCaseAttachment.createMany({ data });
  }

  private async attachFilesForExtendedLeaveCase(
    params: {
      files: Express.Multer.File[];
      transaction_type: string;
      extended_leave_request_id?: string;
      document_types?: string[];
      user_id?: string;
    },
    tx?: Prisma.TransactionClient,
  ) {
    const prisma = tx || this.prisma;
    const {
      files,
      transaction_type,
      extended_leave_request_id,
      document_types,
      user_id,
    } = params;

    if (document_types && files.length !== document_types?.length) {
      throw new BadRequestException(
        'Files and document types count must match',
      );
    }

    const bucket = MINIO_BUCKETS.DOCUMENTS;

    // Upload each file to MinIO and build attachment records
    const data = await Promise.all(
      files.map(async (file) => {
        // Guard: catch missing buffer early
        if (!file.buffer) {
          throw new BadRequestException(
            `File "${file.originalname}" has no buffer. Ensure multer is using memoryStorage.`,
          );
        }

        const extension =
          file.originalname.split('.').pop()?.toLowerCase() || 'bin';
        const fileName = `time-case-documents/extended-leave-request/${randomUUID()}.${extension}`;

        await minioClient.putObject(bucket, fileName, file.buffer, file.size, {
          'Content-Type': file.mimetype,
        });

        const fileUrl = buildFileUrl(bucket, fileName);

        return {
          transaction_type,
          extended_leave_request_id,
          file_name: file.originalname,
          file_url: fileUrl,
          file_type: file.mimetype,
          file_size: file.size,
          uploaded_by: user_id,
        };
      }),
    );

    return prisma.hrRequestCaseAttachment.createMany({ data });
  }

  async uploadLeaveRequestDocs(
    leaveRequestId: string,
    user: RequestUser,
    files: Express.Multer.File[],
  ) {
    await this.assertHrAccess(user.id);

    const leaveRequest = await this.prisma.hrLeaveRequest.findUnique({
      where: { id: leaveRequestId },
    });

    if (!leaveRequest) {
      throw new NotFoundException('Leave Request does not exists');
    }

    const attachments = await this.attachFilesForLeaveCase({
      files,
      transaction_type: TRANSACTION_TYPE.LEAVE_REQUEST_DOC,
      leave_request_id: leaveRequest.id,
      user_id: user.id,
    });

    return {
      status: 'success',
      message: 'Attachments for this Leave Request uploaded',
      attachments,
    };
  }

  async uploadExtendedLeaveRequestDocs(
    extendedLeaveRequestId: string,
    user: RequestUser,
    files: Express.Multer.File[],
  ) {
    await this.assertHrAccess(user.id);

    const extendedLeaveRequest =
      await this.prisma.hrExtendedLeaveRequest.findUnique({
        where: { id: extendedLeaveRequestId },
      });

    if (!extendedLeaveRequest) {
      throw new NotFoundException('Leave Request does not exists');
    }

    const attachments = await this.attachFilesForExtendedLeaveCase({
      files,
      transaction_type: TRANSACTION_TYPE.EXTENDED_LEAVE_REQUEST,
      extended_leave_request_id: extendedLeaveRequest.id,
      user_id: user.id,
    });

    return {
      status: 'success',
      message: 'Attachments for this Extended Leave Request uploaded',
      attachments,
    };
  }
}
