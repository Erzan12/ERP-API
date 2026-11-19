import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { CreateMyExtendedLeaveRequestWithDetailsDto } from './dto/my-extended-leaves.dto';
import { LeaveRequestStatus, WorkflowActionType } from '@prisma/client';
import { WORKFLOW_ENTITY } from 'src/utils/constants/workflow-entity.constants';

@Injectable()
export class MyExtendedLeavesService {
    constructor(private readonly prisma: PrismaService) {}

    async getMyExtendedLeave() {}

    async getMyExtendedLeaves() {}

    async createMyExtendedLeave(user: RequestUser, dto: CreateMyExtendedLeaveRequestWithDetailsDto) {
        const { extended_leave_request, extended_leave_dates } = dto;

        // User/Employee Account check
        const requestUser = await this.prisma.user.findUnique({
            where: { id: user.id },
            include: {
                employee: { include: { person: true, position: true } },
                user_roles: true,
            },
        });
    
        if (!requestUser) {
            throw new BadRequestException('User does not exist.');
        }

        return this.prisma.$transaction(async (tx) => {
            // Query first hte leave request to connect
            const existingLeaveRequest = await this.prisma.hrLeaveRequest.findFirst({
                where: {
                    id: dto.extended_leave_request.leave_request_id,
                    status: LeaveRequestStatus.processed,
                    is_active: true,
                },
                select: {
                    id: true,
                    employee_id: true,
                },
            });

            if (!existingLeaveRequest) {
                throw new BadRequestException(
                    'Leave request must be processed before extension can be created',
                );
            }

            if (extended_leave_dates.length === 0) {
                throw new BadRequestException('Extended leave dates cannot be empty');
            }

            if (extended_leave_dates.length === 0) {
                throw new BadRequestException('Extendeded leave dates cannot be empty');
            }

            const from = new Date(extended_leave_request.extension_date_from);
            const to = new Date(extended_leave_request.extension_date_to);

            const expectedDates: string[] = [];

            const current = new Date(from);
            while (current <= to) {
                expectedDates.push(current.toISOString().split('T')[0]);
                current.setDate(current.getDate() + 1);
            }

            const inputDates = extended_leave_dates.map(
                (d) => new Date(d.leave_date).toISOString().split('T')[0],
            );

            if (expectedDates.length !== inputDates.length) {
                throw new BadRequestException(
                    'Extended leave dates do not match the selected date range',
                );
            }

            const missingDates = expectedDates.filter((d) => !inputDates.includes(d));

            if (missingDates.length > 0) {
                throw new BadRequestException(
                    `Missing extended leave dates: ${missingDates.join(', ')}`,
                );
            }

            const uniqueDates = new Set(
                extended_leave_dates.map((d) => d.leave_date),
            );

            if (uniqueDates.size !== extended_leave_dates.length) {
                throw new BadRequestException(
                    'Duplicate extended leave dates detected',
                );
            }

            const no_of_days = extended_leave_dates.reduce(
                (sum, d) => sum + (d.fraction ?? 1),
                0,
            );

            const conflict = await tx.hrLeaveDates.findFirst({
                where: {
                    employee_id: existingLeaveRequest.employee_id,
                    leave_date: {
                        in: extended_leave_dates.map((d) => new Date(d.leave_date)),
                    },
                    hr_extended_leave_request: {
                        extended_leave_request_status: {
                            notIn: [
                                LeaveRequestStatus.cancelled,
                                LeaveRequestStatus.rejected,
                            ],
                        },
                    },
                },
            });

            if (conflict) {
                throw new BadRequestException(
                    'Conflicting leave date exists (active request already exist)',
                );
            }

            const extendedLeaveRequest =
                await this.prisma.hrExtendedLeaveRequest.create({
                    data: {
                        leave_request_id: extended_leave_request.leave_request_id,
                        reliever_id: extended_leave_request.reliever_id,
                        extension_date_from: new Date(
                            extended_leave_request.extension_date_from,
                        ),
                        extension_date_to: new Date(
                            extended_leave_request.extension_date_to,
                        ),
                        return_date: extended_leave_request.return_date
                            ? new Date(extended_leave_request.return_date)
                            : undefined,
                        verifier_id: dto.extended_leave_request.verifier_id,
                        approver_id: dto.extended_leave_request.approver_id,
                        // extended_leave_request_status:
                        //   extended_leave_request.extended_leave_request_status,
                        reason_for_extension: extended_leave_request.reason_for_extension,
                        contact_no_while_on_leave: extended_leave_request.contact_number,
                        address_while_on_leave: extended_leave_request.address_on_leave,
                        no_of_days: no_of_days,
                        hr_leave_dates: {
                            create: extended_leave_dates.map((d) => ({
                                leave_date: new Date(d.leave_date),
                                employee: {
                                    connect: { id: existingLeaveRequest.employee_id },
                                },
                                hr_leave_request: {
                                    connect: {
                                        id: existingLeaveRequest.id,
                                    },
                                },
                                leave_compensation: d.leave_compensation,
                                fraction: d.fraction ?? 1.0,
                            })),
                        },
                    },
                    include: {
                        hr_leave_dates: true,
                        reliever: true,
                    },
                });
            
            const [verifierUser, approverUser, currentUser] = await Promise.all([
                tx.user.findUnique({
                    where: {
                        id: extended_leave_request.verifier_id,
                    },
                    select: {
                        id: true,
                        employee: {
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
                }),

                tx.user.findUnique({
                    where: {
                        id: extended_leave_request.approver_id,
                    },
                    select: {
                        id: true,
                        employee: {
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
                }),

                tx.user.findUnique({
                    where: {
                        id: requestUser.id,
                    },
                    select: {
                        id: true,
                        employee: {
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
                }),
            ]);

            // build names
            const verifierName = verifierUser
                ? [
                    verifierUser.employee?.person?.first_name,
                    verifierUser.employee?.person?.middle_name,
                    verifierUser.employee?.person?.last_name,
                ]
                    .filter(Boolean)
                    .join(' ')
                : '';

            const approverName = approverUser
                ? [
                    approverUser.employee?.person?.first_name,
                    approverUser.employee?.person?.middle_name,
                    approverUser.employee?.person?.last_name,
                ]
                    .filter(Boolean)
                    .join(' ')
                : '';

            const creatorName = currentUser
                ? [
                    currentUser.employee?.person?.first_name,
                    currentUser.employee?.person?.middle_name,
                    currentUser.employee?.person?.last_name,
                ]
                    .filter(Boolean)
                    .join(' ')
                : '';
            
            // ADD WORKFLOW ACTION
            await tx.workflowAction.createMany({
                data: [
                    {
                        actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
                        actionable_id: extendedLeaveRequest.id,
                        action: WorkflowActionType.creation,
                        acted_by: requestUser.id,
                        acted_at: new Date(),
                        metadata: {
                            title: 'Extended Leave Request created',
                            message: 'You have created a new Extended Leave Request',
                            user: creatorName,
                            role: 'creator',
                        },
                    },
                    {
                        actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
                        actionable_id: extendedLeaveRequest.id,
                        action: WorkflowActionType.verification,
                        acted_by: extended_leave_request.verifier_id,
                        metadata: {
                            title: 'Verify Extended Leave Request',
                            message: 'You have a new Verify Request',
                            user: verifierName,
                            role: 'verifier',
                        },
                        acted_at: null,
                    },
                    {
                        actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
                        actionable_id: extendedLeaveRequest.id,
                        action: WorkflowActionType.approval,
                        acted_by: extended_leave_request.approver_id,
                        metadata: {
                            title: 'Approve Leave Request',
                            message: 'You have a new Approval Request',
                            user: approverName,
                            role: 'approver',
                        },
                        acted_at: null,
                    },
                ],
            });
    
            const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
            const userPosition = requestUser.employee.position.name;
    
            return {
                status: 'success',
                message: 'Extended Leave Request Createad',
                extendedLeaveRequest,
                created_by: `${userName} - ${userPosition}`,
            };
        });
    }

    async updateMyExtendedLeave() {}

    async submitMyExtendedLeave() {}

    async cancelMyExtendedLeave() {}
}
