import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { LeaveRequestStatus, Prisma, WorkflowActionType } from '@prisma/client';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { WORKFLOW_ENTITY } from 'src/utils/constants/workflow-entity.constants';
import { ManagerLeaveRequestPaginationDto } from 'src/utils/dtos/leave-request-pagination.dto';
import { RequestUser } from 'src/utils/types/request-user.interface';

@Injectable()
export class ManagerLeaveRequestService {
    constructor(
        private readonly prisma: PrismaService,
    ) {}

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

        const allowedRoles = [
            'Administrator',
            'Super Administrator',
            'Manager',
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

    async getManagerLeaveRequests(
        user: RequestUser,
        dto: ManagerLeaveRequestPaginationDto,
    ) {
        const { search, status, groups, sortBy, order, page, perPage } = dto;

        // User/Employee Account check
        if (!user.employee_id) {
            throw new BadRequestException('Employee account not found');
        }

        // Pagination
        const currentPage = Math.max(1, Number(page) || 1);
        const limit = Math.min(100, Math.max(1, Number(perPage) || 10));
        const skip = (currentPage - 1) * limit;

        // Sorting
        const allowSortFields = ['created_by'];

        const safeSortBy = allowSortFields.includes(sortBy) ? sortBy : 'created_at';

        const safeOrder = order === 'asc' ? 'asc' : 'desc';

        const whereCondition: Prisma.HrLeaveRequestWhereInput = {
            is_active: true,
            OR: [
                {
                verifier_id: user.id,
                },
                {
                approver_id: user.id,
                },
            ],
            ...(groups && {
                employee: {
                employee_type: groups,
                },
            }),
            status: { in: [LeaveRequestStatus.for_approval, LeaveRequestStatus.for_verification, LeaveRequestStatus.draft]}
        };

        const [leaveRequests, total] = await Promise.all([
            this.prisma.hrLeaveRequest.findMany({
                where: whereCondition,
                skip: (page - 1) * limit,
                take: limit,
                include: {
                    category: {
                        select: {
                        id: true,
                        category_name: true,
                        },
                    },
                    hr_leave_dates: true,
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
                    reliever: {
                        select: {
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
                    },
                },
                orderBy: {
                    created_at: 'desc',
                },
            }),
            this.prisma.hrLeaveRequest.count({
                where: whereCondition,
            }),
        ]);

        return {
            status: 'success',
            message: 'List of Leave Requests that needs actions',
            count: total,
            page: currentPage,
            perPage: limit,
            // totalPages: Math.ceil(total / limit),
            leaveRequests,
        };
    }

    // async getManagerLeaveRequest(
    //     user: RequestUser,
    //     managerLeaveRequestId: string,
    // ) {
    //     // User/Employee Account check
    //     if (!user.employee_id) {
    //         throw new BadRequestException('Employee account not found');
    //     }

    //     const existingLeave = await this.prisma.hrLeaveRequest.findFirst({
    //         where: {
    //             id: managerLeaveRequestId,
    //             OR: [
    //                 {
    //                     verifier_id: user.id,
    //                 },
    //                 {
    //                     approver_id: user.id,
    //                 },
    //             ],
    //             is_active: true,
    //             status: { in: [LeaveRequestStatus.for_approval, LeaveRequestStatus.for_verification, LeaveRequestStatus.draft]}
    //         },
    //         include: {
    //             category: {
    //                 select: {
    //                     id: true,
    //                     category_name: true,
    //                 },
    //             },
    //             hr_leave_dates: true,
    //             employee: {
    //                 select: {
    //                     person: {
    //                         select: {
    //                             first_name: true,
    //                             middle_name: true,
    //                             last_name: true,
    //                         },
    //                     },
    //                     position: {
    //                         select: {
    //                             name: true,
    //                         },
    //                     },
    //                 },
    //             },
    //             reliever: {
    //                 select: {
    //                     employee: {
    //                         select: {
    //                             person: {
    //                                 select: {
    //                                     first_name: true,
    //                                     middle_name: true,
    //                                     last_name: true,
    //                                 },
    //                             },
    //                             position: {
    //                                 select: {
    //                                     name: true,
    //                                 },
    //                             },
    //                         },
    //                     },
    //                 },
    //             },
    //         },
    //     })

    //     if (!existingLeave) {
    //         throw new NotFoundException('Leave does not exists');
    //     }
    
    //     const workflowActions = await this.prisma.workflowAction.findMany({
    //         where: {
    //             actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
    //             actionable_id: existingLeave.id,
    //             action: {
    //                 in: [WorkflowActionType.verification, WorkflowActionType.approval],
    //             },
    //         },
    //         include: {
    //         acted_by_user: {
    //             select: {
    //                 id: true,
    //                     employee: {
    //                         select: {
    //                             person: {
    //                                 select: {
    //                                     first_name: true,
    //                                     middle_name: true,
    //                                     last_name: true,
    //                                 },
    //                             },
    //                             position: {
    //                                 select: {
    //                                     name: true,
    //                                 },
    //                             },
    //                         },
    //                     },
    //                 },
    //             },
    //         },
    //     });
    
    //     const verifier = workflowActions.find(
    //         (a) => a.action === WorkflowActionType.verification,
    //     );
    
    //     const approver = workflowActions.find(
    //         (a) => a.action === WorkflowActionType.approval,
    //     );
    
    //     const leave = {
    //         ...existingLeave,
    //         verifier: verifier?.acted_by_user ?? null,
    //         approver: approver?.acted_by_user ?? null,
    //     };
    
    //     return {
    //         status: 'success',
    //         message: 'Here is the Leave',
    //         leave,
    //     };
    // }

    async verifyLeaveRequest(managerLeaveRequestId: string, user: RequestUser) {
        const requestUser = await this.assertManagerAccess(user.id);

        return this.prisma.$transaction(async (tx) => {
            const existingLeave = await tx.hrLeaveRequest.findUnique({
                where: { id: managerLeaveRequestId },
            });

            if (!existingLeave || existingLeave.is_active === false) {
                throw new NotFoundException(
                    'Leave Request does not exists or is inactive',
                );
            }

            if (existingLeave.status !== LeaveRequestStatus.for_verification) {
                throw new BadRequestException(
                    'Invalid! status must be: for_verification',
                );
            }

            if (existingLeave.verifier_id !== user.id) {
                throw new BadRequestException(
                    'Invalid! User is not allowed to perform this: action verify',
                );
            }

            const verifyLeave = await tx.hrLeaveRequest.update({
                where: {
                    id: existingLeave.id,
                },
                data: {
                    status: LeaveRequestStatus.for_approval,
                    verifier_id: requestUser.id,
                    updated_by: requestUser.id,
                },
            });

            const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
            const userPosition = requestUser.employee.position.name;

            const currentVerificationStep = await tx.workflowAction.findFirst({
                where: {
                    actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
                    actionable_id: existingLeave.id,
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
                        title: 'Leave Request Verified',
                        message: 'You have verified this Leave Request',
                        user: `${userName} - ${userPosition}`,
                        role: 'verifier',
                    },
                },
            });

            return {
                status: 'success',
                message: 'Leave Request Verified',
                verifyLeave,
                verified_by: `${userName} - ${userPosition}`,
            };
        });
    }

    async approveLeaveRequest(managerLeaveRequestId: string, user: RequestUser) {
        const requestUser = await this.assertManagerAccess(user.id);

        return this.prisma.$transaction(async (tx) => {
            const existingLeave = await tx.hrLeaveRequest.findUnique({
                where: { id: managerLeaveRequestId },
            });

            if (!existingLeave || existingLeave.is_active === false) {
                throw new NotFoundException(
                    'Leave Request does not exists or is inactive',
                );
            }

            if (existingLeave.status !== LeaveRequestStatus.for_approval) {
                throw new BadRequestException('Invalid! status must be: for_approval');
            }

            if (existingLeave.approver_id !== user.id) {
                throw new BadRequestException(
                    'Invalid! User is not allowed to perform this action: approve',
                );
            }

            const approveLeave = await tx.hrLeaveRequest.update({
                where: { 
                    id: existingLeave.id 
                },
                data: {
                    status: LeaveRequestStatus.for_processing,
                    date_approved: new Date(),
                    approver_id: requestUser.id,
                    updated_by: requestUser.id,
                },
            });

            const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.first_name}`;
            const userPosition = requestUser.employee.position.name;

            const currentApprovalStep = await tx.workflowAction.findFirst({
                where: {
                    actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
                    actionable_id: existingLeave.id,
                    action: WorkflowActionType.approval,
                    acted_at: null,
                },
            });

            if (!currentApprovalStep) {
                throw new NotFoundException(
                    'NO pending approval workflow action found',
                );
            }

            await tx.workflowAction.update({
                where: { id: currentApprovalStep.id },
                data: {
                    acted_at: new Date(),
                    metadata: {
                        title: 'Leave Request Approved',
                        message: 'You have approved this Leave Request',
                        user: `${userName} - ${userPosition}`,
                        role: 'approver',
                    },
                },
            });

            return {
                status :'success',
                message: 'Leave Request Approved',
                approveLeave,
                approved_by: `${userName} - ${userPosition}`,
            };
        })
    }
}
