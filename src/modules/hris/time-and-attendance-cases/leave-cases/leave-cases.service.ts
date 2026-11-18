import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { LeaveRequestStatus, Prisma, WorkflowActionType } from '@prisma/client';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { RequestUser } from 'src/utils/types/request-user.interface';
import {
  CreateLeaveRequestWithDetailsDto,
  UpdateLeaveRequestWithDetailsDto,
} from './dto/leave-case.dto';
import { WORKFLOW_ENTITY } from 'src/utils/constants/workflow-entity.constants';
import { LeaveRequestPaginationDto } from 'src/utils/dtos/leave-request-pagination.dto';
import { ControlNumberService } from 'src/jobs/control-number/control-number.service';

@Injectable()
export class LeaveCasesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly controlNumberService: ControlNumberService,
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

  async getLeaveCase(leaveRequestId: string, user: RequestUser) {
    await this.assertHrAccess(user.id);

    try {
      const leaveRequest = await this.prisma.hrLeaveRequest.findUnique({
        where: { id: leaveRequestId, is_active: true },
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
        },
      });

      if (!leaveRequest) {
        throw new NotFoundException('Leave Request not found');
      }

      const workflowActions = await this.prisma.workflowAction.findMany({
        where: {
          actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
          actionable_id: leaveRequest.id,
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
        ...leaveRequest,
        verifier: verifier?.acted_by_user ?? null,
        approver: approver?.acted_by_user ?? null,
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

  async getLeaveCases(user: RequestUser, dto: LeaveRequestPaginationDto) {
    const { search, status, sortBy, order, page, perPage } = dto;

    await this.assertHrAccess(user.id);

    const skip = (page - 1) * perPage;

    const whereCondition: Prisma.HrLeaveRequestWhereInput = {
      is_active: true,
    };

    const whereConditions: Prisma.HrLeaveRequestWhereInput = {};

    // Filter by status
    if (
      status &&
      Object.values(LeaveRequestStatus).includes(status as LeaveRequestStatus)
    ) {
      whereCondition.status = status as LeaveRequestStatus;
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
        },
        skip,
        take: perPage,
        orderBy: {
          [safeSortBy]: order,
        },
      }),
    ]);

    const leaveIds = leaves.map((l) => l.id);

    const workflowActions = await this.prisma.workflowAction.findMany({
      where: {
        actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
        actionable_id: {
          in: leaveIds,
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

    const formattedLeaves = leaves.map((leave) => {
      const verifier = workflowActions.find(
        (a) =>
          a.actionable_id === leave.id &&
          a.action === WorkflowActionType.verification,
      );
      const approver = workflowActions.find(
        (a) =>
          a.actionable_id === leave.id &&
          a.action === WorkflowActionType.approval,
      );
      return {
        ...leave,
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
      leaves: formattedLeaves,
    };
  }

  async createLeaveCase(
    user: RequestUser,
    dto: CreateLeaveRequestWithDetailsDto,
  ) {
    const { leave_request, leave_dates } = dto;

    const requestUser = await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const { controlNumber, caseCode } = await this.generate(tx);

      if (leave_dates.length === 0) {
        throw new BadRequestException('Leave dates cannot be empty');
      }

      const from = new Date(leave_request.date_from);
      const to = new Date(leave_request.date_to);

      const expectedDates: string[] = [];

      const current = new Date(from);

      while (current <= to) {
        expectedDates.push(current.toISOString().split('T')[0]);
        current.setDate(current.getDate() + 1);
      }

      const inputDates = leave_dates.map(
        (d) => new Date(d.leave_date).toISOString().split('T')[0],
      );

      if (expectedDates.length !== inputDates.length) {
        throw new BadRequestException(
          'Leave dates do not match the selected date range',
        );
      }

      const missingDates = expectedDates.filter((d) => !inputDates.includes(d));

      if (missingDates.length > 0) {
        throw new BadRequestException(
          `Missing leave dates: ${missingDates.join(', ')}`,
        );
      }

      const uniqueDates = new Set(leave_dates.map((d) => d.leave_date));

      if (uniqueDates.size !== leave_dates.length) {
        throw new BadRequestException('Duplicate leave dates detected');
      }

      const no_of_days = leave_dates.reduce(
        (sum, d) => sum + (d.fraction ?? 1),
        0,
      );

      const conflict = await tx.hrLeaveDates.findFirst({
        where: {
          employee_id: leave_request.employee_id,
          leave_date: {
            in: leave_dates.map((d) => new Date(d.leave_date)),
          },
          hr_leave_request: {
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
          'Conflicting leave date exists (active request already exists)',
        );
      }

      const leaveRequest = await tx.hrLeaveRequest.create({
        data: {
          employee_id: leave_request.employee_id,
          control_number: controlNumber,
          leave_case_code: caseCode,
          leave_category_id: leave_request.leave_category_id,
          date_from: new Date(leave_request.date_from),
          date_to: new Date(leave_request.date_to),
          return_date: leave_request.return_date
            ? new Date(leave_request.return_date)
            : undefined,
          reason: leave_request.reason,
          status: LeaveRequestStatus.for_processing,
          contact_number: leave_request.contact_number,
          address_on_leave: leave_request.address_on_leave,
          no_of_days: no_of_days,
          reliever_id: leave_request.reliever_id,
          verifier_id: leave_request.verifier_id,
          approver_id: leave_request.approver_id,
          created_by: requestUser.id,
          hr_leave_dates: {
            create: leave_dates.map((d) => ({
              leave_date: new Date(d.leave_date),
              employee: {
                connect: { id: leave_request.employee_id },
              },
              leave_compensation: d.leave_compensation,
              fraction: d.fraction ?? 1.0,
            })),
          },
        },
        include: {
          hr_leave_dates: true,
          reliever: true,
          employee: true,
        },
      });

      //query users first
      const [verifierUser, approverUser, currentUser] = await Promise.all([
        tx.user.findUnique({
          where: {
            id: leave_request.verifier_id,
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
            id: leave_request.approver_id,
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
      //     {
      //       actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
      //       actionable_id: leaveRequest.id,
      //       action: WorkflowActionType.verification,
      //       acted_by: leave_request.verifier_id,
      //       metadata: {
      //         title: 'Verify Leave Request',
      //         message: 'You have a new Verify Request',
      //         user: verifierName,
      //         role: 'verifier',
      //       },
      //       acted_at: null,
      //     },
      //     {
      //       actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
      //       actionable_id: leaveRequest.id,
      //       action: WorkflowActionType.approval,
      //       acted_by: leave_request.approver_id,
      //       metadata: {
      //         title: 'Approve Leave Request',
      //         message: 'You have a new Approval Request',
      //         user: approverName,
      //         role: 'approver',
      //       },
      //       acted_at: null,
      //     },
      //   ],
      // });

      // If either verifier_id or approver_id is not empty it will create if its empty then it will not create
      await tx.workflowAction.createMany({
        data: [
          {
            actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
            actionable_id: leaveRequest.id,
            action: WorkflowActionType.creation,
            acted_by: user.id,
            acted_at: new Date(),
            metadata: {
              title: 'Leave Request created',
              message: 'You have created a new Leave Request',
              user: creatorName,
              role: 'creator',
            },
          },

          ...(leave_request.verifier_id
            ? [{
                actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
                actionable_id: leaveRequest.id,
                action: WorkflowActionType.verification,
                acted_by: leave_request.verifier_id,
                metadata: {
                  title: 'Verify Leave Request',
                  message: 'You have a new Verify Request',
                  user: verifierName,
                  role: 'verifier',
                },
                acted_at: null,
              }]
            : []),

          ...(leave_request.approver_id
            ? [{
                actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
                actionable_id: leaveRequest.id,
                action: WorkflowActionType.approval,
                acted_by: leave_request.approver_id,
                metadata: {
                  title: 'Approve Leave Request',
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
        message: 'Leave Request Createad',
        leaveRequest,
        created_by: `${userName} - ${userPosition}`,
      };
    });
  }

  async updateLeaveCase(
    user: RequestUser,
    leaveCaseId: string,
    dto: UpdateLeaveRequestWithDetailsDto,
  ) {
    const { update_leave_request, update_leave_dates } = dto;

    const requestUser = await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const { controlNumber, caseCode } = await this.generate(tx);

      // 1. Verify the main leave request exists and can be edited
      const existingLeave = await tx.hrLeaveRequest.findUnique({
        where: {
          id: leaveCaseId,
        },
      });

      if (!existingLeave || existingLeave.is_active === false) {
        throw new NotFoundException('Leave Case does not exist or is inactive');
      }

      if (existingLeave.status !== LeaveRequestStatus.for_processing) {
        throw new BadRequestException(
          'Invalid! status must be: for_processing',
        );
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

      // 3. Dynamically fetch ALL active rows for this case from DB to get the true total
      const allCurrentDates = await tx.hrLeaveDates.findMany({
        where: { hr_leave_request_id: existingLeave.id },
      });

      const total_no_of_days = allCurrentDates.reduce(
        (sum, item) => sum + (item.fraction ?? 1.0),
        0,
      );

      // 2. WORKFLOW LOGIC: Fetch current pending workflow routing lines
      const pendingWorkflowActions = await tx.workflowAction.findMany({
        where: {
          actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
          actionable_id: existingLeave.id,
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

      // 3. Handle Verifier Update/Patch
      if (update_leave_request.verifier_id) {
        // Fetch name from User table (since WorkflowAction.acted_by maps to User)
        const targetUser = await tx.user.findUnique({
          where: { id: update_leave_request.verifier_id },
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
            update_leave_request.verifier_id
          ) {
            await tx.workflowAction.update({
              where: { id: currentVerificationStep.id },
              data: {
                acted_by: update_leave_request.verifier_id,
                metadata: {
                  title: 'Verify Leave Request',
                  message: 'You have a new Verify Request',
                  user: verifierName,
                  role: 'verifier',
                },
              },
            });
          }
        } else {
          // Edge case safety net: If it didn't exist for some reason, create it
          await tx.workflowAction.create({
            data: {
              actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
              actionable_id: existingLeave.id,
              action: WorkflowActionType.verification,
              acted_by: update_leave_request.verifier_id,
              acted_at: null,
              metadata: {
                title: 'Verify Leave Request',
                message: 'You have a new Verify Request',
                user: verifierName,
                role: 'verifier',
              },
            },
          });
        }
      }

      // 4. Handle Approver Update/Patch
      if (update_leave_request.approver_id) {
        const targetUser = await tx.user.findUnique({
          where: { id: update_leave_request.approver_id },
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
          if (
            currentApprovalStep.acted_by !== update_leave_request.approver_id
          ) {
            await tx.workflowAction.update({
              where: { id: currentApprovalStep.id },
              data: {
                acted_by: update_leave_request.approver_id,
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
              actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
              actionable_id: existingLeave.id,
              action: WorkflowActionType.approval,
              acted_by: update_leave_request.approver_id,
              acted_at: null,
              metadata: {
                title: 'Approve Leave Request',
                message: 'You have a new Approval Request',
                user: approverName,
                role: 'approver',
              },
            },
          });
        }
      }

      // 5. Update the parent master Leave Request (IDs REMOVED FROM HERE)
      const updatedLeaveCase = await tx.hrLeaveRequest.update({
        where: { id: existingLeave.id },
        data: {
          control_number: controlNumber ?? existingLeave.control_number,
          leave_case_code: caseCode ?? existingLeave.leave_case_code,
          leave_category_id:
            update_leave_request.leave_category_id ??
            existingLeave.leave_category_id,
          date_from: update_leave_request.date_from
            ? new Date(update_leave_request.date_from)
            : existingLeave.date_from,
          date_to: update_leave_request.date_to
            ? new Date(update_leave_request.date_to)
            : existingLeave.date_to,
          return_date: update_leave_request.return_date
            ? new Date(update_leave_request.return_date)
            : existingLeave.return_date,
          reason: update_leave_request.reason ?? existingLeave.reason,
          contact_number:
            update_leave_request.contact_number ?? existingLeave.contact_number,
          address_on_leave:
            update_leave_request.address_on_leave ??
            existingLeave.address_on_leave,
          no_of_days: total_no_of_days,
          reliever_id:
            update_leave_request.reliever_id ?? existingLeave.reliever_id,
          updated_by: user.id,
          // Note: verifier_id and approver_id are omitted completely because they don't exist here!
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
            user: `${requestUser.employee.person?.first_name} ${requestUser.employee.person?.last_name}`, // Adjust based on your RequestUser object
            role: 'creator',
          },
        },
      });

      return {
        status: 'success',
        message: 'Leave Request updated successfully',
        updatedLeaveCase,
      };
    });
  }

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

  // async submitLeave(hrLeaveRequestId: string, user: RequestUser) {
  //   const requestUser = await this.assertHrAccess(user.id);

  //   return this.prisma.$transaction(async (tx) => {
  //     const existingLeave = await tx.hrLeaveRequest.findUnique({
  //       where: { id: hrLeaveRequestId },
  //     });

  //     if (!existingLeave || existingLeave.is_active === false) {
  //       throw new NotFoundException('Leave Case does not exist or is inactive');
  //     }

  //     if (existingLeave.status !== LeaveRequestStatus.draft) {
  //       throw new BadRequestException('Invalid! status must be draft');
  //     }

  //     const submitLeave = await tx.hrLeaveRequest.update({
  //       where: { id: existingLeave.id },
  //       data: {
  //         status: LeaveRequestStatus.for_verification,
  //         updated_by: requestUser.id,
  //       },
  //     });

  //     await tx.workflowAction.create({
  //       data: {
  //         actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
  //         actionable_id: hrLeaveRequestId,
  //         action: WorkflowActionType.submission,
  //         acted_by: user.id,
  //       },
  //     });

  //     const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
  //     const userPosition = requestUser.employee.position.name;

  //     return {
  //       status: 'success',
  //       message: 'Leave Request Submitted',
  //       submitLeave,
  //       submitted_by: `${userName} - ${userPosition}`,
  //     };
  //   });
  // }

  // async verifyLeave(hrLeaveRequestId: string, user: RequestUser) {
  //   const requestUser = await this.assertHrAccess(user.id);

  //   return this.prisma.$transaction(async (tx) => {
  //     const existingLeave = await tx.hrLeaveRequest.findUnique({
  //       where: { id: hrLeaveRequestId },
  //     });

  //     if (!existingLeave || existingLeave.is_active === false) {
  //       throw new NotFoundException(
  //         'Leave Request does not exists or is inactive',
  //       );
  //     }

  //     if (existingLeave.status !== LeaveRequestStatus.for_verification) {
  //       throw new BadRequestException(
  //         'Invalid! status must be: for_verification',
  //       );
  //     }

  //     if (existingLeave.verifier_id !== user.id) {
  //       throw new BadRequestException(
  //         'Invalid! User is not allowed to perform this action: verify',
  //       );
  //     }

  //     const verifyLeave = await tx.hrLeaveRequest.update({
  //       where: {
  //         id: existingLeave.id,
  //       },
  //       data: {
  //         status: LeaveRequestStatus.for_approval,
  //         verifier_id: requestUser.id,
  //         updated_by: requestUser.id,
  //       },
  //     });

  //     // if(verifyLeave.status != 'for_verification') {
  //     //     throw new BadRequestException('Leave request cannot be verify it needs to be submitted first')
  //     // }

  //     // await tx.workflowAction.create({
  //     //   data: {
  //     //     actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
  //     //     actionable_id: hrLeaveRequestId,
  //     //     action: WorkflowActionType.verification,
  //     //     acted_by: requestUser.id,
  //     //   },
  //     // });

  //     const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
  //     const userPosition = requestUser.employee.position.name;

  //     const currentVerificationStep = await tx.workflowAction.findFirst({
  //       where: {
  //         actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
  //         actionable_id: existingLeave.id,
  //         action: WorkflowActionType.verification,
  //         acted_at: null,
  //       },
  //     });

  //     if (!currentVerificationStep) {
  //       throw new NotFoundException(
  //         'No pending verification workflow action found',
  //       );
  //     }

  //     await tx.workflowAction.update({
  //       where: { id: currentVerificationStep.id },
  //       data: {
  //         acted_at: new Date(),
  //         metadata: {
  //           title: 'Leave Request Verified',
  //           message: 'You have verified this Leave Request',
  //           user: `${userName} - ${userPosition}`,
  //           role: 'verifier',
  //         },
  //       },
  //     });

  //     return {
  //       status: 'success',
  //       message: 'Leave Request Verified',
  //       verifyLeave,
  //       verified_by: `${userName} - ${userPosition}`,
  //     };
  //   });
  // }

  // async approveLeave(hrLeaveRequestId: string, user: RequestUser) {
  //   const requestUser = await this.assertHrAccess(user.id);

  //   return this.prisma.$transaction(async (tx) => {
  //     const existingLeave = await tx.hrLeaveRequest.findUnique({
  //       where: { id: hrLeaveRequestId },
  //     });

  //     if (!existingLeave || existingLeave.is_active === false) {
  //       throw new NotFoundException(
  //         'Leave Request does not exists or is inactive',
  //       );
  //     }

  //     if (existingLeave.status !== LeaveRequestStatus.for_approval) {
  //       throw new BadRequestException('Invalid! status must be: for_approval');
  //     }

  //     if (existingLeave.approver_id !== user.id) {
  //       throw new BadRequestException(
  //         'Invalid! User is not allowed to perform this action: approve',
  //       );
  //     }

  //     const approveLeave = await tx.hrLeaveRequest.update({
  //       where: {
  //         id: existingLeave.id,
  //       },
  //       data: {
  //         status: LeaveRequestStatus.for_processing,
  //         date_approved: new Date(),
  //         approver_id: requestUser.id,
  //         updated_by: requestUser.id,
  //       },
  //     });

  //     const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
  //     const userPosition = requestUser.employee.position.name;

  //     const currentApprovalStep = await tx.workflowAction.findFirst({
  //       where: {
  //         actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
  //         actionable_id: hrLeaveRequestId,
  //         action: WorkflowActionType.approval,
  //         acted_at: null,
  //       },
  //     });

  //     if (!currentApprovalStep) {
  //       throw new NotFoundException(
  //         'No pending approval workflow action found',
  //       );
  //     }

  //     await tx.workflowAction.update({
  //       where: { id: currentApprovalStep.id },
  //       data: {
  //         acted_at: new Date(),
  //         metadata: {
  //           title: 'Leave Request Approved',
  //           message: 'You have approved this Leave Request',
  //           user: `${userName} - ${userPosition}`,
  //           role: 'approver',
  //         },
  //       },
  //     });

  //     // await tx.workflowAction.create({
  //     //   data: {
  //     //     actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
  //     //     actionable_id: hrLeaveRequestId,
  //     //     action: WorkflowActionType.approval,
  //     //     acted_by: requestUser.id,
  //     //   },
  //     // });

  //     return {
  //       status: 'success',
  //       message: 'Leave Request Approved',
  //       approveLeave,
  //       approved_by: `${userName} - ${userPosition}`,
  //     };
  //   });
  // }

  async processLeave(hrLeaveRequestId: string, user: RequestUser) {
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
        },
      });

      if (!existingLeave || existingLeave.is_active === false) {
        throw new NotFoundException(
          'Leave Request does not exists or is inactive',
        );
      }

      if (existingLeave.status !== LeaveRequestStatus.for_processing) {
        throw new BadRequestException(
          'Invalid! status must be: for_processing',
        );
      }

      const first_name = requestUser.employee.person.first_name;
      const last_name = requestUser.employee.person.last_name;

      const processLeave = await tx.hrLeaveRequest.update({
        where: {
          id: existingLeave.id,
        },
        data: {
          status: LeaveRequestStatus.processed,
          date_processed: new Date(),
          updated_by: requestUser.id,
          processed_by: `${first_name} ${last_name}`,
        },
      });

      await tx.workflowAction.create({
        data: {
          actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
          actionable_id: hrLeaveRequestId,
          action: WorkflowActionType.processing,
          acted_by: requestUser.id,
        },
      });

      const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
      const userPosition = requestUser.employee.position.name;

      return {
        status: 'success',
        message: 'Leave Request Processed',
        processLeave,
        processed_by: `${userName} - ${userPosition}`,
      };
    });
  }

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

      const allowedStatuses: LeaveRequestStatus[] = [
        LeaveRequestStatus.for_verification,
        LeaveRequestStatus.for_approval,
        LeaveRequestStatus.for_processing,
      ];

      if (!allowedStatuses.includes(existingLeave.status)) {
        throw new BadRequestException(
          'Invalid! status must be: for_verification, for_approval or for_processing',
        );
      }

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
          actionable_id: hrLeaveRequestId,
          action: WorkflowActionType.rejection,
          acted_by: requestUser.id,
        },
      });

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

  // async cancelLeave(hrLeaveRequestId: string, user: RequestUser) {
  //   const requestUser = await this.assertHrAccess(user.id);

  //   return this.prisma.$transaction(async (tx) => {
  //     const existingLeave = await tx.hrLeaveRequest.findUnique({
  //       where: { id: hrLeaveRequestId },
  //     });

  //     if (!existingLeave || existingLeave.is_active === false) {
  //       throw new NotFoundException(
  //         'Leave Request does not exists or is inactive',
  //       );
  //     }

  //     const allowedStatuses: LeaveRequestStatus[] = [
  //       LeaveRequestStatus.draft,
  //       LeaveRequestStatus.for_verification,
  //       LeaveRequestStatus.for_approval,
  //       LeaveRequestStatus.processed,
  //     ];

  //     if (!allowedStatuses.includes(existingLeave.status)) {
  //       throw new BadRequestException(
  //         'Invalid! status must be: draft, for_verification, for_approval, processed',
  //       );
  //     }

  //     const cancelLeave = await tx.hrLeaveRequest.updateMany({
  //       where: {
  //         id: hrLeaveRequestId,
  //       },
  //       data: {
  //         status: LeaveRequestStatus.cancelled,
  //         updated_by: requestUser.id,
  //       },
  //     });

  //     await tx.workflowAction.create({
  //       data: {
  //         actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
  //         actionable_id: hrLeaveRequestId,
  //         action: WorkflowActionType.cancellation,
  //         acted_by: requestUser.id,
  //       },
  //     });

  //     const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
  //     const userPosition = requestUser.employee.position.name;

  //     return {
  //       status: 'success',
  //       message: 'Leave Request Cancelled',
  //       cancelLeave,
  //       cancelled_by: `${userName} - ${userPosition}`,
  //     };
  //   });
  // }
}
