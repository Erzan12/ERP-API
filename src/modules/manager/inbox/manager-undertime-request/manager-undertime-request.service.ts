import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { OvertimeStatus, Prisma, WorkflowActionType } from '@prisma/client';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { WORKFLOW_ENTITY } from 'src/utils/constants/workflow-entity.constants';
import { ManagerOfficialBusinessRequestsPaginationDto } from 'src/utils/dtos/manager-pagination.dto';
import { RequestUser } from 'src/utils/types/request-user.interface';

@Injectable()
export class ManagerUndertimeRequestService {
    constructor(private readonly prisma: PrismaService) {}

    // Helper for auth check
    private async assertManagerAccess(userId: string) {
        const requestUser = await this.prisma.user.findUnique({
            where: { id: userId },
            include: {
                employee: {
                    select: {
                        person: {
                            select: {
                                first_name: true,
                                middle_name: true,
                                last_name: true,
                            },
                        },
                        position: {
                            select: {
                                name: true,
                            },
                        },
                    },
                },
                user_roles: true,
            },
        });

        if (!requestUser?.employee?.person) {
            throw new BadRequestException('User does not exist.');
        }

        const allowedRoles = ['Administrator', 'Super Administrator', 'Manager'];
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

    async getManagerUndertimeRequest(
        user: RequestUser,
        dto: ManagerOfficialBusinessRequestsPaginationDto,
    ) {
        const { page, perPage } = dto;

        if (!user.employee_id) {
            throw new BadRequestException('Employee account not found');
        }

        await this.assertManagerAccess(user.id);

        // Pagination
        const currentPage = Math.max(1, Number(page) || 1);
        const limit = Math.min(100, Math.max(1, Number(perPage) || 10));

        const whereCondition: Prisma.HrUndertimeRequestWhereInput = {
            is_active: true,
            OR: [
                { 
                    verifier_id: user.id,
                },
                {
                    approver_id: user.id,
                },
            ],
            status: {
                in: [
                    OvertimeStatus.for_approval,
                    OvertimeStatus.for_verification,
                    OvertimeStatus.draft,
                ],
            },
        };

        const [undertimeRequests, total] = await Promise.all([
            this.prisma.hrUndertimeRequest.findMany({
                where: whereCondition,
                skip: (page - 1) * limit,
                take: limit,
                include: {
                    employee: {
                        select: {
                            person: {
                                select: {
                                    first_name: true,
                                    middle_name: true,
                                    last_name: true,
                                },
                            },
                            position: {
                                select: {
                                    name: true,
                                },
                            },
                        },
                    },
                },
                orderBy: {
                    created_at: 'desc',
                },
            }),
            this.prisma.hrUndertimeRequest.count({
                where: whereCondition,
            }),
        ]);

        return {
            status: 'success',
            message: 'List of Undertime Request that needs actions',
            count: total,
            page: currentPage,
            perPage: limit,
            undertimeRequests,
        };
    }

    async verifyUndertimeRequest(undertimeRequestId: string, user: RequestUser) {
        const requestUser = await this.assertManagerAccess(user.id);

        return this.prisma.$transaction(async (tx) => {
            const existingUndertimeRequest = await tx.hrUndertimeRequest.findUnique({
                where: { id: undertimeRequestId },
            });

            if (
                !existingUndertimeRequest ||
                existingUndertimeRequest.is_active === false
            ) {
                throw new NotFoundException(
                'Undertime Request does not exists or is inactive',
                );
            }

            if (existingUndertimeRequest.status !== OvertimeStatus.submitted) {
                throw new BadRequestException('Invalid! status must be: submitted');
            }

            if (existingUndertimeRequest.verifier_id !== requestUser.id) {
                throw new BadRequestException(
                    'Invalid! User is not allowed to perform this action: verify',
                );
            }

            const verifyUndertimeRequest = await tx.hrUndertimeRequest.updateMany({
                where: { id: existingUndertimeRequest.id },
                data: {
                    status: OvertimeStatus.verified,
                    updated_by: requestUser.id,
                },
            });

            if (verifyUndertimeRequest.count === 0) {
                throw new BadRequestException('Update failed due to invalid status');
            }

            const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
            const userPosition = requestUser.employee.position.name;

            const currentVerificationStep = await tx.workflowAction.findFirst({
                where: {
                    actionable_type: WORKFLOW_ENTITY.UNDERTIME_REQUEST,
                    actionable_id: existingUndertimeRequest.id,
                    action: WorkflowActionType.verification,
                    acted_at: null,
                },
            });

            if (!currentVerificationStep) {
                throw new NotFoundException(
                    'No pending verification workflow action found',
                );
            }

            await tx.workflowAction.update({
                where: { id: currentVerificationStep.id },
                data: {
                acted_at: new Date(),
                metadata: {
                    title: 'Undertime Request Verified',
                    message: 'You have verified this Undertime Request',
                    user: `${userName} - ${userPosition}`,
                    role: 'verifier',
                },
                },
            });

            return {
                status: 'success',
                message: 'Undertime Request Verified',
                verifyUndertimeRequest,
                verified_by: `${userName} - ${userPosition}`,
            };
        });
    }

    async approveUndertimeRequest(undertimeRequestId: string, user: RequestUser) {
        const requestUser = await this.assertManagerAccess(user.id);

        return this.prisma.$transaction(async (tx) => {
            const existingUndertimeRequest = await tx.hrUndertimeRequest.findUnique({
                where: { id: undertimeRequestId },
            });

            if (
                !existingUndertimeRequest ||
                existingUndertimeRequest.is_active === false
            ) {
                throw new NotFoundException(
                    'Undertime Request does not exists or is inactive',
                );
            }

            if (existingUndertimeRequest.status !== OvertimeStatus.verified) {
                throw new BadRequestException('Invalid! status must be verified');
            }

            if (existingUndertimeRequest.approver_id !== user.id) {
                throw new BadRequestException(
                    'Invalid! User is not allowed to perform this action: approve',
                );
            }

            const approveUndertimeRequest = await tx.hrUndertimeRequest.updateMany({
                where: { id: existingUndertimeRequest.id },
                data: {
                    status: OvertimeStatus.approved,
                    updated_by: requestUser.id,
                },
            });

            if (approveUndertimeRequest.count === 0) {
                throw new BadRequestException('Update failed due to invalid status');
            }

            const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
            const userPosition = requestUser.employee.position.name;

            const currentApprovalStep = await tx.workflowAction.findFirst({
                where: {
                    actionable_type: WORKFLOW_ENTITY.UNDERTIME_REQUEST,
                    actionable_id: existingUndertimeRequest.id,
                    action: WorkflowActionType.approval,
                    acted_at: null,
                },
            });

            if (!currentApprovalStep) {
                throw new NotFoundException(
                    'No pending approval workflow action found',
                );
            }

            await tx.workflowAction.update({
                where: { id: currentApprovalStep.id },
                data: {
                    acted_at: new Date(),
                    metadata: {
                        title: 'Undertime Request Approved',
                        message: 'You have approved this Undertime Request',
                        user: `${userName} - ${userPosition}`,
                        role: 'approver',
                    },
                },
            });

            return {
                status: 'success',
                message: 'Undertime Request Approved',
                approveUndertimeRequest,
                approved_by: `${userName} - ${userPosition}`,
            };
        });
    }
}
