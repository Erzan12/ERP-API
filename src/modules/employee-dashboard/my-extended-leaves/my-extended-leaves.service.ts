import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { CreateMyExtendedLeaveRequestWithDetailsDto, UpdateMyExtendedLeaveRequestWithDetailsDto } from './dto/my-extended-leaves.dto';
import { LeaveRequestStatus, Prisma, WorkflowActionType } from '@prisma/client';
import { WORKFLOW_ENTITY } from 'src/utils/constants/workflow-entity.constants';
import { ControlNumberService } from 'src/jobs/control-number/control-number.service';
import { LeaveRequestPaginationDto } from 'src/utils/dtos/leave-request-pagination.dto';

@Injectable()
export class MyExtendedLeavesService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly controlNumberService: ControlNumberService,
    ) {}

    private async generate(db: Prisma.TransactionClient) {
        const year = new Date().getFullYear();

        const controlNumber = await this.controlNumberService.getNextNumber(
            'HR_LEAVE_CASE',
            year,
            db,
        );

        const caseCode = `LC-${year}-${String(controlNumber).padStart(4, '0')}`;

        return {
            controlNumber,
            caseCode,
        };
    }

    async getMyExtendedLeave(user: RequestUser, myExtendedLeaveId: string) {
        // User/Employee Account check
        if (!user.employee_id) {
            throw new BadRequestException('Employee account not found');
        }

        const existingMyExtendedLeave = await this.prisma.hrExtendedLeaveRequest.findFirst({
            where: {
                id: myExtendedLeaveId,
                hr_leave_request: {
                    is: {
                        employee_id: user.employee_id,
                        is_active: true,
                    },
                },
                is_active: true,
            },
            include: {
                hr_leave_dates: true,
                hr_leave_request: {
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
                    }
                },
            },
        });

        if (!existingMyExtendedLeave) {
            throw new NotFoundException('Extended Leave does not exists');
        }

        const workflowActions = await this.prisma.workflowAction.findMany({
            where: {
                actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
                actionable_id: existingMyExtendedLeave.id,
                action: {
                    in: [WorkflowActionType.verification, WorkflowActionType.approval],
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
        });

        const verifier = workflowActions.find(
            (a) => a.action === WorkflowActionType.verification,
        );

        const approver = workflowActions.find(
            (a) => a.action === WorkflowActionType.approval,
        );

        const leave = {
            ...existingMyExtendedLeave,
            verifier: verifier?.acted_by_user ?? null,
            approver: approver?.acted_by_user ?? null,
        };

        return {
            status: 'success',
            message: 'My Extended Leave',
            myExtendedLeave: leave,
        };
    }

    async getMyExtendedLeaves(user: RequestUser, dto: LeaveRequestPaginationDto) {
        const { search, status, order, sortBy, page, perPage } = dto;

        // Validate employee account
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

        const whereCondition: Prisma.HrExtendedLeaveRequestWhereInput = {
            is_active: true,
            hr_leave_request: {
                is: {
                    employee_id: user.employee_id,
                    is_active: true,
                },
            },
        };

        // Filter by status
        if (
            status &&
            Object.values(LeaveRequestStatus).includes(status as LeaveRequestStatus)
        ) {
            whereCondition.extended_leave_request_status = status as LeaveRequestStatus;
        }

        if (search?.trim()) {
            const terms = search.trim().split(/\s+/);

            whereCondition.AND = terms.map((term) => ({
                OR: [
                    {
                        hr_leave_request: {
                            is: {
                                employee: {
                                    person: {
                                        first_name: {
                                            contains: term,
                                            mode: 'insensitive',
                                        },
                                    },
                                },
                            },
                        },
                    },
                    {
                        hr_leave_request: {
                            is: {
                                employee: {
                                    person: {
                                        last_name: {
                                            contains: term,
                                            mode: 'insensitive',
                                        },
                                    },
                                },
                            },
                        },
                    },
                ],
            }));
        }

        const [total, myExtendedLeaves] = await this.prisma.$transaction([
            this.prisma.hrExtendedLeaveRequest.count({
                where: whereCondition,
            }),
            this.prisma.hrExtendedLeaveRequest.findMany({
                where: whereCondition,
                include: {
                   hr_leave_dates: true,
                   hr_leave_request: {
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
                    }
                   },
                },
                skip,
                take: limit,
                orderBy: {
                    [safeSortBy]: safeOrder,
                },
            }),
        ]);

        const extendedLeaveIds = myExtendedLeaves.map((extendedLeave) => extendedLeave.id);

        const workflowActions = extendedLeaveIds.length
            ? await this.prisma.workflowAction.findMany({
                where: {
                    actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
                    actionable_id: {
                        in: extendedLeaveIds,
                    },
                    action: {
                        in: [
                            WorkflowActionType.verification,
                            WorkflowActionType.approval,
                        ],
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
            })
        : [];

        // format response
        const formattedExtendedLeaves = myExtendedLeaves.map((extendedLeave) => {
            const verifier = workflowActions.find(
                (action) => 
                    action.actionable_id === extendedLeave.id &&
                    action.action === WorkflowActionType.verification,
            );

            const approver = workflowActions.find(
                (action) => 
                    action.actionable_id === extendedLeave.id &&
                    action.action === WorkflowActionType.approval,
            );

            return {
                ...extendedLeave,
                verifier: verifier?.acted_by_user ?? null,
                approver: approver?.acted_by_user ?? null,
            };
        });

        return {
            status: 'success',
            message: 'My Leaves',
            count: total,
            page: currentPage,
            perPage: limit,
            myExtendedLeaves: formattedExtendedLeaves,
        };
    }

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
            // If either verifier_id or approver_id is not empty it will create if its empty then it will not create
            await tx.workflowAction.createMany({
                data: [
                {
                    actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
                    actionable_id: extendedLeaveRequest.id,
                    action: WorkflowActionType.creation,
                    acted_by: user.id,
                    acted_at: new Date(),
                    metadata: {
                        title: {
                            title: 'Extended Leave Request created',
                            message: 'You have created a new Extended Leave Request',
                            user: creatorName,
                            role: 'creator',
                        },
                    },
                },

                ...(extendedLeaveRequest.verifier_id
                    ? [{
                        actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
                        actionable_id: extendedLeaveRequest.id,
                        action: WorkflowActionType.verification,
                        acted_by: extendedLeaveRequest.verifier_id,
                        metadata: {
                            title: 'Verify Extended Leave Request',
                            message: 'You have a new Verify Request',
                            user: verifierName,
                            role: 'verifier',
                            },
                        acted_at: null,
                    }]
                    : []),

                ...(extendedLeaveRequest.approver_id
                    ? [{
                        actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
                        actionable_id: extendedLeaveRequest.id,
                        action: WorkflowActionType.approval,
                        acted_by: extendedLeaveRequest.approver_id,
                        metadata: {
                            title: 'Approve Extended Leave Request',
                            message: 'You have a new Approval Request',
                            user: approverName,
                            role: 'approver',
                            },
                        acted_at: null,
                    }]
                    : []),
                ],
            });
    
            const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
            const userPosition = requestUser.employee.position.name;
    
            return {
                status: 'success',
                message: 'Extended Leave Request Created',
                extendedLeaveRequest,
                created_by: `${userName} - ${userPosition}`,
            };
        });
    }

    async updateMyExtendedLeave(
        user: RequestUser,
        dto: UpdateMyExtendedLeaveRequestWithDetailsDto,
        myExtendedLeaveId: string,
    ) {
        const { update_extended_leave_request, update_extended_leave_dates } = dto;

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
            const existingExtendedLeaveRequest =
                await tx.hrExtendedLeaveRequest.findUnique({
                    where: {
                        id: myExtendedLeaveId,
                        is_active: true,
                        extended_leave_request_status: LeaveRequestStatus.draft,
                    },
                    include: {
                        hr_leave_request: true,
                    },
                });
    
            if (!existingExtendedLeaveRequest) {
                throw new NotFoundException(
                    'Leave Case does not exist, is inactive, or is no longer a draft',
                );
            }
    
            // Process your extended leave dates list
            if (
                update_extended_leave_dates &&
                update_extended_leave_dates.length > 0
            ) {
                for (const d of update_extended_leave_dates) {
                    if (d.id) {
                        // Update an existing row using its specific record id
                        } else {
                        // Create a new row because no record ID was provided
                        // This explicitly ensures extended leave_date is provided
                        if (!d.extended_leave_date) {
                            throw new BadRequestException(
                            'extended_leave_date is required for new date entries',
                            );
                        }
                        if (!d.extended_leave_compensation) {
                            throw new BadRequestException(
                            'extended_leave_compensation is required for new date entries',
                            );
                        }
            
                        await tx.hrLeaveDates.create({
                            data: {
                            hr_leave_request_id:
                                existingExtendedLeaveRequest.hr_leave_request.id,
                            hr_extended_leave_request_id: myExtendedLeaveId,
                            employee_id:
                                existingExtendedLeaveRequest.hr_leave_request.employee_id,
                            leave_date: new Date(d.extended_leave_date),
                            leave_compensation: d.extended_leave_compensation,
                            fraction: d.fraction ?? 1.0,
                            },
                        });
                    }
                }
            }
    
            // Dynamically fetch all active rows for this case from DB to get the true total
            const allCurrentDates = await tx.hrLeaveDates.findMany({
                where: { hr_extended_leave_request_id: myExtendedLeaveId },
            });
    
            const total_no_of_days = allCurrentDates.reduce(
                (sum, item) => sum + (item.fraction ?? 1.0),
                0,
            );
    
            // Fetch current pending workflow routing lines
            const pendingWorkflowActions = await tx.workflowAction.findMany({
                where: {
                    actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
                    actionable_id: myExtendedLeaveId,
                    action: {
                        in: [WorkflowActionType.verification, WorkflowActionType.approval],
                    }, // Match your exact WorkflowActionType enum values
                    acted_at: null, // Ensures we only look at uncompleted steps
                },
            });
    
            const currentVerificationStep = pendingWorkflowActions.find(
                (a) => a.action === WorkflowActionType.verification,
            );
    
            const currentApprovalStep = pendingWorkflowActions.find(
                (a) => a.action === WorkflowActionType.approval,
            );
    
            // Handle verifier Update/Patch
            if (update_extended_leave_request.verifier_id) {
                // Fetch name from User Table (since WorkflowAction.acted_by maps to User)
                const targetUser = await tx.user.findUnique({
                    where: { id: update_extended_leave_request.verifier_id },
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
                    // If assigned verifier changed, update the row
                    if (
                        currentVerificationStep.acted_by !==
                        update_extended_leave_request.verifier_id
                    ) {
                        await tx.workflowAction.update({
                            where: { id: currentVerificationStep.id },
                            data: {
                                acted_by: update_extended_leave_request.verifier_id,
                                metadata: {
                                    title: 'Verify Extended Leave Request',
                                    message: 'You have a new Verify Request',
                                    user: verifierName,
                                    role: 'verifier',
                                },
                            },
                        });
                    }
                } else {
                    // Edge case safety net: If it didnt exist for some reasion, create it
                    await tx.workflowAction.create({
                        data: {
                            actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
                            actionable_id: existingExtendedLeaveRequest.id,
                            action: WorkflowActionType.verification,
                            acted_by: update_extended_leave_request.verifier_id,
                            acted_at: null,
                            metadata: {
                                title: 'Verify Extended Leave Request',
                                message: 'You have a new Verify Request',
                                user: verifierName,
                                role: 'verifier',
                            },
                        },
                    });
                }
            }
    
            // Handle Approver Update/patch
            if (update_extended_leave_request.approver_id) {
                const targetUser = await tx.user.findUnique({
                    where: { id: update_extended_leave_request.approver_id },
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
                    ? `${targetUser.employee.person?.first_name} ${targetUser.employee.person?.last_name}`.trim()
                    : 'Unknown User';
        
                if (currentApprovalStep) {
                    // If assigned approver change, update the row
                    if (
                    currentApprovalStep.acted_by !==
                    update_extended_leave_request.approver_id
                    ) {
                    await tx.workflowAction.update({
                        where: { id: currentApprovalStep.id },
                        data: {
                        acted_by: update_extended_leave_request.approver_id,
                        metadata: {
                            title: 'Approve Leave Request',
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
                            actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
                            actionable_id: existingExtendedLeaveRequest.id,
                            action: WorkflowActionType.approval,
                            acted_by: update_extended_leave_request.approver_id,
                            acted_at: null,
                            metadata: {
                                title: 'Approve Extended Leave Request',
                                message: 'You have a new Approval Request',
                                user: approverName,
                                role: 'approver',
                            },
                        },
                    });
                }
            }
    
            // Update the parent master Extended Leave Request (IDs Remove from here)
            const updatedExtendedLeaveRequest =
                await tx.hrExtendedLeaveRequest.update({
                    where: { id: existingExtendedLeaveRequest.id },
                    data: {
                        extension_date_from:
                            update_extended_leave_request.extension_date_from
                            ? new Date(update_extended_leave_request.extension_date_from)
                            : existingExtendedLeaveRequest.extension_date_from,
                        extension_date_to: update_extended_leave_request.extension_date_to
                            ? new Date(update_extended_leave_request.extension_date_to)
                            : existingExtendedLeaveRequest.extension_date_to,
                        return_date: update_extended_leave_request.return_date
                            ? new Date(update_extended_leave_request.return_date)
                            : existingExtendedLeaveRequest.return_date,
                        reason_for_extension:
                            update_extended_leave_request.reason_for_extension ??
                            existingExtendedLeaveRequest.reason_for_extension,
                        contact_no_while_on_leave:
                            update_extended_leave_request.contact_number ??
                            existingExtendedLeaveRequest.contact_no_while_on_leave,
                        address_while_on_leave:
                            update_extended_leave_request.address_on_leave ??
                            existingExtendedLeaveRequest.address_while_on_leave,
                        no_of_days: total_no_of_days,
                        reliever_id:
                            update_extended_leave_request.reliever_id ??
                            existingExtendedLeaveRequest.reliever_id,
                        // Note: verifier_id and approver_id are omitted completely because they don't exist here!
                    },
                });
    
            // Optional Log the "update" action itself for history trail
            await tx.workflowAction.create({
                data: {
                    actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
                    actionable_id: existingExtendedLeaveRequest.id,
                    action: WorkflowActionType.update,
                    acted_by: requestUser.id,
                    acted_at: new Date(),
                    metadata: {
                        title: 'Extended Leave Request updated',
                        message: 'Extended Leave Request draft details were modified',
                        user: `${requestUser.employee.person?.first_name} ${requestUser.employee.person?.last_name}`,
                        role: 'creator',
                    },
                },
            });
    
            return {
                status: 'success',
                message: 'Extended Leave Request updated successfully',
                updatedExtendedLeaveRequest,
            };
        });
    }

    async submitMyExtendedLeave(
        myExtendedLeaveId: string,
        user: RequestUser,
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

        return this.prisma.$transaction(async (tx) => {
            const existingExtendedLeave = await tx.hrExtendedLeaveRequest.findUnique({
                where: { id: myExtendedLeaveId },
            });

            if (!existingExtendedLeave || existingExtendedLeave.is_active === false) {
                throw new NotFoundException(
                    'Extended Leave Request does not exist or is inactive',
                );
            }

            if (
                existingExtendedLeave.extended_leave_request_status !==
                LeaveRequestStatus.draft
            ) {
                throw new BadRequestException('Invalid! status must be: approvd');
            }

            const submitExtendedLeave = await tx.hrExtendedLeaveRequest.update({
                where: {
                    id: existingExtendedLeave.id,
                },
                data: {
                    extended_leave_request_status: LeaveRequestStatus.for_verification,
                },
            });

            await tx.workflowAction.create({
                data: {
                    actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
                    actionable_id: existingExtendedLeave.id,
                    action: WorkflowActionType.submission,
                    acted_by: user.id,
                },
            });

            const userName = `${requestUser.employee.person?.first_name} ${requestUser.employee.person?.last_name}`;
            const userPostion = requestUser.employee.position?.name;

            return {
                status: 'status',
                message: 'Extended Leave Submitted',
                submitExtendedLeave,
                submitted_by: `${userName} - ${userPostion}`,
            };
        });
    }

    async cancelMyExtendedLeave(
        myExtendedLeaveId: string,
        user: RequestUser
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

        return this.prisma.$transaction(async (tx) => {
            const existingExtendedLeave = await tx.hrExtendedLeaveRequest.findUnique({
                where: { id: myExtendedLeaveId },
            });

            if (!existingExtendedLeave || existingExtendedLeave.is_active === false) {
                throw new NotFoundException(
                'Extended Leave Request does not exist or is inactive',
                );
            }

            const allowedStatuses: LeaveRequestStatus[] = [
                LeaveRequestStatus.draft,
                LeaveRequestStatus.for_verification,
                LeaveRequestStatus.for_approval,
                LeaveRequestStatus.processed,
            ];

            if (
                !allowedStatuses.includes(
                existingExtendedLeave.extended_leave_request_status,
                )
            ) {
                throw new BadRequestException(
                    'Invalid! status must be: draft, for_verification, for_approval, processed',
                );
            }

            const cancelExtendedLeave = await tx.hrExtendedLeaveRequest.updateMany({
                where: {
                    id: existingExtendedLeave.id,
                },
                data: {
                    extended_leave_request_status: LeaveRequestStatus.cancelled,
                    updated_by: requestUser.id,
                },
            });

            if (cancelExtendedLeave.count === 0) {
                throw new BadRequestException('Update failed due to invalid status');
            }

            await tx.workflowAction.create({
                data: {
                actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
                actionable_id: existingExtendedLeave.id,
                action: WorkflowActionType.cancellation,
                acted_by: requestUser.id,
                },
            });

            const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
            const userPosition = requestUser.employee.position.name;

            return {
                status: 'success',
                message: 'Extended Leave Request',
                cancelExtendedLeave,
                cancelled_by: `${userName} - ${userPosition}`,
            };
        });
    }
}
