import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { RequestUser } from 'src/utils/types/request-user.interface';
import {
  CreateExtendedLeaveRequestWithDetailsDto,
  UpdateExtendedLeaveRequestWithDetailsDto,
} from './dto/extended-leave-request.dto';
import { WORKFLOW_ENTITY } from 'src/utils/constants/workflow-entity.constants';
import {
  HrRequestApprovalStatus,
  HrRequestType,
  LeaveRequestStatus,
  LeaveStage,
  Prisma,
  WorkflowActionType,
} from '@prisma/client';
import { LeaveRequestPaginationDto } from 'src/utils/dtos/leave-request-pagination.dto';
import { getNextWorkingDay } from '../leave-cases/helper/get-next-working-day.helper';
import { LeaveActivityLogService } from '../leave-activity-helper/leave-activity-log/leave-activity-log.service';
import { LEAVE_ACTIVITY } from '../leave-activity-helper/leave-activity.constants';

@Injectable()
export class ExtendedLeaveCasesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly leaveActivityLogService: LeaveActivityLogService,
  ) {}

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

  async getExtendedLeaves(user: RequestUser, dto: LeaveRequestPaginationDto) {
    const { search, order, sortBy, page, perPage } = dto;

    await this.assertHrAccess(user.id);

    const skip = (page - 1) * perPage;

    const whereCondition: Prisma.HrExtendedLeaveRequestWhereInput = {
      is_active: true,
    };

    const whereConditions: Prisma.HrExtendedLeaveRequestWhereInput = {};

    if (search) {
      const terms = search.split(' ');

      whereConditions.OR = terms.flatMap((term) => [
        {
          hr_leave_request: {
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
        {
          hr_leave_request: {
            employee: {
              person: {
                middle_name: {
                  contains: term,
                  mode: 'insensitive',
                },
              },
            },
          },
        },
        {
          hr_leave_request: {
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
      ]);
    }

    const allowSortFields = ['created_by'];

    const safeSortBy = allowSortFields.includes(sortBy) ? sortBy : 'created_at';

    const [total, extendedLeaves] = await this.prisma.$transaction([
      this.prisma.hrExtendedLeaveRequest.count({
        where: {
          ...whereCondition,
          ...whereConditions,
        },
      }),
      this.prisma.hrExtendedLeaveRequest.findMany({
        where: {
          ...whereCondition,
          ...whereConditions,
        },
        include: {
          category: {
            select: {
              id: true,
              category_name: true,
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
          hr_extended_leave_dates: true,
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
            },
          },
          attachments: true,
          approvals: true,
        },
        skip,
        take: perPage,
        orderBy: {
          [safeSortBy]: order,
        },
      }),
    ]);

    const extendedLeaveIds = extendedLeaves.map((l) => l.id);

    const workflowActions = await this.prisma.workflowAction.findMany({
      where: {
        actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
        actionable_id: {
          in: extendedLeaveIds,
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

    const formattedExtendedLeaves = extendedLeaves.map((extendedLeave) => {
      const verifier = workflowActions.find(
        (a) =>
          a.actionable_id === extendedLeave.id &&
          a.action === WorkflowActionType.verification,
      );
      const approver = workflowActions.find(
        (a) =>
          a.actionable_id === extendedLeave.id &&
          a.action === WorkflowActionType.approval,
      );
      return {
        ...extendedLeave,
        verifier: verifier?.acted_by_user ?? null,
        approver: approver?.acted_by_user ?? null,
      };
    });

    return {
      status: 'success',
      message: 'List of Extended Leave Cases',
      count: total,
      page,
      perPage,
      extendedLeaves: formattedExtendedLeaves,
    };
  }

  async getExtendedLeave(user: RequestUser, extendedHrLeaveRequestId: string) {
    await this.assertHrAccess(user.id);

    const extendedLeave = await this.prisma.hrExtendedLeaveRequest.findUnique({
      where: {
        id: extendedHrLeaveRequestId,
        hr_leave_request: {
          is_active: true,
        },
      },
      include: {
        category: {
          select: {
            id: true,
            category_name: true,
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
          },
        },
        attachments: true,
        approvals: true,
        activity_logs: true,
      },
    });

    return {
      status: 'success',
      message: 'Here is the Extended Leave Request',
      extendedLeave,
    };
  }

  async createExtendedLeaveRequest(
    user: RequestUser,
    dto: CreateExtendedLeaveRequestWithDetailsDto,
  ) {
    const { extended_leave_request, extended_leave_dates } = dto;

    const requestUser = await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      // query first the leave request to connect
      const leaveRequest = await this.prisma.hrLeaveRequest.findFirst({
        where: {
          id: dto.extended_leave_request.leave_request_id,
          // status: LeaveRequestStatus.approved, // or LeaveRequestStatus.processed
        },
        select: {
          id: true,
          employee_id: true,
          stage: true,
          status: true,
          is_active: true,
        },
      });

      if (!leaveRequest || leaveRequest.is_active === false) {
        throw new BadRequestException(
          'Leave request does not exists or is inactive',
        );
      }

      if (leaveRequest.status !== LeaveRequestStatus.approved) {
        throw new BadRequestException(
          'Leave request must be processed before extension can be created',
        );
      }

      if (leaveRequest.stage !== LeaveStage.leave_monitoring) {
        throw new BadRequestException(
          'Leave request stage must be in leave monitoring to proceed',
        );
      }

      if (extended_leave_dates.length === 0) {
        throw new BadRequestException('Extended leave dates cannot be empty');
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

      // Automatically generate return date
      let returnDate: Date | undefined;

      if (from && to) {
        returnDate = getNextWorkingDay(to);
      }

      // Check if the date range actually changed
      // const dateRangeChanged =
      //   from.getTime() !==
      //     new Date(dto.extended_leave_request.extension_date_from).getTime() ||
      //   to.getTime() !==
      //     new Date(dto.extended_leave_request.extension_date_to).getTime();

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
          'Duplicate extended leaave dates detected',
        );
      }

      const no_of_days = extended_leave_dates.reduce(
        (sum, d) => sum + (d.fraction ?? 1),
        0,
      );

      const conflict = await tx.hrLeaveDates.findFirst({
        where: {
          employee_id: leaveRequest.employee_id,
          leave_date: {
            in: extended_leave_dates.map((d) => new Date(d.leave_date)),
          },
          hr_extended_leave_request: {
            status: {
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

      const now = new Date();

      const extendedLeaveRequest =
        await this.prisma.hrExtendedLeaveRequest.create({
          data: {
            leave_request_id: extended_leave_request.leave_request_id,
            leave_category_id: extended_leave_request.leave_category_id,
            reliever_id: extended_leave_request.reliever_id,
            extension_date_from: from,
            extension_date_to: to,
            return_date: returnDate,
            // verifier_id: dto.extended_leave_request.verifier_id,
            // approver_id: dto.extended_leave_request.approver_id,
            // extended_leave_request_status:
            //   extended_leave_request.extended_leave_request_status,
            reason_for_extension: extended_leave_request.reason_for_extension,
            // contact_no_while_on_leave: extended_leave_request.contact_number,
            // address_while_on_leave: extended_leave_request.address_on_leave,
            no_of_days: no_of_days,
            ...(extended_leave_request.approver_ids !== undefined && {
              approvals: {
                create: extended_leave_request.approver_ids.map(
                  (approverId, index) => ({
                    step_type: HrRequestType.extended_leave_request_approval,
                    status: HrRequestApprovalStatus.draft,
                    approver_id: approverId,
                    sequence: index,
                    created_by: user.id,
                  }),
                ),
              },
            }),
            hr_extended_leave_dates: {
              create: extended_leave_dates.map((d) => ({
                leave_date: new Date(d.leave_date),
                employee: {
                  connect: { id: leaveRequest.employee_id },
                },
                hr_leave_request: {
                  connect: {
                    id: leaveRequest.id,
                  },
                },
                leave_compensation: d.leave_compensation,
                fraction: d.fraction ?? 1.0,
              })),
            },
            created_by: user.id,
          },
          include: {
            approvals: true,
            hr_extended_leave_dates: true,
            reliever: true,
          },
        });

      await this.leaveActivityLogService.log(
        {
          leaveRequestId: extendedLeaveRequest.leave_request_id,
          extendedLeaveId: extendedLeaveRequest.id,
          action: LEAVE_ACTIVITY.CREATED,
          actorId: user.id,
          stage: LeaveStage.leave_monitoring,
          occuredAt: now,
        },
        tx,
      );

      // const [verifierUser, approverUser, currentUser] = await Promise.all([
      //   tx.user.findUnique({
      //     where: {
      //       id: extended_leave_request.verifier_id,
      //     },
      //     select: {
      //       id: true,
      //       employee: {
      //         select: {
      //           person: {
      //             select: {
      //               first_name: true,
      //               middle_name: true,
      //               last_name: true,
      //             },
      //           },
      //         },
      //       },
      //     },
      //   }),

      //   tx.user.findUnique({
      //     where: {
      //       id: extended_leave_request.approver_id,
      //     },
      //     select: {
      //       id: true,
      //       employee: {
      //         select: {
      //           person: {
      //             select: {
      //               first_name: true,
      //               middle_name: true,
      //               last_name: true,
      //             },
      //           },
      //         },
      //       },
      //     },
      //   }),

      //   tx.user.findUnique({
      //     where: {
      //       id: requestUser.id,
      //     },
      //     select: {
      //       id: true,
      //       employee: {
      //         select: {
      //           person: {
      //             select: {
      //               first_name: true,
      //               middle_name: true,
      //               last_name: true,
      //             },
      //           },
      //         },
      //       },
      //     },
      //   }),
      // ]);

      // // build names
      // const verifierName = verifierUser
      //   ? [
      //       verifierUser.employee?.person?.first_name,
      //       verifierUser.employee?.person?.middle_name,
      //       verifierUser.employee?.person?.last_name,
      //     ]
      //       .filter(Boolean)
      //       .join(' ')
      //   : '';

      // const approverName = approverUser
      //   ? [
      //       approverUser.employee?.person?.first_name,
      //       approverUser.employee?.person?.middle_name,
      //       approverUser.employee?.person?.last_name,
      //     ]
      //       .filter(Boolean)
      //       .join(' ')
      //   : '';

      // const creatorName = currentUser
      //   ? [
      //       currentUser.employee?.person?.first_name,
      //       currentUser.employee?.person?.middle_name,
      //       currentUser.employee?.person?.last_name,
      //     ]
      //       .filter(Boolean)
      //       .join(' ')
      //   : '';

      // // ADD WORKFLOW ACTION
      // // If either verifier_id or approver_id is not empty it will create if its empty then it will not create
      // await tx.workflowAction.createMany({
      //   data: [
      //     {
      //       actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
      //       actionable_id: extendedLeaveRequest.id,
      //       action: WorkflowActionType.creation,
      //       acted_by: user.id,
      //       acted_at: new Date(),
      //       metadata: {
      //         title: {
      //           title: 'Extended Leave Request created',
      //           message: 'You have created a new Extended Leave Request',
      //           user: creatorName,
      //           role: 'creator',
      //         },
      //       },
      //     },

      //     ...(extendedLeaveRequest.verifier_id
      //       ? [
      //           {
      //             actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
      //             actionable_id: extendedLeaveRequest.id,
      //             action: WorkflowActionType.verification,
      //             acted_by: extendedLeaveRequest.verifier_id,
      //             metadata: {
      //               title: 'Verify Extended Leave Request',
      //               message: 'You have a new Verify Request',
      //               user: verifierName,
      //               role: 'verifier',
      //             },
      //             acted_at: null,
      //           },
      //         ]
      //       : []),

      //     ...(extendedLeaveRequest.approver_id
      //       ? [
      //           {
      //             actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
      //             actionable_id: extendedLeaveRequest.id,
      //             action: WorkflowActionType.approval,
      //             acted_by: extendedLeaveRequest.approver_id,
      //             metadata: {
      //               title: 'Approve Extended Leave Request',
      //               message: 'You have a new Approval Request',
      //               user: approverName,
      //               role: 'approver',
      //             },
      //             acted_at: null,
      //           },
      //         ]
      //       : []),
      //   ],
      // });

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

  async updateExtendedLeaveRequest(
    user: RequestUser,
    dto: UpdateExtendedLeaveRequestWithDetailsDto,
    extendedHrLeaveRequestId: string,
  ) {
    const { update_extended_leave_request, update_extended_leave_dates } = dto;

    const requestUser = await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const existingExtendedLeaveRequest =
        await tx.hrExtendedLeaveRequest.findUnique({
          where: {
            id: extendedHrLeaveRequestId,
          },
          include: {
            hr_leave_request: true,
          },
        });

      if (
        !existingExtendedLeaveRequest ||
        existingExtendedLeaveRequest.is_active === false
      ) {
        throw new NotFoundException('Leave Case does not exist, is inactive');
      }

      if (existingExtendedLeaveRequest.status !== LeaveRequestStatus.draft) {
        throw new BadRequestException('Invalid! status must be: draft');
      }

      const newDateFrom = update_extended_leave_request.extension_date_from
        ? new Date(update_extended_leave_request.extension_date_from)
        : existingExtendedLeaveRequest.extension_date_from;

      const newDateTo = update_extended_leave_request.extension_date_to
        ? new Date(update_extended_leave_request.extension_date_to)
        : existingExtendedLeaveRequest.extension_date_to;

      // Validate date range
      if (newDateFrom > newDateTo) {
        throw new BadRequestException(
          'Start date cannot be later than end date',
        );
      }

      const expectedDates: string[] = [];

      const current = new Date(newDateFrom);
      current.setUTCHours(0, 0, 0, 0);

      const end = new Date(newDateTo);
      end.setUTCHours(0, 0, 0, 0);

      // while (current <= end) {
      //   expectedDates.push(new Date(current));
      //   current.setUTCDate(current.getUTCDate() + 1);
      // }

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
                hr_extended_leave_request_id: extendedHrLeaveRequestId,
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

      // Fetch existing leave dates
      const existingDates = await tx.hrLeaveDates.findMany({
        where: {
          hr_leave_request_id: existingExtendedLeaveRequest.id,
        },
      });

      // Map existing dates by date string
      const existingDateMap = new Map(
        existingDates.map((d) => [d.leave_date.toISOString().split('T')[0], d]),
      );

      // Map submitted updates by date
      const submittedDateMap = new Map(
        (update_extended_leave_dates ?? []).map((d) => [
          d.extended_leave_date
            ? new Date(d.extended_leave_date).toISOString().split('T')[0]
            : '',
          d,
        ]),
      );

      // Synchronize dates with the selected date range
      for (const date of expectedDates) {
        const dateKey = date;

        const existingDate = existingDateMap.get(dateKey);
        const submittedDate = submittedDateMap.get(dateKey);

        if (existingDate) {
          // Preserve existing data unless explicitly updated
          if (submittedDate) {
            await tx.hrLeaveDates.update({
              where: {
                id: existingDate.id,
              },
              data: {
                leave_compensation:
                  submittedDate.extended_leave_compensation ??
                  existingDate.leave_compensation,

                fraction: submittedDate.fraction ?? existingDate.fraction,
              },
            });
          }
        } else {
          // New date within the updated date range
          if (!submittedDate?.extended_leave_compensation) {
            throw new BadRequestException(
              `Leave compensation is required for ${dateKey}`,
            );
          }

          await tx.hrLeaveDates.create({
            data: {
              hr_leave_request_id: existingExtendedLeaveRequest.id,
              employee_id:
                existingExtendedLeaveRequest.hr_leave_request.employee_id,
              leave_date: date,
              leave_compensation: submittedDate.extended_leave_compensation,
              fraction: submittedDate.fraction ?? 1.0,
            },
          });
        }
      }

      // Remove dates that are no longer within the selected range
      const expectedDateKeys = new Set(expectedDates);

      const datesToRemove = existingDates.filter(
        (d) => !expectedDateKeys.has(d.leave_date.toISOString().split('T')[0]),
      );

      if (datesToRemove.length > 0) {
        await tx.hrLeaveDates.deleteMany({
          where: {
            id: {
              in: datesToRemove.map((d) => d.id),
            },
            hr_leave_request_id: existingExtendedLeaveRequest.id,
          },
        });
      }

      // Dynamically fetch all active rows for this case from DB to get the true total
      // const allCurrentDates = await tx.hrLeaveDates.findMany({
      //   where: { hr_extended_leave_request_id: extendedHrLeaveRequestId },
      // });

      // const total_no_of_days = allCurrentDates.reduce(
      //   (sum, item) => sum + (item.fraction ?? 1.0),
      //   0,
      // );

      if (newDateTo) {
        const current = new Date(newDateFrom);

        while (current <= newDateTo) {
          expectedDates.push(current.toISOString().split('T')[0]);
          current.setDate(current.getDate() + 1);
        }
      }

      const noOfDays = expectedDates.length;

      // Check if the date range actually changed
      const dateRangeChanged =
        newDateFrom.getTime() !==
          existingExtendedLeaveRequest.extension_date_from.getTime() ||
        newDateTo.getTime() !==
          existingExtendedLeaveRequest.extension_date_to.getTime();

      // Automatically generate return date
      const returnDate = dateRangeChanged
        ? getNextWorkingDay(newDateTo)
        : existingExtendedLeaveRequest.return_date;

      // Fetch current pending workflow routing lines
      // const pendingWorkflowActions = await tx.workflowAction.findMany({
      //   where: {
      //     actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
      //     actionable_id: extendedHrLeaveRequestId,
      //     action: {
      //       in: [WorkflowActionType.verification, WorkflowActionType.approval],
      //     }, // Match your exact WorkflowActionType enum values
      //     acted_at: null, // Ensures we only look at uncompleted steps
      //   },
      // });

      // const currentVerificationStep = pendingWorkflowActions.find(
      //   (a) => a.action === WorkflowActionType.verification,
      // );

      // const currentApprovalStep = pendingWorkflowActions.find(
      //   (a) => a.action === WorkflowActionType.approval,
      // );

      // Handle verifier Update/Patch
      // if (update_extended_leave_request.verifier_id) {
      //   // Fetch name from User Table (since WorkflowAction.acted_by maps to User)
      //   const targetUser = await tx.user.findUnique({
      //     where: { id: update_extended_leave_request.verifier_id },
      //     include: {
      //       employee: {
      //         select: {
      //           person: {
      //             select: {
      //               first_name: true,
      //               last_name: true,
      //             },
      //           },
      //         },
      //       },
      //     },
      //   });

      //   const verifierName = targetUser
      //     ? `${targetUser.employee.person.first_name} ${targetUser.employee.person.last_name}`.trim()
      //     : 'Unknown User';

      //   if (currentVerificationStep) {
      //     // If assigned verifier changed, update the row
      //     if (
      //       currentVerificationStep.acted_by !==
      //       update_extended_leave_request.verifier_id
      //     ) {
      //       await tx.workflowAction.update({
      //         where: { id: currentVerificationStep.id },
      //         data: {
      //           acted_by: update_extended_leave_request.verifier_id,
      //           metadata: {
      //             title: 'Verify Extended Leave Request',
      //             message: 'You have a new Verify Request',
      //             user: verifierName,
      //             role: 'verifier',
      //           },
      //         },
      //       });
      //     }
      //   } else {
      //     // Edge case safety net: If it didnt exist for some reasion, create it
      //     await tx.workflowAction.create({
      //       data: {
      //         actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
      //         actionable_id: extendedHrLeaveRequestId,
      //         action: WorkflowActionType.verification,
      //         acted_by: update_extended_leave_request.verifier_id,
      //         acted_at: null,
      //         metadata: {
      //           title: 'Verify Extended Leave Request',
      //           message: 'You have a new Verify Request',
      //           user: verifierName,
      //           role: 'verifier',
      //         },
      //       },
      //     });
      //   }
      // }

      // // Handle Approver Update/patch
      // if (update_extended_leave_request.approver_id) {
      //   const targetUser = await tx.user.findUnique({
      //     where: { id: update_extended_leave_request.approver_id },
      //     include: {
      //       employee: {
      //         select: {
      //           person: {
      //             select: {
      //               first_name: true,
      //               last_name: true,
      //             },
      //           },
      //         },
      //       },
      //     },
      //   });

      //   const approverName = targetUser
      //     ? `${targetUser.employee.person?.first_name} ${targetUser.employee.person?.last_name}`.trim()
      //     : 'Unknown User';

      //   if (currentApprovalStep) {
      //     // If assigned approver change, update the row
      //     if (
      //       currentApprovalStep.acted_by !==
      //       update_extended_leave_request.approver_id
      //     ) {
      //       await tx.workflowAction.update({
      //         where: { id: currentApprovalStep.id },
      //         data: {
      //           acted_by: update_extended_leave_request.approver_id,
      //           metadata: {
      //             title: 'Approve Leave Request',
      //             message: 'You have a new Approval Request',
      //             user: approverName,
      //             role: 'approver',
      //           },
      //         },
      //       });
      //     }
      //   } else {
      //     // Edge case safety net: Create if missing
      //     await tx.workflowAction.create({
      //       data: {
      //         actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
      //         actionable_id: extendedHrLeaveRequestId,
      //         action: WorkflowActionType.approval,
      //         acted_by: update_extended_leave_request.approver_id,
      //         acted_at: null,
      //         metadata: {
      //           title: 'Approve Extended Leave Request',
      //           message: 'You have a new Approval Request',
      //           user: approverName,
      //           role: 'approver',
      //         },
      //       },
      //     });
      //   }
      // }

      // Update the parent master Extended Leave Request (IDs Remove from here)
      const updatedExtendedLeaveRequest =
        await tx.hrExtendedLeaveRequest.update({
          where: { id: extendedHrLeaveRequestId },
          data: {
            leave_category_id:
              update_extended_leave_request.leave_category_id ??
              existingExtendedLeaveRequest.leave_category_id,
            extension_date_from: newDateFrom,
            extension_date_to: newDateTo,
            return_date: returnDate,
            reason_for_extension:
              update_extended_leave_request.reason_for_extension ??
              existingExtendedLeaveRequest.reason_for_extension,
            contact_no_while_on_leave:
              update_extended_leave_request.contact_number ??
              existingExtendedLeaveRequest.contact_no_while_on_leave,
            address_while_on_leave:
              update_extended_leave_request.address_on_leave ??
              existingExtendedLeaveRequest.address_while_on_leave,
            no_of_days: noOfDays,
            reliever_id:
              update_extended_leave_request.reliever_id ??
              existingExtendedLeaveRequest.reliever_id,
            ...(update_extended_leave_request.approver_ids !== undefined && {
              approvals: {
                deleteMany: {},
                create: update_extended_leave_request.approver_ids.map(
                  (approverId, index) => ({
                    step_type: HrRequestType.extended_leave_request_approval,
                    status: HrRequestApprovalStatus.draft,
                    approver_id: approverId,
                    sequence: index,
                    created_by: user.id,
                  }),
                ),
              },
            }),
            updated_by: user.id,
            // Note: verifier_id and approver_id are omitted completely because they don't exist here!
          },
          include: {
            approvals: true,
          },
        });

      // Optional Log the "update" action itself for history trail
      await tx.workflowAction.create({
        data: {
          actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
          actionable_id: extendedHrLeaveRequestId,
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

  async statusCount(user: RequestUser) {
    await this.assertHrAccess(user.id);

    const whereCondition: Prisma.HrExtendedLeaveRequestWhereInput = {
      is_active: true,
      // ...(is_active === true)
    };

    // Execute queries
    const [counts] = await Promise.all([
      this.prisma.hrExtendedLeaveRequest.groupBy({
        by: ['status'],
        where: whereCondition, // This is {} if filter is empty, meaning "Fetch All"
        _count: { _all: true },
      }),
      this.prisma.hrExtendedLeaveRequest.count({
        where: { is_active: true }, // We always want this count regardless of the filter
      }),
    ]);

    // Build the response object with defaults
    const result = {
      all: 0,
      draft: 0,
      for_verification: 0,
      for_approval: 0,
      for_processing: 0,
      processed: 0,
      cancelled: 0,
      rejected: 0,
      // isActive: totalActiveCount,
    };

    // Populate the result based on the DB response
    counts.forEach((item) => {
      const statusKey = item.status.toLowerCase();

      // Check if the key exists in our object
      if (Object.prototype.hasOwnProperty.call(result, statusKey)) {
        // Cast the string to a valid key type
        const key = statusKey as keyof typeof result;

        const countValue = item._count._all;
        result[key] = countValue;
        result.all += countValue;
      }
    });

    return {
      status: 'success',
      message: 'Here is the status count for Extended Leave Requests',
      result,
    };
  }

  async submitExtendedLeave(extendedLeaveId: string, user: RequestUser) {
    const requestUser = await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const existingExtendedLeave = await tx.hrExtendedLeaveRequest.findUnique({
        where: { id: extendedLeaveId },
        include: {
          hr_leave_request: {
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
                },
              },
            },
          },
          approvals: true,
        },
      });

      if (!existingExtendedLeave || existingExtendedLeave.is_active === false) {
        throw new NotFoundException(
          'Extended Leave Request does not exist or is inactive',
        );
      }

      if (existingExtendedLeave.status !== LeaveRequestStatus.draft) {
        throw new BadRequestException('Invalid! status must be: approvd');
      }

      if (!existingExtendedLeave.approvals.length) {
        throw new BadRequestException(
          'No approvers assigned to this extended leave request',
        );
      }

      if (!existingExtendedLeave.reliever_id) {
        throw new BadRequestException(
          'No reliever assigned to this extended leave request',
        );
      }

      const now = new Date();

      await tx.hrRequestApproval.updateMany({
        where: { extended_leave_request_id: existingExtendedLeave.id },
        data: {
          status: LeaveRequestStatus.pending,
          updated_by: requestUser.id,
        },
      });

      const submitExtendedLeave = await tx.hrExtendedLeaveRequest.update({
        where: {
          id: existingExtendedLeave.id,
        },
        data: {
          status: LeaveRequestStatus.pending,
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

      await this.leaveActivityLogService.log({
        leaveRequestId: submitExtendedLeave.leave_request_id,
        extendedLeaveId: submitExtendedLeave.id,
        action: LEAVE_ACTIVITY.SUBMITTED,
        actorId: user.id,
        stage: LeaveStage.leave_monitoring,
        occuredAt: now,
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

  async processExtendedLeave(
    extendedHrLeaveRequestId: string,
    user: RequestUser,
  ) {
    const requestUser = await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const existingExtendedLeave = await tx.hrExtendedLeaveRequest.findUnique({
        where: {
          id: extendedHrLeaveRequestId,
        },
      });

      if (!existingExtendedLeave || existingExtendedLeave.is_active === false) {
        throw new NotFoundException(
          'Extended Leave Request does not exist or is inactive',
        );
      }

      if (existingExtendedLeave.status !== LeaveRequestStatus.for_processing) {
        throw new BadRequestException(
          'Invalid! status must be: for_processing',
        );
      }

      const now = new Date();

      const processExtendedLeave = await tx.hrExtendedLeaveRequest.update({
        where: {
          id: existingExtendedLeave.id,
        },
        data: {
          status: LeaveRequestStatus.processed,
          updated_by: requestUser.id,
        },
      });

      await this.leaveActivityLogService.log(
        {
          leaveRequestId: processExtendedLeave.leave_request_id,
          extendedLeaveId: processExtendedLeave.id,
          action: LEAVE_ACTIVITY.PROCESSED,
          actorId: user.id,
          stage: LeaveStage.leave_monitoring,
          occuredAt: now,
        },
        tx,
      );

      await tx.workflowAction.create({
        data: {
          actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
          actionable_id: extendedHrLeaveRequestId,
          action: WorkflowActionType.processing,
          acted_by: requestUser.id,
        },
      });

      const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
      const userPosition = requestUser.employee.position.name;

      return {
        status: 'success',
        message: 'Extended Leave Request Processed',
        processExtendedLeave,
        processed_by: `${userName} - ${userPosition}`,
      };
    });
  }

  async rejectExtendedLeave(
    extendedHrLeaveRequestId: string,
    user: RequestUser,
  ) {
    const requestUser = await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const existingExtendedLeave = await tx.hrExtendedLeaveRequest.findUnique({
        where: { id: extendedHrLeaveRequestId },
      });

      if (!existingExtendedLeave || existingExtendedLeave.is_active === false) {
        throw new NotFoundException(
          'Extended Leave Request does not exist or is inactive',
        );
      }

      const allowedStatuses: LeaveRequestStatus[] = [
        LeaveRequestStatus.for_verification,
        LeaveRequestStatus.for_approval,
        LeaveRequestStatus.for_processing,
      ];

      if (!allowedStatuses.includes(existingExtendedLeave.status)) {
        throw new BadRequestException(
          'Invalid! status must be: for_verification, for_approval or for_processing',
        );
      }

      const now = new Date();

      const rejectExtendedLeave = await tx.hrExtendedLeaveRequest.updateMany({
        where: {
          id: existingExtendedLeave.id,
        },
        data: {
          status: LeaveRequestStatus.rejected,
          updated_by: requestUser.id,
        },
      });

      if (rejectExtendedLeave.count === 0) {
        throw new BadRequestException('Update failed due to invalid status');
      }

      await tx.workflowAction.create({
        data: {
          actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
          actionable_id: extendedHrLeaveRequestId,
          action: WorkflowActionType.rejection,
          acted_by: requestUser.id,
        },
      });

      await this.leaveActivityLogService.log(
        {
          leaveRequestId: existingExtendedLeave.leave_request_id,
          extendedLeaveId: existingExtendedLeave.id,
          action: LEAVE_ACTIVITY.REJECTED,
          actorId: user.id,
          stage: LeaveStage.leave_request,
          occuredAt: now,
        },
        tx,
      );

      const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
      const userPosition = requestUser.employee.position.name;

      return {
        status: 'success',
        message: 'Extended Leave Request Rejected',
        rejectExtendedLeave,
        rejected_by: `${userName} - ${userPosition}`,
      };
    });
  }
}
