import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  HrRequestApprovalStatus,
  HrRequestType,
  LeaveRequestStatus,
  LeaveStage,
  LeaveTransactionType,
  Prisma,
  WorkflowActionType,
} from '@prisma/client';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { RequestUser } from 'src/utils/types/request-user.interface';
import {
  // CloseLeaveCaseDto,
  CreateLeaveRequestWithDetailsDto,
  UpdateBasicLeaveRequestDetailsDto,
  UpdateLeaveRequestWithDetailsDto,
} from './dto/leave-case.dto';
import { WORKFLOW_ENTITY } from 'src/utils/constants/workflow-entity.constants';
import { LeaveRequestWithMultiStatusPaginationDto } from 'src/utils/dtos/leave-request-pagination.dto';
import { ControlNumberService } from 'src/jobs/control-number/control-number.service';
import { getNextWorkingDay } from './helper/get-next-working-day.helper';
import { LeaveActivityLogService } from '../leave-activity-helper/leave-activity-log/leave-activity-log.service';
import { LEAVE_ACTIVITY } from '../leave-activity-helper/leave-activity.constants';
import { getRemainingLeaveCredits } from './helper/get-remaining-leave-credits.helper';

const OPEN_EXTENSION_STATUSES = ['draft', 'pending'] as const;

