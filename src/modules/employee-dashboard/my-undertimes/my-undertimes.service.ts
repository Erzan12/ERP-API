import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { EmployeeType, EmploymentHistoryType, OvertimeStatus, Prisma, WorkflowActionType } from '@prisma/client';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { UndertimeCasesService } from 'src/modules/hris/time-and-attendance-cases/undertime-cases/undertime-cases.service';
import { WORKFLOW_ENTITY } from 'src/utils/constants/workflow-entity.constants';
import { UndertimeRequestsPaginationDto } from 'src/utils/dtos/worktime-cases-pagination.dto';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { CreateMyUndertimeRequestDto, UpdateMyUndertimeRequestDto } from './dto/my-undertimes.dto';
import { OvertimeCasesService } from 'src/modules/hris/time-and-attendance-cases/overtime-cases/overtime-cases.service';

@Injectable()
export class MyUndertimesService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly undertimeCaseService: UndertimeCasesService,
        private readonly overtimeCaseService: OvertimeCasesService,
    ) {}

    // Combine ot_date with the time\
    private combineDateAndTime(date: string, time: string): Date {
        return new Date(`${date}T${time}`);
    }

    // Calculate total hours based on time from and time to
    private calculateTotalHours(timeFrom: string, timeTo: string): number {
        const [fromHour, fromMinute, fromSecond] = timeFrom.split(':').map(Number);
        const [toHour, toMinute, toSecond] = timeTo.split(':').map(Number);

        const from = new Date();
        from.setHours(fromHour, fromMinute, fromSecond, 0);

        const to = new Date();
        to.setHours(toHour, toMinute, toSecond, 0);

        // Handle overnight OT (e.g. 22:00 -> 02:00)
        if (to < from) {
        to.setDate(to.getDate() + 1);
        }

        const diffMs = to.getTime() - from.getTime();

        return Number((diffMs / (1000 * 60 * 60)).toFixed(2));
    }

    private formatTime(date: Date | null): string {
        if (!date) {
        throw new Error('Time is required');
        }

        return date.toTimeString().slice(0, 8);
    }

    async getMyUndertimes(user: RequestUser, dto: UndertimeRequestsPaginationDto) {
       const {
            search,
            date_filed_from,
            date_filed_to,
            employee_id,
            sortBy,
            order,
            page,
            perPage,
        } = dto;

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
    
        const skip = (page - 1) * perPage;
    
        const whereCondition: Prisma.HrUndertimeRequestWhereInput = {
            is_active: true,
        };

        if (dto.show_by_status?.length) {
            whereCondition.status = {
                in: dto.show_by_status,
            };
        } else if (dto.status) {
            whereCondition.status = dto.status as OvertimeStatus;
        }

        const whereConditions: Prisma.HrUndertimeRequestWhereInput = {};

        if (search) {
            const terms = search.split(' ');

            whereConditions.OR = terms.flatMap((term) => [
                {
                employee: {
                    person: {
                    first_name: { contains: term, mode: 'insensitive' },
                    },
                },
                },
                {
                employee: {
                    person: {
                    last_name: { contains: term, mode: 'insensitive' },
                    },
                },
                },
            ]);

            const today = new Date();

            //  End of today
            today.setHours(23, 59, 59, 999);

            if (date_filed_from || date_filed_to) {
                const dateFilter: Prisma.DateTimeFilter = {};

                if (date_filed_from) {
                    dateFilter.gte = new Date(date_filed_from);
                }

                if (date_filed_to) {
                    const endDate = new Date(date_filed_to);

                    //  Dont allow dates beyond today
                    if (endDate > today) {
                        dateFilter.lte = today;
                    } else {
                        endDate.setHours(23, 59, 59, 999);
                        dateFilter.lte = endDate;
                    }
                } else {
                    // If no "to" is supplied, default to today
                    dateFilter.lte = today;
                }

                whereConditions.date_filed = dateFilter;
            }

            await this.prisma.employee.findFirst({
                where: { id: employee_id },
                include: {
                    undertimes: true,
                },
            });
        
            if (employee_id) {
                const existingEmployee = await this.prisma.employee.findFirst({
                    where: {
                        id: employee_id,
                    },
                });
        
                if (!existingEmployee) {
                    throw new NotFoundException('Employee does not exist');
                }
        
                whereCondition.employee_id = employee_id;
            }

            const allowSortFields = ['created_by'];

            const safeSortBy = allowSortFields.includes(sortBy) ? sortBy : 'created_at';

            const [total, undertimes] = await this.prisma.$transaction([
                this.prisma.hrUndertimeRequest.count({
                    where: {
                        ...whereCondition,
                        ...whereConditions,
                    },
                }),
                this.prisma.hrUndertimeRequest.findMany({
                    where: {
                        ...whereCondition,
                        ...whereConditions
                    },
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
                                user_location: {
                                    select: {
                                        location_name: true,
                                    },
                                },
                                vessel: {
                                    select: {
                                        name: true,
                                    },
                                },
                            },
                        },
                    },
                    skip,
                    take: perPage,
                    orderBy: {
                        [safeSortBy]: order,
                    },
                }),
            ]);

            const undertimeIds = undertimes.map((l) => l.id);

            const workflowActions = await this.prisma.workflowAction.findMany({
                where: {
                    actionable_type: WORKFLOW_ENTITY.OVERTIME_REQUEST,
                    actionable_id: {
                        in: undertimeIds,
                    },
                    action: {
                        in: ['verification', 'approval'],
                    },
                },
                include: {
                    acted_by_user: {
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
                    },
                },
            });

            const formattedUndertimes = undertimes.map((undertime) => {
                const verifier = workflowActions.find(
                    (a) => a.actionable_id === undertime.id && a.action === 'verification',
                );
                const approver = workflowActions.find(
                    (a) => a.actionable_id === undertime.id && a.action === 'approval',
                );
                return {
                    ...undertime,
                    verifier: verifier?.acted_by_user ?? null,
                    approver: approver?.acted_by_user ?? null,
                };
            });

            return {
                status: 'success',
                message: 'List of My Undertime Request',
                count: total,
                page,
                perPage,
                undertimes: formattedUndertimes,
            };
        }
    }

    async getMyUndertime(user: RequestUser, myUndertimeRequestId: string) {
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

        try {
            const undertimeRequest = await this.prisma.hrUndertimeRequest.findUnique({
                where: { id: myUndertimeRequestId, is_active: true },
                include: {
                    employee: {
                        select: {
                            id: true,
                            employee_id: true,
                            person: {
                                select: {
                                    first_name: true,
                                    middle_name: true,
                                    last_name: true,
                                },
                            },
                            position: {
                                select: {
                                    id: true,
                                    name: true,
                                },
                            },
                            department: {
                                select: {
                                    id: true,
                                    name: true,
                                },
                            },
                        },
                    },
                },
            });

            if (!undertimeRequest) {
                throw new NotFoundException('Overtime Request not found');
            }

            const workflowActions = await this.prisma.workflowAction.findMany({
                where: {
                actionable_type: WORKFLOW_ENTITY.UNDERTIME_REQUEST,
                actionable_id: undertimeRequest.id,
                action: {
                    in: ['verification', 'approval'],
                },
                },
                include: {
                    acted_by_user: {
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
                    },
                },
            });

            const verifier = workflowActions.find((a) => a.action === 'verification');

            const approver = workflowActions.find((a) => a.action === 'approval');

            const undertime = {
                ...undertimeRequest,
                verifier: verifier?.acted_by_user ?? null,
                approver: approver?.acted_by_user ?? null,
            };

            return {
                status: 'success',
                message: 'Here is the Undertime Request',
                undertimeRequest: undertime,
            };
        } catch (e) {
            if (e instanceof NotFoundException) {
                throw e;
            }
        }
    }

    async createMyUndertime(user: RequestUser, dto: CreateMyUndertimeRequestDto) {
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

        return await this.prisma.$transaction(async (tx) => {
            const { controlNumber, caseCode } =
            await this.undertimeCaseService.sharedCodeGenenator(tx);
            // if (dto.date_filed === null) {
            //   throw new BadRequestException('Date file cannot be empty!');
            // }
    
            if (dto.undertime_date === null) {
                throw new BadRequestException('OT Date cannot be empty!');
            }
    
            if (dto.time_from === null) {
                throw new BadRequestException('Time from cannot be empty');
            }
    
            if (dto.time_to === null) {
                throw new BadRequestException('Time to cannot be empty');
            }
    
            const employee = await tx.employee.findUnique({
                where: {
                    id: requestUser.employee_id,
                },
                select: {
                    id: true,
                    employee_type: true,
                    user_location_id: true,
                    vessel_id: true,
                    employment_history: true,
                    salary_grade: true,
                },
            });
    
            if (!employee) {
                throw new NotFoundException('Employee not found');
            }
    
            const conflict = await tx.hrUndertimeRequest.findFirst({
                where: {
                    employee_id: requestUser.id,
                    undertime_date: new Date(dto.undertime_date),
                    status: {
                        notIn: [OvertimeStatus.cancelled, OvertimeStatus.rejected],
                    },
                },
            });
    
            if (conflict) {
                throw new ConflictException(
                    'Conflicting OT Date exist (active request already exist)',
                );
            }
    
            const vesselId: string | null = null;
            let userLocationId: string | null = null;
    
            // console.log(employee.employee_type);
            // console.log(EmployeeType.land_based);
            // console.log(await this.getCurrentEmploymentValue(
            //     employee_id,
            //     EmploymentHistoryType.employee_location,
            // ));
    
            if (EmployeeType.land_based) {
                userLocationId =
                    await this.overtimeCaseService.getCurrentEmploymentValue(
                        requestUser.employee_id,
                        EmploymentHistoryType.user_location,
                    );
        
                // console.log('Assigned userLocationId:', userLocationId);
        
                if (!userLocationId) {
                    throw new BadRequestException(
                        'Employee has no assigned work location.',
                    );
                }
            }
    
            const salaryGradeId =
                await this.overtimeCaseService.getCurrentEmploymentValue(
                    requestUser.employee_id,
                    EmploymentHistoryType.salary_grade,
                );
    
            if (!salaryGradeId) {
                throw new BadRequestException('Employee has no assigned salary grade.');
            }
    
            const workingDays = EmployeeType.land_based ? 26.08 : 30;
    
            const monthlySalary = Number(employee.salary_grade?.rate);
    
            const dailyRate = monthlySalary / workingDays;
    
            const hourlyRate = dailyRate / 8;
    
            const perMinuteRate = hourlyRate / 60;
    
            // if (employee.employee_type === EmployeeType.sea_based) {
            //   vesselId = await this.getCurrentEmploymentValue(
            //       employee_id,
            //       EmploymentHistoryType.vessel,
            //   );
    
            //   if (!vesselId) {
            //       throw new BadRequestException(
            //           'Employee has no assigned vessel.',
            //       );
            //   }
            // }
    
            if (vesselId) {
                const vessel = await tx.vessel.findUnique({
                    where: { id: vesselId },
                });
        
                if (!vessel) {
                    throw new BadRequestException('Invalid vessel.');
                }
            }
    
            // if (userLocationId) {
            //   const location = await this.prisma.userLocation.findUnique({
            //     where: { id: userLocationId },
            //   });
    
            //   if (!location) {
            //     throw new BadRequestException('Invalid work location.');
            //   }
            // }
    
            const totalHours = this.overtimeCaseService.calculateTotalHours(
                dto.time_from ?? '',
                dto.time_to ?? '',
            );
    
            const totalMinutes = totalHours * 60;
    
            const basicPay = totalMinutes * perMinuteRate;
    
            const timeFrom = this.overtimeCaseService.combineDateAndTime(
                dto.undertime_date,
                dto.time_from!,
            );
    
            const timeTo = this.overtimeCaseService.combineDateAndTime(
                dto.undertime_date,
                dto.time_to!,
            );
    
            // Overnight OT (22:00 -> 02:00)
            if (timeTo < timeFrom) {
            timeTo.setDate(timeTo.getDate() + 1);
            }
    
            const undertimeRequest = await tx.hrUndertimeRequest.create({
                data: {
                    employee_id: requestUser.employee_id,
                    control_number: controlNumber,
                    case_code: caseCode,
                    user_location_id: userLocationId,
                    date_filed: new Date(),
                    undertime_date: new Date(dto.undertime_date),
                    verifier_id: dto.verifier_id,
                    approver_id: dto.approver_id,
                    time_from: timeFrom,
                    time_to: timeTo,
                    total_hours: totalHours,
                    reason: dto.reason,
                    created_by: user.id,
                },
            });
    
            //query users first
            const [verifierUser, approverUser, currentUser] = await Promise.all([
                tx.user.findUnique({
                    where: {
                        id: dto.verifier_id,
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
                        id: dto.approver_id,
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
    
            // Add workflow action
            await tx.workflowAction.createMany({
                data: [
                    {
                        actionable_type: WORKFLOW_ENTITY.UNDERTIME_REQUEST,
                        actionable_id: undertimeRequest.id,
                        action: WorkflowActionType.creation,
                        acted_by: requestUser.id,
                        metadata: {
                            title: 'Undertime Request created',
                            message: 'You have created a new Undertime Request',
                            user: creatorName,
                            role: 'creator',
                        },
                    },
        
                    ...(dto.verifier_id
                    ? [{
                            actionable_type: WORKFLOW_ENTITY.UNDERTIME_REQUEST,
                            actionable_id: undertimeRequest.id,
                            action: WorkflowActionType.verification,
                            acted_by: dto.verifier_id,
                            metadata: {
                                title: 'Verify Undertime Request',
                                message: 'You have new Verify Request',
                                user: verifierName,
                                role: 'verifier',
                            },
                            acted_at: null,
                        }]
                    : []),
                    
                    ...(dto.approver_id
                    ? [{
                            actionable_type: WORKFLOW_ENTITY.UNDERTIME_REQUEST,
                            actionable_id: undertimeRequest.id,
                            action: WorkflowActionType.approval,
                            acted_by: dto.approver_id,
                            metadata: {
                                title: 'Approve Undertime Request',
                                message: 'You have a new Approval Request',
                                user: approverName,
                                role: 'approver',
                            },
                            acted_at: null,
                        }]
                    : [])
                ],
            });
    
            const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
            const userPosition = requestUser.employee.position.name;
    
            // Format time in api response
            const response = {
                ...undertimeRequest,
                time_from: undertimeRequest.time_from?.toISOString().slice(11, 19),
                time_to: undertimeRequest.time_to?.toISOString().slice(11, 19),
            };
    
            return {
                status: 'success',
                message: 'Overtime Request created',
                overtimeRequest: response,
                created_by: `${userName} - ${userPosition}`,
            };
        });
    }

    async updateMyUndertime(
        user: RequestUser,
        dto: UpdateMyUndertimeRequestDto,
        myUndertimeId: string,
    ) {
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

        return await this.prisma.$transaction(async (tx) => {
            const existingUndertimeRequest = await tx.hrUndertimeRequest.findFirst({
                where: {
                    id: myUndertimeId,
                    is_active: true,
                    status: {
                        notIn: [OvertimeStatus.cancelled, OvertimeStatus.rejected],
                    },
                },
                include: {
                    employee: {
                        include: {
                        salary_grade: true,
                        },
                    },
                },
            });

            if (!existingUndertimeRequest) {
                throw new NotFoundException('Undertime request not found');
            }

            const undertimeDate = dto.undertime_date
                ? new Date(dto.undertime_date)
                : existingUndertimeRequest.undertime_date;

            const timeFromString =
                dto.time_from ?? this.formatTime(existingUndertimeRequest.time_from);

            const timeToString =
                dto.time_to ?? this.formatTime(existingUndertimeRequest.time_to);

            const conflict = await tx.hrUndertimeRequest.findFirst({
                where: {
                    employee_id: existingUndertimeRequest.employee_id,
                    undertime_date: undertimeDate,
                    is_active: true,
                    status: {
                        notIn: [OvertimeStatus.cancelled, OvertimeStatus.rejected],
                    },
                    NOT: {
                        id: myUndertimeId,
                    },
                },
            });

            if (conflict) {
                throw new ConflictException(
                'Conflicting UT Date exist (active request already exist)',
                );
            }

            const salaryGradeId = await this.undertimeCaseService.getCurrentEmploymentValue(
                existingUndertimeRequest?.employee_id ?? '',
                EmploymentHistoryType.salary_grade,
            );

            if (!salaryGradeId) {
                throw new BadRequestException('Employee has no assigned salary grade.');
            }

            const totalHours = this.calculateTotalHours(timeFromString, timeToString);

            const overtimeDateString = undertimeDate.toISOString().split('T')[0];

            const timeFrom = this.combineDateAndTime(
                overtimeDateString,
                timeFromString,
            );

            const timeTo = this.combineDateAndTime(overtimeDateString, timeToString);

            // Overnight OT (22:00 -> 02:00)
            if (timeTo < timeFrom) {
                timeTo.setDate(timeTo.getDate() + 1);
            }

            const updateUndertimeRequest = await tx.hrUndertimeRequest.update({
                where: { id: existingUndertimeRequest.id },
                    data: {
                    user_location_id:
                        dto.user_location_id ?? existingUndertimeRequest.user_location_id,
                    undertime_date: dto.undertime_date
                        ? new Date(dto.undertime_date)
                        : existingUndertimeRequest.undertime_date,
                    time_from: timeFrom,
                    time_to: timeTo,
                    total_hours: totalHours ?? existingUndertimeRequest.total_hours,
                    reason: dto.reason ?? existingUndertimeRequest.reason,
                    verifier_id: dto.verifier_id ?? existingUndertimeRequest.verifier_id,
                    approver_id: dto.approver_id ?? existingUndertimeRequest.approver_id,
                    updated_by: user.id,
                },
            });

            // Workflow Logic Fetch current pending workflow routing lines
            const pendingWorkflowActions = await tx.workflowAction.findMany({
                where: {
                    actionable_type: WORKFLOW_ENTITY.UNDERTIME_REQUEST,
                    actionable_id: existingUndertimeRequest.id,
                    action: {
                        in: [WorkflowActionType.verification, WorkflowActionType.approval],
                    },
                    acted_at: null,
                },
            });

            const currentVerificationStep = pendingWorkflowActions.find(
                (a) => a.action === WorkflowActionType.verification,
            );

            const currentApprovalStep = pendingWorkflowActions.find(
                (a) => a.action === WorkflowActionType.approval,
            );

            // Handle verifier update/patch
            if (dto.verifier_id) {
                // Fetch name from User table (since WorkflowAction.acted_by maps to User)
                const targetUser = await tx.user.findUnique({
                    where: { id: dto.verifier_id },
                    include: {
                        employee: {
                            select: {
                                person: {
                                    select: {
                                        first_name: true,
                                        last_name: true,
                                    },
                                },
                            },
                        },
                    },
                });

                const verifierName = targetUser
                    ? `${targetUser.employee.person.first_name} ${targetUser.employee.person.last_name}`.trim()
                    : 'Unknown User';

                if (currentVerificationStep) {
                //  If assigned verifier changed, update the row
                if (currentVerificationStep.acted_by !== dto.verifier_id) {
                    await tx.workflowAction.update({
                        where: { id: currentVerificationStep.id },
                        data: {
                            acted_by: dto.verifier_id,
                            metadata: {
                                title: 'Verify Undertime Request',
                                message: 'You have a new Verify Request',
                                user: verifierName,
                                role: 'verifier',
                            },
                        },
                    });
                }
                } else {
                // Edge case safety net if it didnt exist for some reason create it
                await tx.workflowAction.create({
                    data: {
                    actionable_type: WORKFLOW_ENTITY.UNDERTIME_REQUEST,
                    actionable_id: existingUndertimeRequest.id,
                    action: WorkflowActionType.verification,
                    acted_by: dto.verifier_id,
                    acted_at: null,
                    metadata: {
                        title: 'Verify Undertime Request',
                        message: 'You have a new Verify Request',
                        user: verifierName,
                        role: 'verifier',
                    },
                    },
                });
                }
            }

            // Handle Approver Update/patch
            if (dto.approver_id) {
                const targetUser = await tx.user.findUnique({
                    where: { id: dto.approver_id },
                    include: {
                        employee: {
                            select: {
                                person: {
                                    select: {
                                        first_name: true,
                                        last_name: true,
                                    },
                                },
                            },
                        },
                    },
                });

                const approverName = targetUser
                    ? `${targetUser.employee.person.first_name} ${targetUser.employee.person.last_name}`.trim()
                    : 'Unknown User';

                if (currentApprovalStep) {
                // If assigned approver changed, update the row
                if (currentApprovalStep.acted_by !== dto.approver_id) {
                    await tx.workflowAction.update({
                        where: { id: currentApprovalStep.id },
                        data: {
                            acted_by: dto.approver_id,
                            metadata: {
                                title: 'Approve Undertime Request',
                                message: 'You have a new Approval Request',
                                user: approverName,
                                role: 'approver',
                            },
                        },
                    });
                }
                } else {
                    // Edge case safety net: Create if missing
                    await tx.workflowAction.create({
                        data: {
                            actionable_type: WORKFLOW_ENTITY.UNDERTIME_REQUEST,
                            actionable_id: existingUndertimeRequest.id,
                            action: WorkflowActionType.approval,
                            acted_by: dto.approver_id,
                            acted_at: null,
                            metadata: {
                                title: 'Approve Undertime Request',
                                message: 'You have a new Approval Request',
                                user: approverName,
                                role: 'approver',
                            },
                        },
                    });
                }
            }

            const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
            const userPosition = requestUser.employee.position.name;

            // Format time in api response
            const response = {
                ...updateUndertimeRequest,
                time_from: updateUndertimeRequest.time_from
                ?.toISOString()
                .slice(11, 19),
                time_to: updateUndertimeRequest.time_to?.toISOString().slice(11, 19),
            };

            return {
                status: 'success',
                message: 'Undertime Request updated successfully',
                updateUndertimeRequest: response,
                updated_by: `${userName} - ${userPosition}`,
            };
        });
    }

    async submitMyUndertime(myUndertimeId: string, user: RequestUser) {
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
            const existingUndertimeRequest = await tx.hrUndertimeRequest.findUnique({
                where: { id: myUndertimeId, employee_id: requestUser.employee_id },
            });

            if (
                !existingUndertimeRequest ||
                existingUndertimeRequest.is_active === false
            ) {
                throw new NotFoundException(
                    'Undertime Request does not exists or is inactive',
                );
            }

            if (existingUndertimeRequest.status !== OvertimeStatus.draft) {
                throw new BadRequestException('Invalid! status must be: draft');
            }

            const submitUndertimeRequest = await tx.hrUndertimeRequest.update({
                where: { id: existingUndertimeRequest.id },
                data: {
                    status: 'submitted',
                    updated_by: requestUser.id,
                },
            });

            await tx.workflowAction.create({
                data: {
                    actionable_type: WORKFLOW_ENTITY.UNDERTIME_REQUEST,
                    actionable_id: existingUndertimeRequest.id,
                    action: WorkflowActionType.submission,
                    acted_by: requestUser.id,
                },
            });

            const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
            const userPosition = requestUser.employee.position.name;

            return {
                status: 'success',
                message: 'Undertime Request Submitted',
                submitUndertimeRequest,
                submitted_by: `${userName} - ${userPosition}`,
            };
        });
    }

    async cancelUndertimeRequest(undertimeRequestId: string, user: RequestUser) {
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
            const existingUndertimeRequest = await tx.hrUndertimeRequest.findUnique({
                where: { id: undertimeRequestId, employee_id: requestUser.employee_id },
            });

            if (
                !existingUndertimeRequest ||
                existingUndertimeRequest.is_active === false
            ) {
                throw new NotFoundException(
                'Overtime Request does not exist or is inactive',
                );
            }

            const allowedStatuses: OvertimeStatus[] = [
                OvertimeStatus.verified,
                OvertimeStatus.submitted,
                OvertimeStatus.approved,
            ];

            if (!allowedStatuses.includes(existingUndertimeRequest.status)) {
                throw new BadRequestException(
                'Invalid! status must be: for_verification, for_approval or for_processing',
                );
            }

            const cancelUndertimeRequest = await tx.hrUndertimeRequest.updateMany({
                where: {
                    id: existingUndertimeRequest.id,
                },
                data: {
                    status: OvertimeStatus.cancelled,
                    updated_by: requestUser.id,
                },
            });

            if (cancelUndertimeRequest.count === 0) {
                throw new BadRequestException('Update failed due to invalid status');
            }

            const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
            const userPosition = requestUser.employee.position.name;

            await tx.workflowAction.create({
                data: {
                actionable_type: WORKFLOW_ENTITY.UNDERTIME_REQUEST,
                actionable_id: existingUndertimeRequest.id,
                action: WorkflowActionType.rejection,
                acted_by: requestUser.id,
                metadata: {
                    title: 'Undertime Request Cancelled',
                    message: 'You have cancelled this Undertime Request',
                    user: `${userName} - ${userPosition}`,
                    role: 'HR Manager',
                },
                },
            });

            return {
                status: 'success',
                message: 'Undertime Request cancelled',
                cancelUndertimeRequest,
                cancelled_by: `${userName} - ${userPosition}`,
            };
        });
    }
}
