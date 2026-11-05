import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { CreateEmployeeActionsDto } from './dto/employee-actions.dto';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { ControlNumberService } from 'src/jobs/control-number/control-number.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class EmployeeActionsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly controlNumberService: ControlNumberService,
    ) {}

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

    private async generate(
        db?: Prisma.TransactionClient,
    ) {
        const year = new Date().getFullYear();

        const controlNumber = await this.controlNumberService.getNextNumber(
            'HR_EMPLOYEE_ACTION',
            year,
            db,
        )

        // const caseCode = `EA-${year}-${String(controlNumber).padStart(4, '0')}`;

        return {
            controlNumber,
            // caseCode,
        };
    }

    async getActionRequests(
        user: RequestUser
    ) {
        await this.assertHrAccess(user.id);

        const recommendations = await this.prisma.hrEmployeeActionRecommendation.findMany({
           include: {
            employee: true,
            initiator: true,
            evaluation: true,
            recommendation_details: true,
            action_recommendation_attachment: true,
           } 
        })

        if (recommendations.length === 0) {
            throw new NotFoundException('No recommendations found.');
        }

        return {
            status: 'success',
            message: 'Here is the list of Recommendations.',
            recommendations,
        };
    }

    async createActionRequest(
       dto: CreateEmployeeActionsDto,
       user: RequestUser, 
    ) {
        await this.assertHrAccess(user.id);

        return this.prisma.$transaction(async (tx) => {
            const existingEvaluation = await this.prisma.hrEmployeeEvaluation.findUnique({
                where: { id: dto.evaluation_id },
            });

            if (!existingEvaluation || existingEvaluation.is_active === false) {
                throw new NotFoundException('Evaluation does not exists or is inactive.');
            }

            const existingCompany = await this.prisma.company.findUnique({
                where: { id: dto.company_id },
            });

            if (!existingCompany || existingCompany.is_active === false) {
                throw new NotFoundException('Company does not exists or is inactive.');
            }

            const existingEmployee = await this.prisma.employee.findUnique({
                where: { id: dto.employee_id },
                include: {
                    person: {
                        select: {
                            first_name: true,
                            middle_name: true,
                            last_name: true,
                            suffix: true,
                        },
                    },
                },
            });

            if (!existingEmployee) {
                throw new NotFoundException('Employee does not exists.');
            }

            const { first_name, middle_name, last_name, suffix } = existingEmployee.person;

            const employeeName = [first_name, middle_name, last_name, suffix]
                .filter(Boolean)
                .join(' ');

            const existingInitiatorEmployee = await this.prisma.employee.findUnique({
                where: { id: dto.initiator_id },
            });

            if (!existingInitiatorEmployee) {
                throw new NotFoundException('Initiator Employee does not exists.');
            }

            const { controlNumber } = await this.generate(tx);

            const recommendation = await tx.hrEmployeeActionRecommendation.create({
                data: {
                    control_number: controlNumber,
                    company_id: dto.company_id,
                    employee_id: dto.employee_id,
                    initiator_id: dto.initiator_id,
                    evaluation_id: dto.evaluation_id,
                    recommendation_subject: dto.recommendation_subject,
                    review_path: dto.review_path,
                    others: dto.others,
                    employee_name: employeeName,
                    employee_group: existingEmployee.employee_type,
                    created_by: user.id,
                },
            });

            return {
                status: 'success',
                message: 'Employee Action Recommendation successfully created',
                recommendation,
            };
        })
    }
}