@Injectable()
export class LeaveCasesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly controlNumberService: ControlNumberService,
    private readonly leaveActivityLogService: LeaveActivityLogService,
  ) {}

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

  async getLeaveCase(hrLeaveRequestId: string, user: RequestUser) {
    await this.assertHrAccess(user.id);

    try {
      const leaveRequest = await this.prisma.hrLeaveRequest.findUnique({
        where: { id: hrLeaveRequestId, is_active: true },
        include: {
          category: {
            select: {
              id: true,
              category_name: true,
            },
          },
          hr_leave_dates: true,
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
              department: {
                select: {
                  name: true,
                },
              },
              company: {
                select: {
                  abbreviation: true,
                },
              },
              leave_credits: {
                include: {
                  category: {
                    select: {
                      id: true,
                      category_name: true,
                      is_with_pay: true,
                    },
                  },
                  credit: {
                    select: {
                      id: true,
                      code: true,
                    },
                  },
                },
              },
              employee_type: true,
              employment_status: {
                select: {
                  code: true,
                },
              },
            },
          },
          attachments: true,
          hr_extended_leave_request: {
            include: {
              hr_extended_leave_dates: true,
              category: {
                select: {
                  id: true,
                  category_name: true,
                },
              },
              reliever: {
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
              approvals: {
                include: {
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
              },
              attachments: true,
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
          approvals: {
            include: {
              approver: {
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
            },
          },
          activity_logs: {
            include: {
              actor: {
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
          },
        },
      });

      if (!leaveRequest) {
        throw new NotFoundException('Leave Request not found');
      }

      // const workflowActions = await this.prisma.workflowAction.findMany({
      //   where: {
      //     actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
      //     actionable_id: leaveRequest.id,
      //     action: {
      //       in: [WorkflowActionType.verification, WorkflowActionType.approval],
      //     },
      //   },
      //   include: {
      //     acted_by_user: {
      //       select: {
      //         id: true,
      //         employee: {
      //           select: {
      //             person: {
      //               select: {
      //                 first_name: true,
      //                 middle_name: true,
      //                 last_name: true,
      //               },
      //             },
      //             position: {
      //               select: {
      //                 name: true,
      //               },
      //             },
      //           },
      //         },
      //       },
      //     },
      //   },
      // });

      // const verifier = workflowActions.find(
      //   (a) => a.action === WorkflowActionType.verification,
      // );

      // const approver = workflowActions.find(
      //   (a) => a.action === WorkflowActionType.approval,
      // );

      const leave = {
        ...leaveRequest,
        // verifier: verifier?.acted_by_user ?? null,
        // approver: approver?.acted_by_user ?? null,
      };

      return {
        status: 'success',
        message: 'Here is the Leave Request',
        leaveRequest: leave,
      };
    } catch (e) {
      if (e instanceof NotFoundException) {
        throw e;
      }
    }
  }

  async getLeaveCases(
    user: RequestUser,
    dto: LeaveRequestWithMultiStatusPaginationDto,
  ) {
    const { search, sortBy, order, page, perPage } = dto;

    await this.assertHrAccess(user.id);

    const skip = (page - 1) * perPage;

    const whereCondition: Prisma.HrLeaveRequestWhereInput = {
      is_active: true,
    };

    const whereConditions: Prisma.HrLeaveRequestWhereInput = {};

    // Filter by status
    // if (
    //   status &&
    //   Object.values(LeaveRequestStatus).includes(status as LeaveRequestStatus)
    // ) {
    //   whereCondition.status = status as LeaveRequestStatus;
    // }

    // Filter by multi status
    if (dto.status?.length) {
      whereCondition.status = {
        in: dto.status,
      };
    }

    // Filter by multi stage
    if (dto.stage?.length) {
      whereCondition.stage = {
        in: dto.stage,
      };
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

    const [total, leaves] = await this.prisma.$transaction([
      this.prisma.hrLeaveRequest.count({
        where: {
          ...whereCondition,
          ...whereConditions,
        },
      }),
      this.prisma.hrLeaveRequest.findMany({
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
          hr_leave_dates: true,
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
              department: {
                select: {
                  name: true,
                },
              },
              company: {
                select: {
                  abbreviation: true,
                },
              },
              employee_type: true,
              employment_status: {
                select: {
                  code: true,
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
          attachments: true,
          approvals: {
            include: {
              approver: {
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
            },
          },
          activity_logs: {
            include: {
              actor: {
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
          },
        },
        skip,
        take: perPage,
        orderBy: {
          [safeSortBy]: order,
        },
      }),
    ]);

    // const leaveIds = leaves.map((l) => l.id);

    // const workflowActions = await this.prisma.workflowAction.findMany({
    //   where: {
    //     actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
    //     actionable_id: {
    //       in: leaveIds,
    //     },
    //     action: {
    //       in: [WorkflowActionType.verification, WorkflowActionType.approval],
    //     },
    //   },
    //   include: {
    //     acted_by_user: {
    //       select: {
    //         id: true,
    //         employee: {
    //           select: {
    //             person: {
    //               select: {
    //                 first_name: true,
    //                 middle_name: true,
    //                 last_name: true,
    //               },
    //             },
    //           },
    //         },
    //       },
    //     },
    //   },
    // });

    const formattedLeaves = leaves.map((leave) => {
      // const verifier = workflowActions.find(
      //   (a) =>
      //     a.actionable_id === leave.id &&
      //     a.action === WorkflowActionType.verification,
      // );
      // const approver = workflowActions.find(
      //   (a) =>
      //     a.actionable_id === leave.id &&
      //     a.action === WorkflowActionType.approval,
      // );
      return {
        ...leave,
        // verifier: verifier?.acted_by_user ?? null,
        // approver: approver?.acted_by_user ?? null,
      };
    });

    return {
      status: 'success',
      message: 'List of Leave Cases',
      count: total,
      page,
      perPage,
      leaves: formattedLeaves,
    };
  }

  async createLeaveCase(
    user: RequestUser,
    dto: CreateLeaveRequestWithDetailsDto,
  ) {
    const { leave_request } = dto;

    const requestUser = await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const { controlNumber, caseCode } = await this.generate(tx);

      // 1. Validate leave_dates
      // if (leave_dates?.length === 0) {
      //   throw new BadRequestException('Leave dates cannot be empty');
      // }

      // 2. Parse optional date range
      // const from = leave_request.date_from
      //   ? new Date(leave_request.date_from)
      //   : undefined;

      const from = new Date(leave_request.date_from);

      const to = leave_request.date_to
        ? new Date(leave_request.date_to)
        : undefined;

      // 3. Validate date range
      if (to && from > to) {
        throw new BadRequestException(
          'Start date cannot be later than end date.',
        );
      }

      // 4. Generate expected dates if both dates are provided
      const expectedDates: string[] = [];

      if (to) {
        const current = new Date(from);

        while (current <= to) {
          expectedDates.push(current.toISOString().split('T')[0]);
          current.setDate(current.getDate() + 1);
        }
      }

      const noOfDays = expectedDates.length;

      // Automatically generate return date
      let returnDate: Date | undefined;

      if (from && to) {
        returnDate = getNextWorkingDay(to);
      }

      const now = new Date();

      // 5. Get submitted leave dates
      // const inputDates = leave_dates?.map((d) =>
      //   new Date(d.leave_date).toISOString().split('T')[0],
      // ) ?? [];

      // if (from && to) {
      //   const sortedExpected = [...expectedDates].sort();
      //   const sortedInput = [...inputDates].sort();

      //   if (
      //     JSON.stringify(sortedExpected) !== JSON.stringify(sortedInput)
      //   ) {
      //     throw new BadRequestException(
      //       'Leave dates do not match the selected date range',
      //     );
      //   }
      // }

      // if (leave_dates?.length) {
      //   const uniqueDates = new Set(inputDates);

      //   if (uniqueDates.size !== inputDates.length) {
      //     throw new BadRequestException('Duplicate leave dates detected');
      //   }
      // }

      // const no_of_days = leave_dates?.reduce(
      //   (sum, d) => sum + (d.fraction ?? 1),
      //   0,
      // ) ?? 0;

      // // 9. Check conflicting leave dates
      // if (leave_dates?.length) {
      //   const conflict = await tx.hrLeaveDates.findFirst({
      //     where: {
      //       employee_id: leave_request.employee_id,
      //       leave_date: {
      //         in: leave_dates.map((d) => new Date(d.leave_date)),
      //       },
      //       hr_leave_request: {
      //         status: {
      //           notIn: [
      //             LeaveRequestStatus.cancelled,
      //             LeaveRequestStatus.rejected,
      //           ],
      //         },
      //       },
      //     },
      //   });

      //   if (conflict) {
      //     throw new BadRequestException(
      //       'Conflicting leave date exists (active request already exists)',
      //     );
      //   }
      // }

      const leaveRequest = await tx.hrLeaveRequest.create({
        data: {
          employee_id: leave_request.employee_id,
          control_number: controlNumber,
          leave_case_code: caseCode,
          leave_category_id: leave_request.leave_category_id,
          date_from: from,
          date_to: to!,
          no_of_days: noOfDays,
          return_date: returnDate,
          reason: leave_request.reason,
          contact_number: leave_request.contact_number,
          date_filed: new Date(),
          // address_on_leave: leave_request.address_on_leave,
          // no_of_days: no_of_days,
          // reliever_id: leave_request.reliever_id,
          // verifier_id: leave_request.verifier_id,
          // approver_id: leave_request.approver_id,
          created_by: requestUser.id,
          // hr_leave_dates: leave_dates?.length
          //   ? {
          //       create: leave_dates.map((d) => ({
          //         ...(d.leave_date && {
          //           leave_date: new Date(d.leave_date),
          //         }),
          //         employee: {
          //           connect: { id: leave_request.employee_id },
          //         },
          //         leave_compensation: d.leave_compensation,
          //         fraction: d.fraction ?? 1.0,
          //       })),
          //     }
          //   : undefined,
        },
        include: {
          hr_leave_dates: true,
          reliever: true,
          employee: true,
        },
      });

      await this.leaveActivityLogService.log(
        {
          leaveRequestId: leaveRequest.id,
          action: LEAVE_ACTIVITY.CREATED,
          actorId: user.id,
          stage: LeaveStage.leave_request,
          occuredAt: now,
        },
        tx,
      );

      //query users first
      // const [verifierUser, approverUser, currentUser] = await Promise.all([
      //   tx.user.findUnique({
      //     where: {
      //       id: leave_request.verifier_id,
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
      //       id: leave_request.approver_id,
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
      //       id: user.id,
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

      // build names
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
      //       actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
      //       actionable_id: leaveRequest.id,
      //       action: WorkflowActionType.creation,
      //       acted_by: user.id,
      //       acted_at: new Date(),
      //       metadata: {
      //         title: 'Leave Request created',
      //         message: 'You have created a new Leave Request',
      //         user: creatorName,
      //         role: 'creator',
      //       },
      //     },

      //     ...(leave_request.verifier_id
      //       ? [
      //           {
      //             actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
      //             actionable_id: leaveRequest.id,
      //             action: WorkflowActionType.verification,
      //             acted_by: leave_request.verifier_id,
      //             metadata: {
      //               title: 'Verify Leave Request',
      //               message: 'You have a new Verify Request',
      //               user: verifierName,
      //               role: 'verifier',
      //             },
      //             acted_at: null,
      //           },
      //         ]
      //       : []),

      //     ...(leave_request.approver_id
      //       ? [
      //           {
      //             actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
      //             actionable_id: leaveRequest.id,
      //             action: WorkflowActionType.approval,
      //             acted_by: leave_request.approver_id,
      //             metadata: {
      //               title: 'Approve Leave Request',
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
        message: 'Leave Request Created',
        leaveRequest,
        created_by: `${userName} - ${userPosition}`,
      };
    });
  }

  async updateLeaveCase(
    user: RequestUser,
    hrLeaveRequestId: string,
    dto: UpdateLeaveRequestWithDetailsDto,
  ) {
    const { update_leave_request, update_leave_dates } = dto;

    const requestUser = await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      // const { controlNumber, caseCode } = await this.generate(tx);

      // Verify the main leave request exists and can be edited
      const existingLeave = await tx.hrLeaveRequest.findUnique({
        where: {
          id: hrLeaveRequestId,
        },
      });

      if (!existingLeave || existingLeave.is_active === false) {
        throw new NotFoundException('Leave Case does not exist or is inactive');
      }

      if (existingLeave.status !== LeaveRequestStatus.draft) {
        throw new BadRequestException('Invalid! status must be: draft');
      }

      const newDateFrom = update_leave_request.date_from
        ? new Date(update_leave_request.date_from)
        : existingLeave.date_from;

      const newDateTo = update_leave_request.date_to
        ? new Date(update_leave_request.date_to)
        : existingLeave.date_to;

      // Validate date range
      if (newDateFrom > newDateTo) {
        throw new BadRequestException(
          'Start date cannot be later than end date',
        );
      }

      const expectedDates: Date[] = [];

      const current = new Date(newDateFrom);
      current.setUTCHours(0, 0, 0, 0);

      const end = new Date(newDateTo);
      end.setUTCHours(0, 0, 0, 0);

      while (current <= end) {
        expectedDates.push(new Date(current));
        current.setUTCDate(current.getUTCDate() + 1);
      }

      // 2. Process your leave dates list
      if (update_leave_dates && update_leave_dates.length > 0) {
        for (const d of update_leave_dates) {
          if (d.id) {
            // UPDATE an existing row using its specific record ID
            await tx.hrLeaveDates.update({
              where: { id: d.id },
              data: {
                leave_date: d.leave_date ? new Date(d.leave_date) : undefined,
                leave_compensation: d.leave_compensation,
                fraction: d.fraction,
              },
            });
          } else {
            // CREATE a new row because no record ID was provided
            // This explicitly ensures leave_date is provided, satisfying TypeScript!
            if (!d.leave_date) {
              throw new BadRequestException(
                'leave_date is required for new date entries',
              );
            }
            if (!d.leave_compensation) {
              throw new BadRequestException(
                'leave_compensation is required for new date entries',
              );
            }

            await tx.hrLeaveDates.create({
              data: {
                hr_leave_request_id: existingLeave.id,
                employee_id: existingLeave.employee_id,
                leave_date: new Date(d.leave_date),
                leave_compensation: d.leave_compensation,
                fraction: d.fraction ?? 1.0,
              },
            });
          }
        }
      }

      // Fetch existing leave dates
      const existingDates = await tx.hrLeaveDates.findMany({
        where: {
          hr_leave_request_id: existingLeave.id,
        },
      });

      // Map existing dates by date string
      const existingDateMap = new Map(
        existingDates.map((d) => [d.leave_date.toISOString().split('T')[0], d]),
      );

      // Map submitted updates by date
      const submittedDateMap = new Map(
        (update_leave_dates ?? []).map((d) => [
          d.leave_date
            ? new Date(d.leave_date).toISOString().split('T')[0]
            : '',
          d,
        ]),
      );

      // Synchronize dates with the selected date range
      for (const date of expectedDates) {
        const dateKey = date.toISOString().split('T')[0];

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
                  submittedDate.leave_compensation ??
                  existingDate.leave_compensation,

                fraction: submittedDate.fraction ?? existingDate.fraction,
              },
            });
          }
        } else {
          // New date within the updated date range
          if (!submittedDate?.leave_compensation) {
            throw new BadRequestException(
              `Leave compensation is required for ${dateKey}`,
            );
          }

          await tx.hrLeaveDates.create({
            data: {
              hr_leave_request_id: existingLeave.id,
              employee_id: existingLeave.employee_id,
              leave_date: date,
              leave_compensation: submittedDate.leave_compensation,
              fraction: submittedDate.fraction ?? 1.0,
            },
          });
        }
      }

      // Remove dates that are no longer within the selected range
      const expectedDateKeys = new Set(
        expectedDates.map((d) => d.toISOString().split('T')[0]),
      );

      const datesToRemove = existingDates.filter(
        (d) => !expectedDateKeys.has(d.leave_date.toISOString().split('T')[0]),
      );

      if (datesToRemove.length > 0) {
        await tx.hrLeaveDates.deleteMany({
          where: {
            id: {
              in: datesToRemove.map((d) => d.id),
            },
            hr_leave_request_id: existingLeave.id,
          },
        });
      }

      // 3. Dynamically fetch ALL active rows for this case from DB to get the true total
      // const allCurrentDates = await tx.hrLeaveDates.findMany({
      //   where: { hr_leave_request_id: existingLeave.id },
      // });

      // const total_no_of_days = allCurrentDates.reduce(
      //   (sum, item) => sum + (item.fraction ?? 1.0),
      //   0,
      // );

      const allCurrentDates = await tx.hrLeaveDates.findMany({
        where: {
          hr_leave_request_id: existingLeave.id,
        },
      });

      const total_no_of_days = allCurrentDates.reduce(
        (sum, item) => sum + (item.fraction ?? 1.0),
        0,
      );

      // Check if the date range actually changed
      const dateRangeChanged =
        newDateFrom.getTime() !== existingLeave.date_from.getTime() ||
        newDateTo.getTime() !== existingLeave.date_to.getTime();

      const returnDate = dateRangeChanged
        ? getNextWorkingDay(newDateTo)
        : existingLeave.return_date;

      // 2. WORKFLOW LOGIC: Fetch current pending workflow routing lines
      // const pendingWorkflowActions = await tx.workflowAction.findMany({
      //   where: {
      //     actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
      //     actionable_id: existingLeave.id,
      //     action: {
      //       in: [WorkflowActionType.verification, WorkflowActionType.approval],
      //     }, // Match your exact WorkflowActionType enum values
      //     acted_at: null, // Ensures we only look at uncompleted steps
      //   },
      // });

      // // 4. Handle Approver Update/Patch
      // if (update_leave_request.approver_ids) {
      //   const approverIds = update_leave_request.approver_ids;

      //   // Fetch all approvers
      //   const approvers = await tx.user.findMany({
      //     where: {
      //       id: {
      //         in: approverIds,
      //       },
      //     },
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

      //   // Fetch existing workflow approval actions
      //   const existingWorkflowActions = await tx.workflowAction.findMany({
      //     where: {
      //       actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
      //       actionable_id: existingLeave.id,
      //       action: WorkflowActionType.approval,
      //     },
      //     orderBy: {
      //       created_at: 'asc',
      //     },
      //   });

      //   // Synchronize workflow actions
      //   for (let index = 0; index < approverIds.length; index++) {
      //     const approverId = approverIds[index];

      //     const targetUser = approvers.find(
      //       (approver) => approver.id === approverId,
      //     );

      //     if (!targetUser) {
      //       throw new BadRequestException(
      //         `Approver with Id ${approverId} does not exist`,
      //       );
      //     }

      //     const approverName =
      //       `${targetUser.employee.person.first_name ?? ''} ${
      //         targetUser.employee.person.last_name ?? ''
      //       }`.trim();

      //     const existingAction = existingWorkflowActions[index];

      //     if (existingAction) {
      //       // Update existing approval action
      //       await tx.workflowAction.update({
      //         where: {
      //           id: existingAction.id,
      //         },
      //         data: {
      //           acted_by: approverId,
      //           acted_at: null,
      //           metadata: {
      //             title: 'Approve Leave Request',
      //             message: 'You have a new Approval Request',
      //             user: approverName,
      //             role: 'approver',
      //             sequence: index,
      //           },
      //         },
      //       });
      //     } else {
      //       // Create missing approval action
      //       await tx.workflowAction.create({
      //         data: {
      //           actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
      //           actionable_id: existingLeave.id,
      //           action: WorkflowActionType.approval,
      //           acted_by: approverId,
      //           // acted_at: null,
      //           metadata: {
      //             title: 'Approve Leave Request',
      //             message: 'You have a new Approval Request',
      //             user: approverName,
      //             role: 'approver',
      //             sequence: index,
      //           },
      //         },
      //       });
      //     }
      //   }

      //   // Remove excess approval actions if approvers were removed
      //   if (existingWorkflowActions.length > approverIds.length) {
      //     const excessActions = existingWorkflowActions.slice(
      //       approverIds.length,
      //     );

      //     await tx.workflowAction.deleteMany({
      //       where: {
      //         id: {
      //           in: excessActions.map((action) => action.id),
      //         },
      //       },
      //     });
      //   }
      // }

      if (update_leave_dates?.length === 0) {
        throw new BadRequestException('Leave dates cannot be empty');
      }

      // 5. Update the parent master Leave Request (IDs REMOVED FROM HERE)
      const updateLeaveRequest = await tx.hrLeaveRequest.update({
        where: { id: existingLeave.id },
        data: {
          // control_number: controlNumber ?? existingLeave.control_number,
          // leave_case_code: caseCode ?? existingLeave.leave_case_code,
          leave_category_id:
            update_leave_request.leave_category_id ??
            existingLeave.leave_category_id,
          date_from: newDateFrom,
          date_to: newDateTo,

          // Automatically update return date when range changes
          return_date: returnDate,

          reason: update_leave_request.reason ?? existingLeave.reason,
          contact_number:
            update_leave_request.contact_number ?? existingLeave.contact_number,
          address_on_leave:
            update_leave_request.address_on_leave ??
            existingLeave.address_on_leave,
          no_of_days: total_no_of_days,
          reliever_id:
            update_leave_request.reliever_id ?? existingLeave.reliever_id,
          // Only update approvals if approver_ids was submitted
          ...(update_leave_request.approver_ids !== undefined && {
            approvals: {
              deleteMany: {},
              create: update_leave_request.approver_ids.map(
                (approverId, index) => ({
                  step_type: HrRequestType.leave_request_approval,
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
          approvals: {
            include: {
              approver: {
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
            },
          },
          hr_leave_dates: true,
        },
      });

      // 3. Optional: Log the "update" action itself for history trail
      await tx.workflowAction.create({
        data: {
          actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
          actionable_id: existingLeave.id,
          action: WorkflowActionType.patch,
          acted_by: user.id, // The person performing the edit
          acted_at: new Date(),
          metadata: {
            title: 'Leave Request updated',
            message: 'Leave Request draft details were modified',
            user: `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`, // Adjust based on your RequestUser object
            role: 'creator',
          },
        },
      });

      return {
        status: 'success',
        message: 'Leave Request updated successfully',
        updateLeaveRequest,
      };
    });
  }

  async updateBasicLeaveDetails(
    user: RequestUser,
    hrLeaveRequestId: string,
    dto: UpdateBasicLeaveRequestDetailsDto,
  ) {
    const requestUser = await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      // Verify the main leave request exists and can be edited
      const existingLeave = await tx.hrLeaveRequest.findUnique({
        where: {
          id: hrLeaveRequestId,
        },
      });

      if (!existingLeave || existingLeave.is_active === false) {
        throw new NotFoundException('Leave Case does not exist or is inactive');
      }

      if (existingLeave.status !== LeaveRequestStatus.draft) {
        throw new BadRequestException('Invalid! status must be: draft');
      }

      const newDateFrom = dto.date_from
        ? new Date(dto.date_from)
        : existingLeave.date_from;

      const newDateTo = dto.date_to
        ? new Date(dto.date_to)
        : existingLeave.date_to;

      // Validate date range
      if (newDateFrom > newDateTo) {
        throw new BadRequestException(
          'Start date cannot be later than end date',
        );
      }

      // Check if the date range actually changed
      const dateRangeChanged =
        newDateFrom.getTime() !== existingLeave.date_from.getTime() ||
        newDateTo.getTime() !== existingLeave.date_to.getTime();

      // 4. Generate expected dates if both dates are provided
      const expectedDates: string[] = [];

      if (newDateTo) {
        const current = new Date(newDateFrom);

        while (current <= newDateTo) {
          expectedDates.push(current.toISOString().split('T')[0]);
          current.setDate(current.getDate() + 1);
        }
      }

      const noOfDays = expectedDates.length;

      const updateLeaveRequest = await tx.hrLeaveRequest.update({
        where: { id: existingLeave.id },
        data: {
          leave_category_id:
            dto.leave_category_id ?? existingLeave.leave_category_id,
          date_from: newDateFrom,
          date_to: newDateTo,

          // Automatically update return date when range changes
          return_date: dateRangeChanged
            ? getNextWorkingDay(newDateTo)
            : existingLeave.return_date,

          reason: dto.reason ?? existingLeave.reason,
          contact_number: dto.contact_number ?? existingLeave.contact_number,
          address_on_leave:
            dto.address_on_leave ?? existingLeave.address_on_leave,
          no_of_days: noOfDays,
          updated_by: user.id,
        },
        include: {
          approvals: {
            include: {
              approver: {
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
            },
          },
        },
      });

      // 3. Optional: Log the "update" action itself for history trail
      await tx.workflowAction.create({
        data: {
          actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
          actionable_id: existingLeave.id,
          action: WorkflowActionType.patch,
          acted_by: user.id, // The person performing the edit
          acted_at: new Date(),
          metadata: {
            title: 'Leave Request updated',
            message: 'Leave Request draft details were modified',
            user: `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`, // Adjust based on your RequestUser object
            role: 'creator',
          },
        },
      });

      return {
        status: 'success',
        message: 'Leave Request updated successfully',
        updateLeaveRequest,
      };
    });
  }

  // async addLeaveDates(
  //   hrLeaveRequestId: string,
  //   user: RequestUser,
  //   dto: AddLeaveDatesWithDetailsDto,
  // ) {
  //   await this.assertHrAccess(user.id);

  //   const toKey = (d: Date) => d.toISOString().split('T')[0];

  //   const toUtcDate = (value: string | Date) => {
  //     const key =
  //       typeof value === 'string' ? value.split('T')[0] : toKey(value);
  //     return new Date(`${key}T00:00:00.000Z`);
  //   };

  //   // Builds every date from `from` to `to` (inclusive).
  //   // If your create flow skips weekends/holidays, apply the same rule here.
  //   const buildDateRange = (from: Date, to: Date): Date[] => {
  //     const dates: Date[] = [];
  //     const cursor = toUtcDate(from);
  //     const end = toUtcDate(to);

  //     while (cursor <= end) {
  //       dates.push(new Date(cursor));
  //       cursor.setUTCDate(cursor.getUTCDate() + 1);
  //     }

  //     return dates;
  //   };

  //   return this.prisma.$transaction(async (tx) => {
  //     const existingLeave = await tx.hrLeaveRequest.findUnique({
  //       where: { id: hrLeaveRequestId },
  //     });

  //     if (!existingLeave || existingLeave.is_active === false) {
  //       throw new NotFoundException('Leave Case does not exist or is inactive');
  //     }

  //     if (existingLeave.status !== LeaveRequestStatus.draft) {
  //       throw new BadRequestException('Invalid! status must be: draft');
  //     }

  //     const submittedDates = dto.update_leave_dates ?? [];

  //     // Every submitted item must have a date
  //     if (submittedDates.some((d) => !d.leave_date)) {
  //       throw new BadRequestException(
  //         'Every leave date entry requires leave_date',
  //       );
  //     }

  //     // Normalize submitted dates once
  //     const submittedDateKeys = submittedDates.map((d) =>
  //       toKey(toUtcDate(d.leave_date)),
  //     );

  //     // Check duplicate dates
  //     if (new Set(submittedDateKeys).size !== submittedDateKeys.length) {
  //       throw new BadRequestException('Duplicate leave dates are not allowed');
  //     }

  //     // EXPECTED dates come from the leave request's own range, NOT the payload
  //     const expectedDates = buildDateRange(
  //       existingLeave.date_from,
  //       existingLeave.date_to,
  //     );
  //     const expectedDateKeys = new Set(expectedDates.map(toKey));

  //     // Dates outside the leave request range
  //     const invalidDates = submittedDateKeys.filter(
  //       (key) => !expectedDateKeys.has(key),
  //     );

  //     if (invalidDates.length > 0) {
  //       throw new BadRequestException(
  //         `The following dates are outside the leave request range: ${invalidDates.join(', ')}`,
  //       );
  //     }

  //     // Dates in the range that were not submitted
  //     const submittedKeySet = new Set(submittedDateKeys);
  //     const missingDates = [...expectedDateKeys].filter(
  //       (key) => !submittedKeySet.has(key),
  //     );

  //     if (missingDates.length > 0) {
  //       throw new BadRequestException(
  //         `The following dates are missing from the submitted leave dates: ${missingDates.join(', ')}`,
  //       );
  //     }

  //     // Conflicts with the employee's OTHER leave requests
  //     const conflictingDates = await tx.hrLeaveDates.findMany({
  //       where: {
  //         employee_id: existingLeave.employee_id,
  //         leave_date: { in: expectedDates },
  //         hr_leave_request_id: { not: existingLeave.id },
  //       },
  //       select: {
  //         leave_date: true,
  //         hr_leave_request_id: true,
  //       },
  //     });

  //     if (conflictingDates.length > 0) {
  //       const conflictDateList = conflictingDates
  //         .map((d) => toKey(d.leave_date))
  //         .join(', ');

  //       throw new BadRequestException(
  //         `Leave date conflict detected. The employee already has leave records on: ${conflictDateList}`,
  //       );
  //     }

  //     // Existing dates of this leave request
  //     const existingDates = await tx.hrLeaveDates.findMany({
  //       where: { hr_leave_request_id: existingLeave.id },
  //     });

  //     const existingDateMap = new Map(
  //       existingDates.map((d) => [toKey(d.leave_date), d]),
  //     );

  //     const submittedDateMap = new Map(
  //       submittedDates.map((d) => [toKey(toUtcDate(d.leave_date)), d]),
  //     );

  //     // Synchronize dates with the leave request range
  //     for (const date of expectedDates) {
  //       const dateKey = toKey(date);
  //       const existingDate = existingDateMap.get(dateKey);
  //       const submittedDate = submittedDateMap.get(dateKey);

  //       if (existingDate) {
  //         if (submittedDate) {
  //           await tx.hrLeaveDates.update({
  //             where: { id: existingDate.id },
  //             data: {
  //               leave_compensation:
  //                 submittedDate.leave_compensation ??
  //                 existingDate.leave_compensation,
  //               fraction: submittedDate.fraction ?? existingDate.fraction,
  //             },
  //           });
  //         }
  //       } else {
  //         if (!submittedDate?.leave_compensation) {
  //           throw new BadRequestException(
  //             `Leave compensation is required for ${dateKey}`,
  //           );
  //         }

  //         await tx.hrLeaveDates.create({
  //           data: {
  //             hr_leave_request_id: existingLeave.id,
  //             employee_id: existingLeave.employee_id,
  //             leave_date: date,
  //             leave_compensation: submittedDate.leave_compensation,
  //             fraction: submittedDate.fraction ?? 1.0,
  //           },
  //         });
  //       }
  //     }

  //     // Remove dates that are no longer within the leave request range
  //     const datesToRemove = existingDates.filter(
  //       (d) => !expectedDateKeys.has(toKey(d.leave_date)),
  //     );

  //     if (datesToRemove.length > 0) {
  //       await tx.hrLeaveDates.deleteMany({
  //         where: {
  //           id: { in: datesToRemove.map((d) => d.id) },
  //           hr_leave_request_id: existingLeave.id,
  //         },
  //       });
  //     }

  //     const updatedLeaveDates = await tx.hrLeaveDates.findMany({
  //       where: { hr_leave_request_id: existingLeave.id },
  //       orderBy: { leave_date: 'asc' },
  //     });

  //     return {
  //       message: 'Leave dates successfully updated',
  //       data: updatedLeaveDates,
  //     };
  //   });
  // }

  async statusCount(user: RequestUser) {
    // Count per status and also if isActive is true or false
    // const { is_active } = dto;

    // const whereCondition: Prisma.ApplicantWhereInput = {
    //   ...(is_active !== undefined && { is_active }),
    // };

    await this.assertHrAccess(user.id);

    const whereCondition: Prisma.HrLeaveRequestWhereInput = {
      is_active: true,
      // ...(is_active === true)
    };

    // Execute queries
    const [counts] = await Promise.all([
      this.prisma.hrLeaveRequest.groupBy({
        by: ['status'],
        where: whereCondition, // This is {} if filter is empty, meaning "Fetch All"
        _count: { _all: true },
      }),
      this.prisma.hrLeaveRequest.count({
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
      message: 'Here is the status count for Leave Requests',
      result,
    };
  }

  async submitLeave(hrLeaveRequestId: string, user: RequestUser) {
    const requestUser = await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const existingLeave = await tx.hrLeaveRequest.findUnique({
        where: { id: hrLeaveRequestId },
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
          approvals: true,
        },
      });

      if (!existingLeave || existingLeave.is_active === false) {
        throw new NotFoundException(
          'Leave Case does not exist or is inactive.',
        );
      }

      if (existingLeave.status !== LeaveRequestStatus.draft) {
        throw new BadRequestException('Invalid! status must be draft');
      }

      if (!existingLeave.approvals.length) {
        throw new BadRequestException(
          'No approvers assigned to this leave request',
        );
      }

      if (!existingLeave.reliever_id) {
        throw new BadRequestException(
          'No reliever assigned to this leave request',
        );
      }

      const now = new Date();

      await tx.hrRequestApproval.updateMany({
        where: { leave_request_id: existingLeave.id },
        data: {
          status: HrRequestApprovalStatus.pending,
          updated_by: requestUser.id,
        },
      });

      const submitLeave = await tx.hrLeaveRequest.update({
        where: { id: existingLeave.id },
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
        leaveRequestId: submitLeave.id,
        action: LEAVE_ACTIVITY.SUBMITTED,
        actorId: user.id,
        stage: LeaveStage.leave_monitoring,
        occuredAt: now,
      });

      await tx.workflowAction.create({
        data: {
          actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
          actionable_id: existingLeave.id,
          action: WorkflowActionType.submission,
          acted_by: user.id,
        },
      });

      const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
      const userPosition = requestUser.employee.position.name;

      return {
        status: 'success',
        message: 'Leave Request Submitted',
        submitLeave,
        submitted_by: `${userName} - ${userPosition}`,
      };
    });
  }

  // async processLeave(hrLeaveRequestId: string, user: RequestUser) {
  //   const requestUser = await this.assertHrAccess(user.id);

  //   return this.prisma.$transaction(async (tx) => {
  //     const existingLeave = await tx.hrLeaveRequest.findUnique({
  //       where: { id: hrLeaveRequestId },
  //       include: {
  //         employee: {
  //           select: {
  //             person: {
  //               select: {
  //                 first_name: true,
  //                 middle_name: true,
  //                 last_name: true,
  //               },
  //             },
  //           },
  //         },
  //       },
  //     });

  //     if (!existingLeave || existingLeave.is_active === false) {
  //       throw new NotFoundException(
  //         'Leave Request does not exists or is inactive',
  //       );
  //     }

  //     if (existingLeave.status !== LeaveRequestStatus.for_processing) {
  //       throw new BadRequestException(
  //         'Invalid! status must be: for_processing',
  //       );
  //     }

  //     const first_name = requestUser.employee.person.first_name;
  //     const last_name = requestUser.employee.person.last_name;

  //     const now = new Date();

  //     // Find employee leave credits
  //     const leaveCredit = await tx.hrEmployeeLeaveCredits.findUnique({
  //       where: {
  //         employee_id_leave_category_id_year: {
  //           employee_id: existingLeave.employee_id,
  //           leave_category_id: existingLeave.leave_category_id!,
  //           year: existingLeave.date_from.getFullYear(),
  //         },
  //       },
  //     });

  //     if (!leaveCredit) {
  //       throw new NotFoundException(
  //         'Employee leave credits not found',
  //       );
  //     }

  //     const leaveDays = existingLeave.no_of_days ?? 0;

  //     // Calculate remaining credits
  //     const remaining = getRemainingLeaveCredits(
  //       leaveCredit.total,
  //       leaveCredit.used,
  //     );

  //     // Validate available credits
  //     if (remaining < leaveDays) {
  //       throw new BadRequestException(
  //         'Insufficient leave credits',
  //       );
  //     }

  //     // Increment used credits only
  //     const updatedCredit = await tx.hrEmployeeLeaveCredits.updateMany({
  //       where: { id: leaveCredit.id, used: { lte: leaveCredit.total - leaveDays }, },
  //       data: {
  //         used: {
  //           increment: leaveDays,
  //         },
  //       },
  //     });

  //     if (updatedCredit.count === 0) {
  //       throw new BadRequestException(
  //         'Insufficient leave credits or credits have already changed',
  //       );
  //     }

  //     const processLeave = await tx.hrLeaveRequest.update({
  //       where: {
  //         id: existingLeave.id,
  //       },
  //       data: {
  //         status: LeaveRequestStatus.processed,
  //         date_processed: new Date(),
  //         updated_by: requestUser.id,
  //         processed_by: `${first_name} ${last_name}`,
  //       },
  //     });

  //     await tx.hrEmployeeLeaveCredits.update({
  //       where: { id: existingLeave.id },
  //       data: {

  //       },
  //     });

  //     await tx.workflowAction.create({
  //       data: {
  //         actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
  //         actionable_id: existingLeave.id,
  //         action: WorkflowActionType.processing,
  //         acted_by: requestUser.id,
  //       },
  //     });

  //     await this.leaveActivityLogService.log(
  //       {
  //         leaveRequestId: hrLeaveRequestId,
  //         action: LEAVE_ACTIVITY.PROCESSED,
  //         actorId: user.id,
  //         stage: LeaveStage.leave_monitoring,
  //         occuredAt: now,
  //       },
  //       tx,
  //     );

  //     const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
  //     const userPosition = requestUser.employee.position.name;

  //     return {
  //       status: 'success',
  //       message: 'Leave Request Processed',
  //       processLeave,
  //       processed_by: `${userName} - ${userPosition}`,
  //     };
  //   });
  // }

  async rejectLeave(hrLeaveRequestId: string, user: RequestUser) {
    const requestUser = await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const existingLeave = await tx.hrLeaveRequest.findUnique({
        where: { id: hrLeaveRequestId },
      });

      if (!existingLeave || existingLeave.is_active === false) {
        throw new NotFoundException(
          'Leave Request does not exist or is inactive',
        );
      }

      // const allowedStatuses: LeaveRequestStatus[] = [
      //   LeaveRequestStatus.for_verification,
      //   LeaveRequestStatus.for_approval,
      //   LeaveRequestStatus.for_processing,
      // ];

      // if (!allowedStatuses.includes(existingLeave.status)) {
      //   throw new BadRequestException(
      //     'Invalid! status must be: for_verification, for_approval or for_processing',
      //   );
      // }

      if (
        existingLeave.status !== LeaveRequestStatus.approved ||
        existingLeave.stage !== LeaveStage.case_closed
      ) {
        throw new BadRequestException(
          'Leave Request must be  status approved and stage case_closed to be rejected',
        );
      }

      const now = new Date();

      const rejectLeave = await tx.hrLeaveRequest.updateMany({
        where: {
          id: existingLeave.id,
        },
        data: {
          status: LeaveRequestStatus.rejected,
          updated_by: requestUser.id,
        },
      });

      if (rejectLeave.count === 0) {
        throw new BadRequestException('Update failed due to invalid status');
      }

      await tx.workflowAction.create({
        data: {
          actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
          actionable_id: existingLeave.id,
          action: WorkflowActionType.rejection,
          acted_by: requestUser.id,
        },
      });

      await this.leaveActivityLogService.log(
        {
          leaveRequestId: hrLeaveRequestId,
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
        message: 'Leave Request Rejected',
        rejectLeave,
        rejected_by: `${userName} - ${userPosition}`,
      };
    });
  }

  async caseCloseLeaveRequest(
    hrLeaveRequestId: string,
    actorId: string | null,
    // dto: CloseLeaveCaseDto = {},
    // opts: { autoClosed?: boolean } = {},
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existingLeave = await tx.hrLeaveRequest.findUnique({
        where: { id: hrLeaveRequestId },
        include: {
          hr_extended_leave_request: {
            where: { is_active: true },
            select: { id: true, status: true },
          },
        },
      });

      if (!existingLeave || existingLeave.is_active === false) {
        throw new NotFoundException('Leave Request not found or is inactive');
      }

      if (existingLeave.stage === LeaveStage.case_closed) {
        throw new ConflictException('Leave case is already closed');
      }

      if (existingLeave.stage !== LeaveStage.leave_monitoring) {
        throw new BadRequestException(
          'Only leave requests in the Leave Monitoring stage can be closed',
        );
      }

      const hasOpenExtension = existingLeave.hr_extended_leave_request.some(
        (e) =>
          (OPEN_EXTENSION_STATUSES as readonly string[]).includes(e.status),
      );

      if (hasOpenExtension) {
        throw new BadRequestException(
          'Resolve pending extended leave requests before closing the case',
        );
      }

      // Find employee leave credits
      const leaveCredit = await tx.hrEmployeeLeaveCredits.findUnique({
        where: {
          employee_id_leave_category_id_year: {
            employee_id: existingLeave.employee_id,
            leave_category_id: existingLeave.leave_category_id!,
            year: existingLeave.date_from.getFullYear(),
          },
        },
      });

      if (!leaveCredit) {
        throw new NotFoundException('Employee leave credits not found');
      }

      const leaveDays = existingLeave.no_of_days ?? 0;

      // Calculate remaining credits
      const remaining = getRemainingLeaveCredits(
        leaveCredit.total,
        leaveCredit.used,
      );

      // Validate available credits
      if (remaining < leaveDays) {
        throw new BadRequestException('Insufficient leave credits');
      }

      // Increment used credits only
      const updatedCredit = await tx.hrEmployeeLeaveCredits.updateMany({
        where: {
          id: leaveCredit.id,
          used: { lte: leaveCredit.total - leaveDays },
        },
        data: {
          transaction_type: LeaveTransactionType.deduct,
          used: {
            increment: leaveDays,
          },
        },
      });

      if (updatedCredit.count === 0) {
        throw new BadRequestException(
          'Insufficient leave credits or credits have already changed',
        );
      }

      const now = new Date();

      // const closingRemarks = opts.autoClosed
      //   ? 'Automatically closed on return date.'
      //   : (dto.closing_remarks ?? null);

      // Race-safe: only flips if still in leave_monitoring
      const { count } = await tx.hrLeaveRequest.updateMany({
        where: { id: hrLeaveRequestId, stage: LeaveStage.leave_monitoring },
        data: {
          stage: LeaveStage.case_closed,
          // closed_at: now,
          // closed_by: actorId,
          // closing_remarks: closingRemarks,
          updated_by: actorId,
        },
      });

      if (count === 0) {
        throw new ConflictException(
          'Unable to close this leave case. It may have already been updated. Please refresh and try again.',
        );
      }

      await this.leaveActivityLogService.log(
        {
          leaveRequestId: hrLeaveRequestId,
          action: LEAVE_ACTIVITY.CASE_CLOSED,
          actorId, // null = system
          stage: LeaveStage.case_closed,
          // metadata: {
          //   closing_remarks: closingRemarks,
          //   auto_closed: opts.autoClosed ?? false,
          // },
          occuredAt: now,
        },
        tx,
      );

      return tx.hrLeaveRequest.findUnique({ where: { id: hrLeaveRequestId } });
    });
  }

  async closeLeaveRequest(
    hrLeaveRequestId: string,
    actorId: string | null,
    opts: { autoClosed?: boolean } = {},
  ) {
    // await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const leaveRequest = await tx.hrLeaveRequest.findUnique({
        where: { id: hrLeaveRequestId },
        include: {
          hr_extended_leave_request: {
            where: { is_active: true },
            select: { id: true, status: true },
          },
        },
      });

      if (!leaveRequest || leaveRequest.is_active === false) {
        throw new NotFoundException('Leave Request not found or is inactive');
      }

      // if (leaveRequest.stage === LeaveStage.case_closed) {
      //   throw new ConflictException('Leave case is already closed');
      // }

      if (
        (leaveRequest.stage !== LeaveStage.leave_monitoring &&
          leaveRequest.stage !== LeaveStage.case_closed) ||
        leaveRequest.status !== LeaveRequestStatus.approved
      ) {
        throw new BadRequestException(
          'Only leave requests in Leave Monitoring or Case Closed stage with Approved status can be closed',
        );
      }

      // if plan to add more allowed stages in the future.
      // if (
      //   ![
      //     LeaveStage.leave_monitoring,
      //     LeaveStage.case_closed,
      //   ].includes(leaveRequest.stage) ||
      //   leaveRequest.status !== LeaveRequestStatus.approved
      // ) {
      //   throw new BadRequestException(
      //     'Leave request must be in Leave Monitoring or Case Closed stage and have Approved status',
      //   );
      // }

      // const hasOpenExtension = leaveRequest.hr_extended_leave_request.some((e) =>
      //   (OPEN_EXTENSION_STATUSES as readonly string[]).includes(
      //     e.extended_leave_request_status,
      //   ),
      // );

      // if (hasOpenExtension) {
      //   throw new BadRequestException(
      //     'Resolve pending extended leave requests before closing the case',
      //   );
      // }

      const now = new Date();

      const closingRemarks = opts.autoClosed
        ? 'Automatically closed on return date.'
        : null;

      // Race-safe: only flips if still in leave_monitoring or case_closed
      const { count } = await tx.hrLeaveRequest.updateMany({
        where: {
          id: hrLeaveRequestId,
          status: LeaveRequestStatus.approved,
          stage: {
            in: [LeaveStage.leave_monitoring, LeaveStage.case_closed],
          },
        },
        data: {
          stage: LeaveStage.closed,
          closed_at: now,
          closed_by: actorId,
          closing_remarks: closingRemarks,
          updated_by: actorId,
        },
      });

      if (count === 0) {
        throw new ConflictException(
          'Unable to close this leave case. It may have already been updated. Please refresh and try again.',
        );
      }

      await this.leaveActivityLogService.log(
        {
          leaveRequestId: hrLeaveRequestId,
          action: LEAVE_ACTIVITY.CLOSED,
          actorId, // null = system
          stage: LeaveStage.closed,
          metadata: {
            closing_remarks: closingRemarks,
            auto_closed: opts.autoClosed ?? false,
          },
          occuredAt: now,
        },
        tx,
      );

      return tx.hrLeaveRequest.findUnique({ where: { id: hrLeaveRequestId } });
    });
  }
}
