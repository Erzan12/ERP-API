import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  HrRequestApprovalStatus,
  LeaveRequestStatus,
  LeaveStage,
  Prisma,
  WorkflowActionType,
} from '@prisma/client';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { WORKFLOW_ENTITY } from 'src/utils/constants/workflow-entity.constants';
import { ManagerLeaveRequestPaginationDto } from 'src/utils/dtos/leave-request-pagination.dto';
import { RequestUser } from 'src/utils/types/request-user.interface';

@Injectable()
export class ManagerLeaveRequestService {
  constructor(private readonly prisma: PrismaService) {}

  // Helper for auth check
  private async assertManagerAccess(userId: string) {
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

    const allowedRoles = ['Administrator', 'Super Administrator', 'Manager'];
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

  /**
   * Returns true when every approval row of the leave request is approved.
   * Accepts the transaction client so it sees the update made earlier in the same transaction.
   */
  private async areAllApprovalsApproved(
    tx: Prisma.TransactionClient,
    hrLeaveRequestId: string,
  ): Promise<boolean> {
    const notApprovedCount = await tx.hrRequestApproval.count({
      where: {
        leave_request_id: hrLeaveRequestId,
        status: { not: HrRequestApprovalStatus.approved },
      },
    });

    return notApprovedCount === 0;
  }

  async getManagerLeaveRequests(
    user: RequestUser,
    dto: ManagerLeaveRequestPaginationDto,
  ) {
    const { groups, page, perPage } = dto;

    const requestUser = await this.assertManagerAccess(user.id);

    // User/Employee Account check
    if (!user.employee_id) {
      throw new BadRequestException('Employee account not found');
    }

    // Pagination
    const currentPage = Math.max(1, Number(page) || 1);
    const limit = Math.min(100, Math.max(1, Number(perPage) || 10));

    const whereCondition: Prisma.HrLeaveRequestWhereInput = {
      is_active: true,
      OR: [
        {
          verifier_id: user.id,
        },
        {
          approvals: {
            some: {
              approver_id: requestUser.id,
              status: HrRequestApprovalStatus.pending,
            },
          },
        },
      ],
      ...(groups && {
        employee: {
          employee_type: groups,
        },
      }),
      status: {
        in: [
          LeaveRequestStatus.for_approval,
          LeaveRequestStatus.for_verification,
          LeaveRequestStatus.draft,
          LeaveRequestStatus.pending,
        ],
      },
    };

    const [leaveRequests, total] = await Promise.all([
      this.prisma.hrLeaveRequest.findMany({
        where: whereCondition,
        skip: (page - 1) * limit,
        take: limit,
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
          approvals: true,
        },
        orderBy: {
          created_at: 'desc',
        },
      }),
      this.prisma.hrLeaveRequest.count({
        where: whereCondition,
      }),
    ]);

    return {
      status: 'success',
      message: 'List of Leave Requests that needs actions',
      count: total,
      page: currentPage,
      perPage: limit,
      // totalPages: Math.ceil(total / limit),
      leaveRequests,
    };
  }

