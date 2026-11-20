import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { CreateOfficialBusinessWithDetailsDto, UpdateOfficialBusinessWithDetailsDto } from './dto/official-business-cases.dto';
import { OfficialBusinessStatus, Prisma, WorkflowActionType } from '@prisma/client';
import { ControlNumberService } from 'src/jobs/control-number/control-number.service';
import { WORKFLOW_ENTITY } from 'src/utils/constants/workflow-entity.constants';
import { OfficialBusinessRequestPaginationDto } from 'src/utils/dtos/official-business-pagination.dto';

@Injectable()
export class OfficialBusinessCasesService {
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

    async getOfficialBusinesses(user: RequestUser, dto: OfficialBusinessRequestPaginationDto) {
        const { search, status, sortBy, order, page, perPage } = dto;

        await this.assertHrAccess(user.id);

        const skip = (page - 1) * perPage;

        const whereCondition: Prisma.HrOfficialBusinessRequestWhereInput = {
            is_active: true,
        };

        const whereConditions: Prisma.HrOfficialBusinessRequestWhereInput = {};

        // Filter by status
        if (
            status &&
            Object.values(OfficialBusinessStatus).includes(status as OfficialBusinessStatus)
        ) {
            whereCondition.status = status as OfficialBusinessStatus;
        }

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
        }

        const allowSortFields = ['created_by'];

        const safeSortBy = allowSortFields.includes(sortBy) ? sortBy : 'created_at';

