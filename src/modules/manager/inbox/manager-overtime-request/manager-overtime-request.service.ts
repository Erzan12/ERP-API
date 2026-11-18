import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { OvertimeStatus, Prisma, WorkflowActionType } from '@prisma/client';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { WORKFLOW_ENTITY } from 'src/utils/constants/workflow-entity.constants';
import { ManagerOvertimeRequestsPaginationDto } from 'src/utils/dtos/worktime-cases-pagination.dto';
import { RequestUser } from 'src/utils/types/request-user.interface';

@Injectable()
export class ManagerOvertimeRequestService {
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

    async getManagerOvertimeRequest(user: RequestUser, dto: ManagerOvertimeRequestsPaginationDto) {
        const { page, perPage } = dto;

        // User/Employee Account check
        if (!user.employee_id) {
        throw new BadRequestException('Employee account not found');
        }

        // Pagination
        const currentPage = Math.max(1, Number(page) || 1);
        const limit = Math.min(100, Math.max(1, Number(perPage) || 10));

        const whereCondition: Prisma.HrOvertimeRequestWhereInput = {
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

        const [overtimeRequests, total] = await Promise.all([
            this.prisma.hrOvertimeRequest.findMany({
                where: whereCondition,
                skip: (page - 1) * limit,
                take: limit,
                include: {
                    overtimeRate: {
                        select: {
                            id: true,
                            rate: true,
                        },
                    },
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
            this.prisma.hrOvertimeRequest.count({
                where: whereCondition,
            }),
        ]);

        return {
            status: 'success',
            message: 'List of Overtime Request that needs actions',
            count: total,
            page: currentPage,
            perPage: limit,
            overtimeRequests,
        };
    }

    async verifyOvertimeRequest(overtimeRequestId: string, user: RequestUser) {
        const requestUser = await this.assertManagerAccess(user.id);

        return this.prisma.$transaction(async (tx) => {
        const existingOvertimeRequest = await tx.hrOvertimeRequest.findUnique({
            where: { id: overtimeRequestId },
        });

        if (
            !existingOvertimeRequest ||
            existingOvertimeRequest.is_active === false
        ) {
            throw new NotFoundException(
            'Overtime Request does not exists or is inactive',
            );
        }

        if (existingOvertimeRequest.status !== OvertimeStatus.submitted) {
            throw new BadRequestException('Invalid! status must be: submitted');
        }

        if (existingOvertimeRequest.verifier_id !== requestUser.id) {
            throw new BadRequestException(
            'Invalid! User is not allowed to perform this action: verify',
            );
        }

        const verifyOvertimeRequest = await tx.hrOvertimeRequest.updateMany({
            where: { id: existingOvertimeRequest.id },
            data: {
            status: OvertimeStatus.verified,
            updated_by: requestUser.id,
            },
        });

        if (verifyOvertimeRequest.count === 0) {
            throw new BadRequestException('Update failed due to invalid status');
        }

        const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
        const userPosition = requestUser.employee.position.name;

        const currentVerificationStep = await tx.workflowAction.findFirst({
            where: {
            actionable_type: WORKFLOW_ENTITY.OVERTIME_REQUEST,
            actionable_id: existingOvertimeRequest.id,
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
                title: 'Overtime Request Verified',
                message: 'You have verified this Overtime Request',
                user: `${userName} - ${userPosition}`,
                role: 'verifier',
            },
            },
        });

        return {
            status: 'success',
            message: 'Overtime Request Verified',
            verifyOvertimeRequest,
            verified_by: `${userName} - ${userPosition}`,
        };
        });
    }

    async approveOvertimeRequest(overtimeRequestId: string, user: RequestUser) {
        const requestUser = await this.assertManagerAccess(user.id);

        return this.prisma.$transaction(async (tx) => {
            const existingOvertimeRequest = await tx.hrOvertimeRequest.findUnique({
                where: { id: overtimeRequestId },
            });

            if (
                !existingOvertimeRequest ||
                existingOvertimeRequest.is_active === false
            ) {
                throw new NotFoundException(
                'Overtime Request does not exists or is inactive',
                );
            }

            if (existingOvertimeRequest.status !== OvertimeStatus.verified) {
                throw new BadRequestException('Invalid! status must be: verified');
            }

            if (existingOvertimeRequest.approver_id !== user.id) {
                throw new BadRequestException(
                'Invalid! User is not allowed to perform this action: approve',
                );
            }

            const approveOvertimeRequest = await tx.hrOvertimeRequest.updateMany({
                where: { id: existingOvertimeRequest.id },
                data: {
                status: OvertimeStatus.approved,
                updated_by: requestUser.id,
                },
            });

            if (approveOvertimeRequest.count === 0) {
                throw new BadRequestException('Update failed due to invalid status');
            }

            const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
            const userPosition = requestUser.employee.position.name;

            const currentApprovalStep = await tx.workflowAction.findFirst({
                where: {
                actionable_type: WORKFLOW_ENTITY.OVERTIME_REQUEST,
                actionable_id: existingOvertimeRequest.id,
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
                    title: 'Overtime Request Approved',
                    message: 'You have approved this Overtime Request',
                    user: `${userName} - ${userPosition}`,
                    role: 'approver',
                },
                },
            });

            return {
                status: 'success',
                message: 'Overtime Request Approved',
                approveOvertimeRequest,
                approved_by: `${userName} - ${userPosition}`,
            };
        });
    }
}
