import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { HrRequestApprovalStatus, OfficialBusinessStatus, Prisma, WorkflowActionType } from '@prisma/client';
import { count } from 'console';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { WORKFLOW_ENTITY } from 'src/utils/constants/workflow-entity.constants';
import { ManagerOfficialBusinessRequestsPaginationDto } from 'src/utils/dtos/manager-pagination.dto';
import { RequestUser } from 'src/utils/types/request-user.interface';

@Injectable()
export class ManagerOfficialBusinessRequestService {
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

    /**
     * Returns true when every approval row of the leave request is approved.
     * Accepts the transaction client so it sees the update made earlier in the same transaction.
     */
    private async areAllApprovalsApproved(
        tx: Prisma.TransactionClient,
        hrLeaveRequestId: string,
    ): Promise<boolean> {
        const notApprovedCount = await tx.hrRequestApproval.count({
            where: {
                leave_request_id: hrLeaveRequestId,
                status: { not: HrRequestApprovalStatus.approved },
            },
        });

        return notApprovedCount === 0;
    }

    async getManagerOfficialBusinessRequests(
        user: RequestUser,
        dto: ManagerOfficialBusinessRequestsPaginationDto,
    ) {
        const { groups, page, perPage } = dto;

        const requestUser = await this.assertManagerAccess(user.id);

        // User/Employee Account check
        if (!user.employee_id) {
            throw new BadRequestException('Employee account not found');
        }

        // Pagination
        const currentPage = Math.max(1, Number(page) || 1);
        const limit = Math.min(100, Math.max(1, Number(perPage) || 10));

        const whereCondition: Prisma.HrOfficialBusinessRequestWhereInput = {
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
            status: {
                in: [
                    OfficialBusinessStatus.for_approval,
                    OfficialBusinessStatus.for_verification,
                    OfficialBusinessStatus.draft,
                    OfficialBusinessStatus.pending,
                ],
            },
        };

        const [officialBusinesses, total] = await Promise.all([
            this.prisma.hrOfficialBusinessRequest.findMany({
                where: whereCondition,
                skip: (page - 1) * limit,
                take: limit,
                include: {
                    hr_ob_dates: true,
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
                    verifier: {
                        select: {
                            person: {
                                select: {
                                    first_name: true,
                                    middle_name: true,
                                    last_name: true,
                                },
                            },
                        },
                    },
                    approver: {
                        select: {
                            person: {
                                select: {
                                    first_name: true,
                                    middle_name: true,
                                    last_name: true,
                                },
                            },
                        },
                    },
                },
                orderBy: {
                    created_at: 'desc',
                },
            }),
            this.prisma.hrOfficialBusinessRequest.count({
                where: whereCondition,
            }),
        ]);

        return {
            status: 'success',
            message: 'List of Official Business Requests that needs actions',
            count: total,
            page: currentPage,
            perPage: limit,
            officialBusinesses,
        };
    }

