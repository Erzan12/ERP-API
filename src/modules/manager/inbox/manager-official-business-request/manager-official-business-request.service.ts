import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { HrRequestApprovalStatus, OfficialBusinessStatus, Prisma } from '@prisma/client';
import { count } from 'console';
import { PrismaService } from 'src/config/prisma/prisma.service';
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
}
