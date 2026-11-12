import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { CreateLeaveCreditDto, UpdateLeaveCreditDto } from './dto/leave-credit.dto';

@Injectable()
export class LeaveCreditService {
    constructor (private readonly prisma: PrismaService) {}

    // Helper for auth check
    private async assertHrAccess(userId: string) {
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

    async getLeaveCredits(
        user: RequestUser
    ) {
        await this.assertHrAccess(user.id);

        const leaveCredits = await this.prisma.hrLeaveCredits.findMany()

        return {
            status: 'success',
            message: 'Here is the list of Leave Credits',
            leaveCredits,
        };
    }

    async getLeaveCredit(
        leaveCreditId: string,
        user: RequestUser
    ) {
        await this.assertHrAccess(user.id);

        const leaveCredit = await this.prisma.hrLeaveCredits.findUnique({
            where: { id: leaveCreditId, is_active: true },
        });

        if (!leaveCredit) {
            throw new NotFoundException('Leave Credit does not exists');
        }

        return {
            status: 'success',
            message: 'Here is the Leave Credit',
            leaveCredit,
        };
    }

    async createLeaveCredit(
        dto: CreateLeaveCreditDto,
        user: RequestUser
    ) {
        const requestUser = await this.assertHrAccess(user.id);

        const existingLeaveCredit = await this.prisma.hrLeaveCredits.findFirst({
            where: { code: dto.code },
        });

        if (existingLeaveCredit) {
            throw new ConflictException('Leave Credit already exist');
        }

        const leaveCredit = await this.prisma.hrLeaveCredits.create({
            data: {
                code: dto.code,
                tenurity: dto.tenurity,
                base_credit: dto.base_credit,
                increment: dto.increment,
                max_credit: dto.max_credit,                
                is_office_based: dto.is_office_based,
                description: dto.description,
                created_by: user.id,
            },
        });

        const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
        const userPosition = requestUser.employee.position.name;

        return {
            status: 'success',
            message: 'Leave Credit created',
            leaveCredit,
            created_by: `${userName} - ${userPosition}`,
        };
    }

    async updateLeaveCredit(
        leaveCreditId: string,
        user: RequestUser,
        dto: UpdateLeaveCreditDto,
    ) {
        const requestUser = await this.assertHrAccess(user.id);

        const existingLeaveCredit = await this.prisma.hrLeaveCredits.findUnique({
            where: { id: leaveCreditId },
        });

        if (!existingLeaveCredit || existingLeaveCredit.is_active === false) {
            throw new BadRequestException(
                'Leave Credit does not exists or is inactive',
            );
        }

        const leaveCredit = await this.prisma.hrLeaveCredits.update({
            where: { id: leaveCreditId },
            data: {
                code: dto.code ?? existingLeaveCredit.code,
                tenurity: dto.tenurity ?? existingLeaveCredit.tenurity,
                base_credit: dto.base_credit ?? existingLeaveCredit.base_credit,
                increment: dto.increment ?? existingLeaveCredit.increment,
                max_credit: dto.max_credit ?? existingLeaveCredit.max_credit,
                is_office_based: dto.is_office_based ?? existingLeaveCredit.is_office_based,
                is_active: dto.is_active ?? existingLeaveCredit.is_active ?? existingLeaveCredit.is_active,
                description: dto.description ?? existingLeaveCredit.description,
                updated_by: user.id,
            },
        });

        const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
        const userPosition = requestUser.employee.position.name;

        return {
            status: 'success',
            message: 'Leave Credit updated',
            leaveCredit,
            updated_by: `${userName} - ${userPosition}`,
        };
    }
}
