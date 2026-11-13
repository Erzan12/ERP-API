import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { ManagerLeaveRequestPaginationDto } from 'src/utils/dtos/leave-request-pagination.dto';
import { RequestUser } from 'src/utils/types/request-user.interface';

@Injectable()
export class ManagerLeaveRequestService {
    constructor(
        private readonly prisma: PrismaService,
    ) {}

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
        };

        const [leaveRequests, total] = await Promise.all([
            this.prisma.hrLeaveRequest.findMany({
                where: whereCondition,
                skip: (page - 1) * limit,
                take: limit,
                include: {
                    employee: {
                        include: {
                        person: true,
                        position: true,
                        department: true,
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
            message: 'List of Leave Requests that needs to be Verified or Approved',
            count: total,
            page: currentPage,
            perPage: limit,
            // totalPages: Math.ceil(total / limit),
            leaveRequests,
        };
    }
}
