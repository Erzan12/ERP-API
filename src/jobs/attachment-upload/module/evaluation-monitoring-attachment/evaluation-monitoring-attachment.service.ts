import { BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { buildFileUrl, MINIO_BUCKETS, minioClient } from 'src/config/minio/minio.config';
import { PrismaService } from 'src/config/prisma/prisma.service';

@Injectable()
export class EvaluationMonitoringAttachmentService {
    constructor(private readonly prisma: PrismaService) {}

    async attachFiles(
        params: {
            attachments?: Express.Multer.File[];
            transaction_type: string;
            evaluation_monitoring_id: string;
            document_types?: string[];
            user_id?: string;
        },
        tx?: Prisma.TransactionClient,
    ) {
        const prisma = tx || this.prisma;
        const { attachments, transaction_type, evaluation_monitoring_id, document_types, user_id } =
            params;

        if (!attachments) {
            return null;
        } 

        const avatarOptional: string | null = null;

        if (document_types && attachments.length !== document_types.length) {
            throw new BadRequestException(
            'Files and document types count must match',
            );
        }

        const bucket = MINIO_BUCKETS.DOCUMENTS;

        // Upload each file to MinIO and build attachment records
        const data = await Promise.all(
            attachments.map(async (file) => {
            // Guard: catch missing buffer early
            if (!file.buffer) {
                throw new BadRequestException(
                `File "${file.originalname}" has no buffer. Ensure multer is using memoryStorage.`,
                );
            }

            const extension =
                file.originalname.split('.').pop()?.toLowerCase() || 'bin';
            const fileName = `evaluation-monitoring-documents/${randomUUID()}.${extension}`;

            try {
                await minioClient.putObject(bucket, fileName, file.buffer, file.size, {
                    'Content-Type': file.mimetype,
                });
            } catch (error) {
                console.error('MinIO upload failed:', error);
                
                throw new InternalServerErrorException('Failed to upload attachment');
            }

            const fileUrl = buildFileUrl(bucket, fileName);

            return {
                transaction_type,
                evaluation_monitoring_id,
                file_name: file.originalname,
                file_url: fileUrl,
                file_desc: file.mimetype,
                file_size: file.size,
                // document_type: document_types?.[i] ?? null,
                // created_by: user_id,
            };
            }),
        );

        return prisma.hrEvaluationAttachment.createMany({ data });
    }
}