        const [total, officialBusiness] = await this.prisma.$transaction([
            this.prisma.hrOfficialBusinessRequest.count({
                where: {
                    ...whereCondition,
                    ...whereConditions,
                },
            }),
            this.prisma.hrOfficialBusinessRequest.findMany({
                where: {
                    ...whereCondition,
                    ...whereConditions,
                },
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
                },
                skip,
                take: perPage,
                orderBy: {
                    [safeSortBy]: order,
                },
            }),
        ]);

        const officialBusinessIds = officialBusiness.map((l) => l.id);

        const workflowActions = await this.prisma.workflowAction.findMany({
            where: {
                actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
                actionable_id: {
                    in: officialBusinessIds,
                },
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
                            },
                        },
                    },
                },
            },
        });

        const formattedOfficialBusinesses = officialBusiness.map((officialBusiness) => {
            const verifier = workflowActions.find(
                (a) =>
                a.actionable_id === officialBusiness.id &&
                a.action === WorkflowActionType.verification,
            );
            const approver = workflowActions.find(
                (a) =>
                a.actionable_id === officialBusiness.id &&
                a.action === WorkflowActionType.approval,
            );
            return {
                ...officialBusiness,
                verifier: verifier?.acted_by_user ?? null,
                approver: approver?.acted_by_user ?? null,
            };
        });

        return {
            status: 'success',
            message: 'List of Leave Cases',
            count: total,
            page,
            perPage,
            leaves: formattedOfficialBusinesses,
        };       
    }

    async getOfficialBusiness(officialBusinessId: string, user: RequestUser) {
        await this.assertHrAccess(user.id);

        try {
            const officialBusiness = await this.prisma.hrOfficialBusinessRequest.findUnique({
                where: { id: officialBusinessId, is_active: true },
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
                },
            });

            if (!officialBusiness) {
                throw new NotFoundException('Official Business Request not found');
            }

            const workflowActions = await this.prisma.workflowAction.findMany({
                where: {
                    actionable_type: WORKFLOW_ENTITY.OFFICIAL_BUSINESS_REQUEST,
                    actionable_id: officialBusiness.id,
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

            const ob = {
                ...officialBusiness,
                verifier: verifier?.acted_by_user ?? null,
                approver: approver?.acted_by_user ?? null,
            };

            return {
                status: 'success',
                message: 'Here is the Official Business Request',
                officialBusiness: ob,
            };
        } catch (e) {
            if (e instanceof NotFoundException) {
                throw e;
            }
        }
    }

    async createOfficialBusiness(user: RequestUser, dto: CreateOfficialBusinessWithDetailsDto) {
        const { official_business_request, official_business_dates } = dto;

        const requestUser = await this.assertHrAccess(user.id);

        return this.prisma.$transaction(async (tx) => {
            const { controlNumber, caseCode } = await this.generate(tx);

            if (official_business_dates.length === 0) {
                throw new BadRequestException('Official Business dates cannot be empty');
            }

            const from = new Date(official_business_request.date_from);
            const to = new Date(official_business_request.date_to);

            const expectedDates: string[] = [];

            const current = new Date(from);

            while (current <= to) {
                expectedDates.push(current.toISOString().split('T')[0]);
                current.setDate(current.getDate() + 1);
            }

            const inputDates = official_business_dates.map(
                (d) => new Date(d.official_business_date).toISOString().split('T')[0],
            );

            if (expectedDates.length !== inputDates.length) {
                throw new BadRequestException(
                    'Official Business dates do not match the selected date range',
                );
            }

            const missingDates = expectedDates.filter((d) => !inputDates.includes(d));

            if (missingDates.length > 0) {
                throw new BadRequestException(
                    `Missing official business dates: ${missingDates.join(', ')}`,
                );
            }

            const uniqueDates = new Set(official_business_dates.map((d) => d.official_business_date));

            if (uniqueDates.size !== official_business_dates.length) {
                throw new BadRequestException('Duplicate official business dates detected');
            }

            const no_of_days = official_business_dates.reduce(
                (sum, d) => sum + (d.fraction ?? 1),
                0,
            );

            const conflict = await tx.hrOfficialBusinessDates.findFirst({
                where: {
                    employee_id: official_business_request.employee_id,
                    ob_date: {
                        in: official_business_dates.map((d) => new Date(d.official_business_date)),
                    },
                    hr_ob_request: {
                        status: {
                            notIn: [
                                OfficialBusinessStatus.cancelled,
                                OfficialBusinessStatus.rejected,
                            ],
                        },
                    },
                },
            });

            if (conflict) {
                throw new BadRequestException(
                    'Conflicting official business date exists (active request already exists)',
                );
            }

            const officialBusinessRequest = await tx.hrOfficialBusinessRequest.create({
                data: {
                    employee_id: official_business_request.employee_id,
                    control_number: controlNumber,
                    ob_case_code: caseCode,
                    date_from: new Date(official_business_request.date_from),
                    date_to: new Date(official_business_request.date_to),
                    no_of_days: no_of_days,
                    status: OfficialBusinessStatus.for_processing,
                    reason: official_business_request.reason,
                    approver_id: official_business_request.approver_id,
                    verifier_id: official_business_request.verifier_id,
                    created_by: requestUser.id,
                    hr_ob_dates: {
                        create: official_business_dates.map((d) => ({
                            ob_date: new Date(d.official_business_date),
                            employee: {
                                connect: { id: official_business_request.employee_id },
                            },
                            fraction: d.fraction ?? 1.0,
                        })),
                    },
                },
                include: {
                    hr_ob_dates: true,
                    employee: true,
                },
            });

            //query users first
            const [verifierUser, approverUser, currentUser] = await Promise.all([
                tx.user.findUnique({
                    where: {
                        id: official_business_request.verifier_id,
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
                        id: official_business_request.approver_id,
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
                        id: user.id,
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
                        actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
                        actionable_id: officialBusinessRequest.id,
                        action: WorkflowActionType.creation,
                        acted_by: user.id,
                        acted_at: new Date(),
                        metadata: {
                            title: 'Official Business Request created',
                            message: 'You have created a new Official Business Request',
                            user: creatorName,
                            role: 'creator',
                        },
                    },

                    ...(official_business_request.verifier_id
                        ? [
                                {
                                    actionable_type: WORKFLOW_ENTITY.OFFICIAL_BUSINESS_REQUEST,
                                    actionable_id: officialBusinessRequest.id,
                                    action: WorkflowActionType.verification,
                                    acted_by: officialBusinessRequest.verifier_id,
                                    metadata: {
                                        title: 'Verify Official Business Request',
                                        message: 'You have a new Verify Request',
                                        user: verifierName,
                                        role: 'verifier',
                                    },
                                    acted_at: null,
                                },
                            ]
                        : []),

                    ...(official_business_request.approver_id
                        ? [
                            {
                                actionable_type: WORKFLOW_ENTITY.OFFICIAL_BUSINESS_REQUEST,
                                actionable_id: officialBusinessRequest.id,
                                action: WorkflowActionType.approval,
                                acted_by: officialBusinessRequest.approver_id,
                                metadata: {
                                    title: 'Approve Official Business Request',
                                    message: 'You have a new Approval Request',
                                    user: approverName,
                                    role: 'approver',
                                },
                                acted_at: null,
                            },
                        ]
                        : []),
                ],
            });

            const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
            const userPosition = requestUser.employee.position.name;

            return {
                status: 'success',
                message: 'Official Business Request created',
                officialBusinessRequest,
                created_by: `${userName} - ${userPosition}`,
            };
        });
    }

    async updateOfficialBusiness(
        user: RequestUser,
        officialBusinessId: string,
        dto: UpdateOfficialBusinessWithDetailsDto,
    ) {
        const { update_official_business_request, update_official_business_dates } = dto;

        const requestUser = await this.assertHrAccess(user.id);

        return this.prisma.$transaction(async (tx) => {
            // Verify the main official business request exists and can be edited
            const existingOfficialBusiness = await tx.hrOfficialBusinessRequest.findUnique({
                where: {
                    id: officialBusinessId,
                },
            });

            if (!existingOfficialBusiness || existingOfficialBusiness.is_active === false) {
                throw new NotFoundException('Official Business Case does not exist or is inactive');
            }

            if (existingOfficialBusiness.status !== OfficialBusinessStatus.for_processing) {
                throw new BadRequestException(
                    'Invalid! status must be: for_processing',
                );
            }

            // Process you official business dates list
            if (update_official_business_dates && update_official_business_dates.length > 0) {
                for (const d of update_official_business_dates) {
                    if (d.id) {
                        // UPDATE an existing row using its specific record ID
                        await tx.hrOfficialBusinessDates.update({
                            where: { id: d.id },
                            data: {
                                ob_date: d.official_business_date ? new Date(d.official_business_date) : undefined,
                                fraction: d.fraction,
                            },
                        });
                    } else {
                        // CREATE a new row because no record ID was provided
                        // This explicity ensures leave_date is provided, satisfying TypeScript
                        if (!d.official_business_date) {
                            throw new BadRequestException(
                                'official_business_date is required for new date entries',
                            );
                        }

                        await tx.hrOfficialBusinessDates.create({
                            data: {
                                hr_ob_request_id: existingOfficialBusiness.id,
                                employee_id: existingOfficialBusiness.employee_id,
                                ob_date: new Date(d.official_business_date),
                                fraction: d.fraction ?? 1.0,
                            },
                        });
                    }
                }
            }

            // Dynamically fetch all active rows for this case from DB to get the true total
            const allCurrentDates = await tx.hrOfficialBusinessDates.findMany({
                where: { hr_ob_request_id: existingOfficialBusiness.id },
            });

            const total_no_of_days = allCurrentDates.reduce(
                (sum, item) => sum + (item.fraction ?? 1.0),
                0,
            );

            const pendingWorkflowActions = await tx.workflowAction.findMany({
                where: {
                    actionable_type: WORKFLOW_ENTITY.OFFICIAL_BUSINESS_REQUEST,
                    actionable_id: existingOfficialBusiness.id,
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

            if (update_official_business_request.verifier_id) {
                // Fetch name from User table (since WorkflowAction.acted_by maps to User)
                const targetUser = await tx.user.findUnique({
                    where: { id: update_official_business_request.verifier_id },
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
                    // If assigned verifier change, update the row
                    if (
                        currentVerificationStep.acted_by !==
                        update_official_business_request.verifier_id
                    ) {
                        await tx.workflowAction.update({
                            where: { id: currentVerificationStep.id },
                            data: {
                                acted_by: update_official_business_request.verifier_id,
                                metadata: {
                                    title: 'Verify Official Business Request',
                                    message: 'You have a new Verify Request',
                                    user: verifierName,
                                    role: 'verifier',
                                },
                            },
                        });
                    }
                } else {
                    // Edge case safety net: If it didnt exist for some reason, create it
                    await tx.workflowAction.create({
                        data: {
                            actionable_type: WORKFLOW_ENTITY.OFFICIAL_BUSINESS_REQUEST,
                            actionable_id: existingOfficialBusiness.id,
                            action: WorkflowActionType.verification,
                            acted_by: update_official_business_request.verifier_id,
                            acted_at: null,
                            metadata: {
                                title: 'Verify Official Business Request',
                                message: 'You have a new Verify Request',
                                user: verifierName,
                                role: 'verifier',
                            },
                        },
                    });
                }
            }

            // Handle Approver Update/Patch
            if (update_official_business_request.approver_id) {
                const targetUser = await tx.user.findUnique({
                    where: { id: update_official_business_request.approver_id },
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
                    ? `${targetUser.employee.person.first_name} ${targetUser.employee.person.last_name}`
                    : 'Unknown User';

                if (currentApprovalStep) {
                    // If assigned approver changed, update the row
                    if (
                        currentApprovalStep.acted_by !== update_official_business_request.approver_id
                    ) {
                        await tx.workflowAction.update({
                            where: { id: currentApprovalStep.id },
                            data: {
                                acted_by: update_official_business_request.approver_id,
                                metadata: {
                                    title: 'Approve Official Business Request',
                                    message: 'You have a new Official Business Request',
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
                            actionable_type: WORKFLOW_ENTITY.OFFICIAL_BUSINESS_REQUEST,
                            actionable_id: existingOfficialBusiness.id,
                            action: WorkflowActionType.approval,
                            acted_by: update_official_business_request.approver_id,
                            acted_at: null,
                            metadata: {
                                title: 'Approve Official Business Request',
                                message: 'You have a new Approval Request',
                                user: approverName,
                                role: 'approver',
                            },
                        },
                    });
                }
            }

            // Update the parent master Official Business Request (IDs remove from here)
            const updatedOfficialBusiness = await tx.hrOfficialBusinessRequest.update({
                where: { id: existingOfficialBusiness.id },
                data: {
                    date_from: update_official_business_request.date_from
                        ? new Date(update_official_business_request.date_from)
                        : existingOfficialBusiness.date_from,
                    date_to: update_official_business_request.date_to
                        ? new Date(update_official_business_request.date_to)
                        : existingOfficialBusiness.date_to,
                    no_of_days: total_no_of_days,
                    reason: update_official_business_request.reason ?? existingOfficialBusiness.reason,
                    approver_id: update_official_business_request.approver_id,
                    verifier_id: update_official_business_request.verifier_id,
                    updated_by: requestUser.id,
                },
            });

            await tx.workflowAction.create({
                data: {
                    actionable_type: WORKFLOW_ENTITY.OFFICIAL_BUSINESS_REQUEST,
                    actionable_id: existingOfficialBusiness.id,
                    action: WorkflowActionType.patch,
                    acted_by: user.id,
                    acted_at: new Date(),
                    metadata: {
                        title: 'Official Business Request updated',
                        message: 'Official Business draft details were modified',
                        user: `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`,
                        role: 'creator',
                    },
                },
            });

            return {
                status: 'success',
                message: 'Official Business Request updated successfully',
                updatedOfficialBusiness,
            };
        });
    }

    async processOfficialBusiness(hrOfficialBusinessRequestId: string, user: RequestUser) {
        const requestUser = await this.assertHrAccess(user.id);

        return this.prisma.$transaction(async (tx) => {
            const existingOfficialBusiness = await tx.hrOfficialBusinessRequest.findUnique({
                where: { id: hrOfficialBusinessRequestId },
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
                        },
                    },
                },
            });

            if (!existingOfficialBusiness || existingOfficialBusiness.is_active === false) {
                throw new NotFoundException(
                    'Official Business Request does not exists or is inactive',
                );
            }

            if (existingOfficialBusiness.status !== OfficialBusinessStatus.for_processing) {
                throw new BadRequestException(
                    'Invalid! status must be: for_processing',
                );
            }

            const first_name = requestUser.employee.person.first_name;
            const last_name = requestUser.employee.person.last_name;

            const processLeave = await tx.hrOfficialBusinessRequest.update({
                where: {
                    id: existingOfficialBusiness.id,
                },
                data: {
                    status: OfficialBusinessStatus.processed,
                    date_processed: new Date(),
                    updated_by: requestUser.id,
                    processed_by: `${first_name} ${last_name}`,
                },
            });

            await tx.workflowAction.create({
                data: {
                    actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
                    actionable_id: existingOfficialBusiness.id,
                    action: WorkflowActionType.processing,
                    acted_by: requestUser.id,
                },
            });

            const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
            const userPosition = requestUser.employee.position.name;

            return {
                status: 'success',
                message: 'Official Business Processed',
                processLeave,
                processed_by: `${userName} - ${userPosition}`,
            };
        });
    }

    async rejectOfficialBusiness(hrOfficialBusinessRequestId: string, user: RequestUser) {
        const requestUser = await this.assertHrAccess(user.id);

        return this.prisma.$transaction(async (tx) => {
            const existingOfficialBusiness = await tx.hrOfficialBusinessRequest.findUnique({
                where: { id: hrOfficialBusinessRequestId },
            });

            if (!existingOfficialBusiness || existingOfficialBusiness.is_active === false) {
                throw new NotFoundException(
                    'Official Business Request does not exists or is inactive',
                );
            }

            const allowedStatuses: OfficialBusinessStatus[] = [
                OfficialBusinessStatus.for_verification,
                OfficialBusinessStatus.for_approval,
                OfficialBusinessStatus.for_processing,
            ];

            if (!allowedStatuses.includes(existingOfficialBusiness.status)) {
                throw new BadRequestException(
                    'Invalid! status must be: for_verification, for_approval, or for_processing',
                );
            }

            const rejectOfficialBusiness = await tx.hrOfficialBusinessRequest.updateMany({
                where: {
                    id: existingOfficialBusiness.id,
                },
                data: {
                    status: OfficialBusinessStatus.rejected,
                    updated_by: requestUser.id,
                },
            });

            if (rejectOfficialBusiness.count === 0) {
                throw new BadRequestException('Update failed due to invalid status');
            }

            await tx.workflowAction.create({
                data: {
                    actionable_type: WORKFLOW_ENTITY.OFFICIAL_BUSINESS_REQUEST,
                    actionable_id: existingOfficialBusiness.id,
                    action: WorkflowActionType.rejection,
                    acted_by: requestUser.id,
                },
            });

            const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
            const userPosition = requestUser.employee.position.name;

            return {
                status: 'success',
                message: 'Official Business Request rejected',
                rejectOfficialBusiness,
                rejected_by: `${userName} - ${userPosition}`,
            };
        });
    }
}
