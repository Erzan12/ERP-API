import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  HrRequestApprovalStatus,
  LeaveRequestStatus,
  Prisma,
  WorkflowActionType,
} from '@prisma/client';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { WORKFLOW_ENTITY } from 'src/utils/constants/workflow-entity.constants';
import { ManagerLeaveRequestPaginationDto } from 'src/utils/dtos/leave-request-pagination.dto';
import { RequestUser } from 'src/utils/types/request-user.interface';

@Injectable()
export class ManagerExtendedLeaveRequestService {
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
        'You are not authorized to perform this action.',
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
        extended_leave_request_id: hrLeaveRequestId,
        status: { not: HrRequestApprovalStatus.approved },
      },
    });

    return notApprovedCount === 0;
  }

  async getManagerExtendedLeaveRequests(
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

    const whereCondition: Prisma.HrExtendedLeaveRequestWhereInput = {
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
      extended_leave_request_status: {
        in: [
          LeaveRequestStatus.for_approval,
          LeaveRequestStatus.for_verification,
          LeaveRequestStatus.draft,
          LeaveRequestStatus.pending,
        ],
      },
    };

    const [extendedLeaveRequests, total] = await Promise.all([
      this.prisma.hrExtendedLeaveRequest.findMany({
        where: whereCondition,
        skip: (page - 1) * limit,
        take: limit,
        include: {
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
            },
          },
          hr_extended_leave_dates: true,
          approvals: true,
        },
        orderBy: {
          created_at: 'desc',
        },
      }),
      this.prisma.hrExtendedLeaveRequest.count({
        where: whereCondition,
      }),
    ]);

    return {
      status: 'success',
      message: 'List of Extended Leave Requests that needs actions',
      count: total,
      page: currentPage,
      perPage: limit,
      extendedLeaveRequests,
    };
  }

  async verifyExtendedLeave(
    managerExtendedLeaveRequestId: string,
    user: RequestUser,
  ) {
    const requestUser = await this.assertManagerAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      // validate extended leave status
      const existingExtendedLeave = await tx.hrLeaveRequest.findUnique({
        where: { id: managerExtendedLeaveRequestId },
      });

      if (!existingExtendedLeave || existingExtendedLeave.is_active === false) {
        throw new NotFoundException(
          'Extended Leave Request does not exist or is inactive',
        );
      }

      if (
        existingExtendedLeave.status !== LeaveRequestStatus.for_verification
      ) {
        throw new BadRequestException(
          'Invalid! status must be: for_verification',
        );
      }

      const verifyExtendedLeave = await tx.hrExtendedLeaveRequest.update({
        where: {
          id: existingExtendedLeave.id,
        },
        data: {
          extended_leave_request_status: LeaveRequestStatus.for_approval,
          updated_by: requestUser.id,
        },
      });

      await tx.workflowAction.create({
        data: {
          actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
          actionable_id: existingExtendedLeave.id,
          action: WorkflowActionType.verification,
          acted_by: requestUser.id,
        },
      });

      const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
      const userPosition = requestUser.employee.position.name;

      return {
        status: 'success',
        message: 'Extended Leave Request Verified',
        verifyExtendedLeave,
        verified_by: `${userName} - ${userPosition}`,
      };
    });
  }

  async approveExtendedLeave(
    managerExtendedLeaveRequestId: string,
    user: RequestUser,
  ) {
    const requestUser = await this.assertManagerAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const existingExtendedLeave = await tx.hrExtendedLeaveRequest.findUnique({
        where: { id: managerExtendedLeaveRequestId },
      });

      if (!existingExtendedLeave || existingExtendedLeave.is_active === false) {
        throw new NotFoundException(
          'Extended Leave Request does not exist or is inactive',
        );
      }

      if (
        existingExtendedLeave.extended_leave_request_status !==
        LeaveRequestStatus.pending
      ) {
        throw new BadRequestException('Invalid! status must be: pending');
      }

      // The current user must have an approval row for this request
      const myApproval = await tx.hrRequestApproval.findFirst({
        where: {
          extended_leave_request_id: existingExtendedLeave.id,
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
        existingExtendedLeave.id,
      );

      const extendedLeave = await tx.hrExtendedLeaveRequest.update({
        where: {
          id: existingExtendedLeave.id,
        },
        data: allApproved
          ? {
              extended_leave_request_status: LeaveRequestStatus.approved,
              // approver_id: requestUser.id,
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

      // await tx.workflowAction.create({
      //   data: {
      //     actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
      //     actionable_id: extendedHrLeaveRequestId,
      //     action: WorkflowActionType.approval,
      //     acted_by: requestUser.id,
      //   },
      // });

      const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
      const userPosition = requestUser.employee.position.name;

      // const currentApprovalStep = await tx.workflowAction.findFirst({
      //   where: {
      //     actionable_type: WORKFLOW_ENTITY.EXTENDED_LEAVE_REQUEST,
      //     actionable_id: existingExtendedLeave.id,
      //     action: WorkflowActionType.approval,
      //     acted_at: null,
      //   },
      // });

      // if (!currentApprovalStep) {
      //   throw new NotFoundException(
      //     'No pending approval workflow action found',
      //   );
      // }

      // await tx.workflowAction.update({
      //   where: { id: currentApprovalStep.id },
      //   data: {
      //     acted_at: new Date(),
      //     metadata: {
      //       title: 'Extended Leave Request Approved',
      //       message: 'You have approved this Extended Leave Request',
      //       user: `${userName} - ${userPosition}`,
      //       role: 'approver',
      //     },
      //   },
      // });

      return {
        status: 'success',
        message: allApproved
          ? 'Extended Leave Request Approved'
          : 'Your approval was recorded. Waiting for the remaining approver(s)',
        fullyApproved: allApproved,
        approveExtendedLeave: extendedLeave,
        approved_by: `${userName} - ${userPosition}`,
      };
    });
  }
}