    async verifyOfficialBusinessRequest(managerOfficialBusinessRequestId: string, user: RequestUser) {
        const requestUser = await this.assertManagerAccess(user.id);

        return this.prisma.$transaction(async (tx) => {
            const existingOfficialBusiness = await tx.hrOfficialBusinessRequest.findUnique({
                where: { id: managerOfficialBusinessRequestId },
            });

            if (!existingOfficialBusiness || existingOfficialBusiness.is_active === false) {
                throw new NotFoundException(
                    'Official Business Request does not exists or is inactive',
                );
            }

            if (existingOfficialBusiness.status !== OfficialBusinessStatus.for_verification) {
                throw new BadRequestException(
                    'Invalid! status must be: for_verification',
                );
            }

            if (existingOfficialBusiness.verifier_id !== user.id) {
                throw new BadRequestException(
                    'Invalid! User is not allowed to perform this action: verify',
                );
            }

            const verifyOfficialBusiness = await tx.hrOfficialBusinessRequest.update({
                where: {
                    id: existingOfficialBusiness.id,
                },
                data: {
                    status: OfficialBusinessStatus.for_approval,
                    verifier_id: requestUser.id,
                    updated_by: requestUser.id,
                },
            });

            const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
            const userPosition = requestUser.employee.position.name;

            const currentVerificationStep = await tx.workflowAction.findFirst({
                where: {
                    actionable_type: WORKFLOW_ENTITY.OFFICIAL_BUSINESS_REQUEST,
                    actionable_id: existingOfficialBusiness.id,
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
                        title: 'Official Business Request Verified',
                        message: 'You have verified this Official Business Request',
                        user: `${userName} - ${userPosition}`,
                        role: 'verifier',
                    },
                },
            });

            return {
                status: 'success',
                message: 'Official Business Request Verified',
                verifyOfficialBusiness,
                verified_by: `${userName} - ${userPosition}`,
            };
        });
    }

    async approveOfficialBusinessRequest(managerOfficialBusinessRequestId: string, user: RequestUser) {
        const requestUser = await this.assertManagerAccess(user.id);

        return this.prisma.$transaction(async (tx) => {
            const existingOfficialBusiness = await tx.hrOfficialBusinessRequest.findUnique({
                where: { id: managerOfficialBusinessRequestId },
            });

            if (!existingOfficialBusiness || existingOfficialBusiness.is_active === false) {
                throw new NotFoundException(
                    'Official Business Request does not exists or is inactive',
                );
            }

            if (existingOfficialBusiness.status !== OfficialBusinessStatus.pending) {
                throw new BadRequestException('Invalid! status must be: pending');
            }

            // The current user must have an approval row for this request
            const myApproval = await tx.hrRequestApproval.findFirst({
                where: {
                    official_business_request_id: existingOfficialBusiness.id,
                    approver_id: requestUser.id,
                },
            });

            if (!myApproval) {
                throw new BadRequestException(
                    'Invalid! User is not an approver of this official business request',
                );
            }

            if (myApproval.status !== HrRequestApprovalStatus.pending) {
                throw new BadRequestException(
                    `You have already acted on this request (status: ${myApproval.status})`,
                );
            }

            // OPTIONAL: enforce approval order by sequence (0 first, then 1, ...)
            // const earlierPending = await tx.hrRequestApproval.count({
            //   where: {
            //     official_business_request_id: existingOfficialBusiness.id,
            //     sequence: { lt: myApproval.sequence },
            //     status: { not: HrRequestApprovalStatus.approved },
            //   },
            // });
            // if (earlierPending > 0) {
            //   throw new BadRequestException('A previous approver must approve first');
            // }

            await tx.hrRequestApproval.update({
                where: { id: myApproval.id },
                data: {
                    status: HrRequestApprovalStatus.approved,
                    approved_at: new Date(),
                    updated_by: requestUser.id,
                },
            });

            // Only finalize the leave request when ALL approvers have approved
            const allApproved = await this.areAllApprovalsApproved(
                tx,
                existingOfficialBusiness.id,
            );

            const officialBusiness = await tx.hrOfficialBusinessRequest.update({
                where: {
                    id: existingOfficialBusiness.id,
                },
                data: allApproved
                    ? {
                        status: OfficialBusinessStatus.approved,
                        date_approved: new Date(),
                        updated_by: requestUser.id,
                      }
                    : {
                        // still waiting on other approvers: keep status and stage as they are
                        updated_by: requestUser.id,
                      },
                include: {
                    approvals: {
                        orderBy: {
                            sequence: 'asc',
                        },
                    },
                },
            });

            const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
            const userPosition = requestUser.employee.position.name;

            return {
                status: 'success',
                message: allApproved
                    ? 'Leave Request Approved'
                    : 'Your approval was recorded. Waiting for the remaining approvers(s)',
                fullyApproved: allApproved,
                approvedOfficialBusiness: officialBusiness,
                approved_by: `${userName} - ${userPosition}`,
            };
        });
    }
}