  async verifyLeaveRequest(managerLeaveRequestId: string, user: RequestUser) {
    const requestUser = await this.assertManagerAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const existingLeave = await tx.hrLeaveRequest.findUnique({
        where: { id: managerLeaveRequestId },
      });

      if (!existingLeave || existingLeave.is_active === false) {
        throw new NotFoundException(
          'Leave Request does not exists or is inactive',
        );
      }

      if (existingLeave.status !== LeaveRequestStatus.for_verification) {
        throw new BadRequestException(
          'Invalid! status must be: for_verification',
        );
      }

      if (existingLeave.verifier_id !== user.id) {
        throw new BadRequestException(
          'Invalid! User is not allowed to perform this: action verify',
        );
      }

      const verifyLeave = await tx.hrLeaveRequest.update({
        where: {
          id: existingLeave.id,
        },
        data: {
          status: LeaveRequestStatus.for_approval,
          verifier_id: requestUser.id,
          updated_by: requestUser.id,
        },
      });

      const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
      const userPosition = requestUser.employee.position.name;

      const currentVerificationStep = await tx.workflowAction.findFirst({
        where: {
          actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
          actionable_id: existingLeave.id,
          action: WorkflowActionType.verification,
          acted_at: null,
        },
      });

      if (!currentVerificationStep) {
        throw new NotFoundException(
          'No pending verification workflow action found',
        );
      }

      await tx.workflowAction.update({
        where: { id: currentVerificationStep.id },
        data: {
          acted_at: new Date(),
          metadata: {
            title: 'Leave Request Verified',
            message: 'You have verified this Leave Request',
            user: `${userName} - ${userPosition}`,
            role: 'verifier',
          },
        },
      });

      return {
        status: 'success',
        message: 'Leave Request Verified',
        verifyLeave,
        verified_by: `${userName} - ${userPosition}`,
      };
    });
  }

  async approveLeaveRequest(managerLeaveRequestId: string, user: RequestUser) {
    const requestUser = await this.assertManagerAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const existingLeave = await tx.hrLeaveRequest.findUnique({
        where: { id: managerLeaveRequestId },
      });

      if (!existingLeave || existingLeave.is_active === false) {
        throw new NotFoundException(
          'Leave Request does not exists or is inactive',
        );
      }

      if (existingLeave.status !== LeaveRequestStatus.pending) {
        throw new BadRequestException('Invalid! status must be: pending');
      }

      // if (existingLeave.approver_id !== user.id) {
      //   throw new BadRequestException(
      //     'Invalid! User is not allowed to perform this action: approve',
      //   );
      // }

      // The current user must have an approval row for this request
      const myApproval = await tx.hrRequestApproval.findFirst({
        where: {
          leave_request_id: existingLeave.id,
          approver_id: requestUser.id,
        },
      });

      if (!myApproval) {
        throw new BadRequestException(
          'Invalid! User is not an approver of this leave request',
        );
      }

      if (myApproval.status !== HrRequestApprovalStatus.pending) {
        throw new BadRequestException(
          `You have already acted on this request (status: ${myApproval.status})`,
        );
      }

      // OPTIONAL: enforce approval order by sequence (0 first, then 1, ...)
      // const earlierPending = await tx.hrRequestApproval.count({
      //   where: {
      //     leave_request_id: existingLeave.id,
      //     sequence: { lt: myApproval.sequence },
      //     status: { not: HrRequestApprovalStatus.approved },
      //   },
      // });
      // if (earlierPending > 0) {
      //   throw new BadRequestException('A previous approver must approve first');
      // }

      await tx.hrRequestApproval.update({
        where: { id: myApproval.id },
        data: {
          status: HrRequestApprovalStatus.approved,
          approved_at: new Date(),
          updated_by: requestUser.id,
        },
      });

      // Only finalize the leave request when ALL approvers have approved
      const allApproved = await this.areAllApprovalsApproved(
        tx,
        existingLeave.id,
      );

      const leave = await tx.hrLeaveRequest.update({
        where: {
          id: existingLeave.id,
        },
        data: allApproved
          ? {
              status: LeaveRequestStatus.approved,
              stage: LeaveStage.leave_monitoring,
              date_approved: new Date(),
              updated_by: requestUser.id,
            }
          : {
              // still waiting on other approvers: keep status and stage as they are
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

      const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.first_name}`;
      const userPosition = requestUser.employee.position.name;

      // const currentApprovalStep = await tx.workflowAction.findFirst({
      //   where: {
      //     actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
      //     actionable_id: existingLeave.id,
      //     action: WorkflowActionType.approval,
      //     acted_at: null,
      //   },
      // });

      // if (!currentApprovalStep) {
      //   throw new NotFoundException(
      //     'NO pending approval workflow action found',
      //   );
      // }

      // await tx.workflowAction.update({
      //   where: { id: currentApprovalStep.id },
      //   data: {
      //     acted_at: new Date(),
      //     metadata: {
      //       title: 'Leave Request Approved',
      //       message: 'You have approved this Leave Request',
      //       user: `${userName} - ${userPosition}`,
      //       role: 'approver',
      //     },
      //   },
      // });

      return {
        status: 'success',
        message: allApproved
          ? 'Leave Request Approved'
          : 'Your approval was recorded. Waiting for the remaining approver(s)',
        fullyApproved: allApproved,
        approveLeave: leave,
        approved_by: `${userName} - ${userPosition}`,
      };
    });
  }
}
