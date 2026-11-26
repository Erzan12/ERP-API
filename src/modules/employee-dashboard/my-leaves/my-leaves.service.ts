import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { RequestUser } from 'src/utils/types/request-user.interface';
import {
  CreateMyLeaveRequestWithDetailsDto,
  UpdateMyLeaveRequestWithDetailsDto,
} from './dto/my-leaves.dto';
import { ControlNumberService } from 'src/jobs/control-number/control-number.service';
import { LeaveRequestStatus, Prisma, WorkflowActionType } from '@prisma/client';
import { WORKFLOW_ENTITY } from 'src/utils/constants/workflow-entity.constants';
import { LeaveRequestPaginationDto } from 'src/utils/dtos/leave-request-pagination.dto';

@Injectable()
export class MyLeavesService {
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

  async getMyLeaves(user: RequestUser, dto: LeaveRequestPaginationDto) {
    const { search, status, sortBy, order, page, perPage } = dto;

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

    const whereCondition: Prisma.HrLeaveRequestWhereInput = {
      employee_id: user.employee_id,
      is_active: true,
    };

    // Filter by status
    if (
      status &&
      Object.values(LeaveRequestStatus).includes(status as LeaveRequestStatus)
    ) {
      whereCondition.status = status as LeaveRequestStatus;
    }

    if (search?.trim()) {
      const terms = search.trim().split(/\s+/);

      whereCondition.AND = terms.map((term) => ({
        OR: [
          {
            employee: {
              person: {
                first_name: {
                  contains: term,
                  mode: 'insensitive',
                },
              },
            },
          },
          {
            employee: {
              person: {
                last_name: {
                  contains: term,
                  mode: 'insensitive',
                },
              },
            },
          },
        ],
      }));
    }

    const [total, myLeaves] = await this.prisma.$transaction([
      this.prisma.hrLeaveRequest.count({
        where: whereCondition,
      }),
      this.prisma.hrLeaveRequest.findMany({
        where: whereCondition,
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
        take: limit,
        orderBy: {
          [safeSortBy]: safeOrder,
        },
      }),
    ]);

    const leaveIds = myLeaves.map((leave) => leave.id);

    const workflowActions = leaveIds.length
      ? await this.prisma.workflowAction.findMany({
          where: {
            actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
            actionable_id: {
              in: leaveIds,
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

    // 7. Format response
    const formattedLeaves = myLeaves.map((leave) => {
      const verifier = workflowActions.find(
        (action) =>
          action.actionable_id === leave.id &&
          action.action === WorkflowActionType.verification,
      );

      const approver = workflowActions.find(
        (action) =>
          action.actionable_id === leave.id &&
          action.action === WorkflowActionType.approval,
      );

      return {
        ...leave,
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
      // totalPages: Math.ceil(total/limit),
      myLeaves: formattedLeaves,
    };
  }

  async getMyLeave(user: RequestUser, myLeaveId: string) {
    // User/Employee Account check
    if (!user.employee_id) {
      throw new BadRequestException('Employee account not found');
    }

    const existingLeave = await this.prisma.hrLeaveRequest.findFirst({
      where: {
        id: myLeaveId,
        employee_id: user.employee_id,
        is_active: true,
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
    });

    if (!existingLeave) {
      throw new NotFoundException('Leave does not exists');
    }

    const workflowActions = await this.prisma.workflowAction.findMany({
      where: {
        actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
        actionable_id: existingLeave.id,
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
      ...existingLeave,
      verifier: verifier?.acted_by_user ?? null,
      approver: approver?.acted_by_user ?? null,
    };

    return {
      status: 'success',
      message: 'My Leave',
      myLeave: leave,
    };
  }

  async createMyLeave(
    user: RequestUser,
    dto: CreateMyLeaveRequestWithDetailsDto,
  ) {
    const { leave_request, leave_dates } = dto;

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
          employee_id: requestUser.employee_id,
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
          employee_id: requestUser.employee_id,
          control_number: controlNumber,
          leave_case_code: caseCode,
          leave_category_id: leave_request.leave_category_id,
          date_from: new Date(leave_request.date_from),
          date_to: new Date(leave_request.date_to),
          date_filed: new Date(),
          return_date: leave_request.return_date
            ? new Date(leave_request.return_date)
            : undefined,
          reason: leave_request.reason,
          contact_number: leave_request.contact_number,
          address_on_leave: leave_request.address_on_leave,
          no_of_days: no_of_days,
          reliever_id: leave_request.reliever_id,
          // verifier_id: leave_request.verifier_id,
          // approver_id: leave_request.approver_id,
          created_by: requestUser.id,
          hr_leave_dates: {
            create: leave_dates.map((d) => ({
              leave_date: new Date(d.leave_date),
              employee: {
                connect: { id: user.employee_id },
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
              title: {
                title: 'Leave Request created',
                message: 'You have created a new Leave Request',
                user: creatorName,
                role: 'creator',
              },
            },
          },

          ...(leave_request.verifier_id
            ? [
                {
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
                },
              ]
            : []),

          ...(leave_request.approver_id
            ? [
                {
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
                },
              ]
            : []),
        ],
      });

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

  async updateMyLeave(
    user: RequestUser,
    myLeaveId: string,
    dto: UpdateMyLeaveRequestWithDetailsDto,
  ) {
    const { update_leave_request, update_leave_dates } = dto;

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
      const { controlNumber, caseCode } = await this.generate(tx);

      const existingLeave = await tx.hrLeaveRequest.findUnique({
        where: {
          id: myLeaveId,
        },
      });

      if (!existingLeave || existingLeave.is_active === false) {
        throw new NotFoundException(
          'Leave Request does not exists or is inactive',
        );
      }

      if (existingLeave.status !== LeaveRequestStatus.draft) {
        throw new BadRequestException('Invalid! status must be: draft');
      }

      if (update_leave_dates && update_leave_dates.length > 0) {
        for (const d of update_leave_dates) {
          if (d.id) {
            await tx.hrLeaveDates.update({
              where: { id: d.id },
              data: {
                leave_date: d.leave_date ? new Date(d.leave_date) : undefined,
                leave_compensation: d.leave_compensation,
                fraction: d.fraction,
              },
            });
          } else {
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

      const allCurrentDates = await tx.hrLeaveDates.findMany({
        where: { hr_leave_request_id: existingLeave.id },
      });

      const total_no_of_days = allCurrentDates.reduce(
        (sum, item) => sum + (item.fraction ?? 1.0),
        0,
      );

      const pendingWorkflowActions = await tx.workflowAction.findMany({
        where: {
          actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
          actionable_id: existingLeave.id,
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

      if (update_leave_request.verifier_id) {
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

      const updateLeaveRequest = await tx.hrLeaveRequest.update({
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
        updateLeaveRequest,
      };
    });
  }

  async submitMyLeave(myLeaveId: string, user: RequestUser) {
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
      const existingLeave = await tx.hrLeaveRequest.findUnique({
        where: { id: myLeaveId },
      });

      if (!existingLeave || existingLeave.is_active === false) {
        throw new NotFoundException('Leave Case does not exist or is inactive');
      }

      if (existingLeave.status !== LeaveRequestStatus.draft) {
        throw new BadRequestException('Invalid! status must be draft');
      }

      const submitLeave = await tx.hrLeaveRequest.update({
        where: { id: existingLeave.id },
        data: {
          status: LeaveRequestStatus.for_approval,
          updated_by: requestUser.id,
        },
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

  async cancelMyLeave(myLeaveId: string, user: RequestUser) {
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
      const existingLeave = await tx.hrLeaveRequest.findUnique({
        where: { id: myLeaveId },
      });

      if (!existingLeave || existingLeave.is_active === false) {
        throw new NotFoundException(
          'Leave Request does not exists or is inactive',
        );
      }

      const allowedStatuses: LeaveRequestStatus[] = [
        LeaveRequestStatus.draft,
        LeaveRequestStatus.for_verification,
        LeaveRequestStatus.for_approval,
        LeaveRequestStatus.processed,
      ];

      if (!allowedStatuses.includes(existingLeave.status)) {
        throw new BadRequestException(
          'Invalid! status must be: draft, for_verification, for_approval, processed',
        );
      }

      const cancelLeave = await tx.hrLeaveRequest.updateMany({
        where: {
          id: existingLeave.id,
        },
        data: {
          status: LeaveRequestStatus.cancelled,
          updated_by: requestUser.id,
        },
      });

      await tx.workflowAction.create({
        data: {
          actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
          actionable_id: existingLeave.id,
          action: WorkflowActionType.cancellation,
          acted_by: requestUser.id,
        },
      });

      const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
      const userPosition = requestUser.employee.position.name;

      return {
        status: 'success',
        message: 'Leave Request Cancelled',
        cancelLeave,
        cancelled_by: `${userName} - ${userPosition}`,
      };
    });
  }
}
