import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { computeEvaluationStatus } from 'src/utils/helpers/calculate-date.helper';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { CreateEvaluationDto } from './dto/evaluation.dto';
import { EvaluationStage, EvaluationStatus, Prisma } from '@prisma/client';
import { RegularizationReviewDto } from 'src/utils/dtos/regularization-pagination.dto';
import { computeOverallStatus } from 'src/utils/helpers/compute-overall-status.helper';
import { WORKFLOW_ENTITY } from 'src/utils/constants/workflow-entity.constants';
import { Evaluation, ProcessedEvaluation } from './type/evaluation-type';

@Injectable()
export class RegularizationReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async getForRegularization(user: RequestUser, dto: RegularizationReviewDto) {
    const { search, sortBy, order, page, perPage } = dto;

    const skip = (page - 1) * perPage;

    // Authorization Check
    const requestUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: { user_roles: true, employee: true },
    });

    const allowedRoles = [
      'Administrator',
      'Super Administrator',
      'HR Administrator',
      'HR Manager',
      'HR Clerk',
      'HR Staff',
    ];
    const canView = requestUser?.user_roles.some((role) =>
      allowedRoles.includes(role.role_name),
    );

    if (!canView) {
      throw new ForbiddenException(
        'You are not authorized to perform this action',
      );
    }

    const whereCondition: Prisma.RegularizationEligibilityWhereInput = {};
    if (search) {
      whereCondition.OR = [
        {
          employee: {
            person: { first_name: { contains: search, mode: 'insensitive' } },
          },
        },
        {
          employee: {
            person: { last_name: { contains: search, mode: 'insensitive' } },
          },
        },
        {
          employee: {
            position: { name: { contains: search, mode: 'insensitive' } },
          },
        },
        {
          employee: {
            department: { name: { contains: search, mode: 'insensitive' } },
          },
        },
      ];
    }

    const sortMap = {
      employee_created_at: {
        employee: {
          created_at: order || 'desc',
        },
      },
      hire_date: { hire_date: order || 'desc' },
    };

    const sortOrder =
      sortMap[sortBy as keyof typeof sortMap] || sortMap.employee_created_at;

    const [total, employees] = await this.prisma.$transaction([
      this.prisma.regularizationEligibility.count({
        where: whereCondition,
      }),
      this.prisma.regularizationEligibility.findMany({
        where: whereCondition,
        include: {
          employee: {
            select: {
              id: true,
              company: {
                select: {
                  id: true,
                  name: true,
                  abbreviation: true,
                },
              },
              person: {
                select: {
                  id: true,
                  first_name: true,
                  last_name: true,
                },
              },
              employee_id: true,
              department: {
                select: {
                  id: true,
                  name: true,
                },
              },
              position: {
                select: {
                  id: true,
                  name: true,
                },
              },
              division: {
                select: {
                  id: true,
                  name: true,
                },
              },
              employment_status: {
                select: {
                  id: true,
                  label: true,
                },
              },
              employee_type: true,
              employment_type: true,
              evaluations_received: {
                select: {
                  employee_id: true,
                  evaluator: {
                    select: {
                      id: true,
                      person: {
                        select: {
                          first_name: true,
                          middle_name: true,
                          last_name: true,
                        },
                      },
                    },
                  },
                  stage: true,
                  evaluation_period_start: true,
                  evaluation_period_end: true,
                  status: true,
                  is_active: true,
                  completed_at: true,
                },
              },
              evaluation_monitoring: true,
              evaluations_given: true,
              employment_history: {
                where: { is_active: true },
                take: 1,
                orderBy: { effective_date: 'desc' },
              },
              created_at: true,
            },
          },
        },
        skip,
        take: perPage,
        orderBy: sortOrder,
      }),
    ]);

    return {
      status: 'success',
      message: 'List of Employees under probation',
      count: total,
      page,
      perPage,
      // totalPage: Math.ceil(total / perPage),
      employees,
    };
  }

  async monitorEvaluation(dto: CreateEvaluationDto, user: RequestUser) {
    // Authorization Check
    const requestUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: { user_roles: true, employee: true },
    });

    const allowedRoles = [
      'Administrator',
      'Super Administrator',
      'HR Administrator',
      'HR Manager',
      'HR Clerk',
      'HR Staff',
    ];
    const canView = requestUser?.user_roles.some((role) =>
      allowedRoles.includes(role.role_name),
    );

    if (!canView) {
      throw new ForbiddenException(
        'You are not authorized to perform this action',
      );
    }

    // Check if employee exists
    const employee = await this.prisma.employee.findUnique({
      where: { id: dto.employee_id },
    });

    if (!employee) {
      throw new BadRequestException('Employee not found');
    }

    // Allow only one record per employee per stage
    const existingEvaluation =
      await this.prisma.hrEvaluationMonitoring.findFirst({
        where: {
          employee_id: dto.employee_id,
          stage: dto.stage,
        },
      });

    if (existingEvaluation) {
      throw new BadRequestException(
        `Employee already has a ${dto.stage} evaluation monitoring record.`,
      );
    }

    // Validate dates BEFORE creating the record
    if (
      dto.date_evaluated &&
      new Date(dto.date_evaluated) > new Date(dto.scheduled_evaluation_date)
    ) {
      throw new BadRequestException(
        'Date Evaluated cannot be later than Scheduled Evaluation Date.',
      );
    }

    // const existingEvaluation = await this.prisma.hrEmployeeEvaluation.findFirst(
    //   {
    //     where: { employee_id: dto.employee_id , is_active: true },
    //   },
    // );

    // if (!existingEvaluation) {
    //   throw new NotFoundException('Evaluation not found or does not exist');
    // }

    // Enforce stage order
    // const requiredPreviousStage = PREVIOUS_STAGE_MAP[dto.stage];

    // if (requiredPreviousStage) {
    //   const previous = await this.prisma.hrEmployeeEvaluation.findFirst({
    //     where: {
    //       employee_id: dto.employee_id,
    //       stage: requiredPreviousStage,
    //     },
    //   });

    //   if (!previous) {
    //     throw new BadRequestException(
    //       `You must complete ${requiredPreviousStage} first`,
    //     );
    //   }

    //   if (previous.completed_at) {
    //     throw new BadRequestException(
    //       `${requiredPreviousStage} must be completed before proceeding`,
    //     );
    //   }
    // }

    // Create evaluation (NO status saved)
    const evaluation = await this.prisma.hrEvaluationMonitoring.create({
      data: {
        employee_id: employee.id,
        stage: dto.stage,
        is_reviewed: dto.is_reviewed,
        recommendation: dto.recommendation ?? undefined,
        date_evaluated: dto.date_evaluated
          ? new Date(dto.date_evaluated)
          : undefined,
        scheduled_evaluation_date: new Date(dto.scheduled_evaluation_date),
        created_by: user.id,
      },
    });

    // const fullEvaluation = await this.prisma.hrEmployeeEvaluation.findUnique({
    //   where: { id: evaluation.id },
    //   include: {
    //     employee: {
    //       include: {
    //         person: true,
    //         company: true,
    //         department: true,
    //         position: true,
    //       },
    //     },
    //     evaluator: {
    //       include: {
    //         person: true,
    //       },
    //     },
    //   },
    // });

    // if (!fullEvaluation) {
    //   throw new BadRequestException('Evaluation not found after creation');
    // }

    // Return with computed status
    return {
      status: 'success',
      message: 'Evaluation monitoring created successfully',
      // evaluation: {
      //   ...evaluation,
      //   status: computeEvaluationStatus(fullEvaluation),
      // }
      evaluation,
    };
  }

  // async getEmployeeEvaluations(employeeId: string, user: RequestUser) {
  //   // Authorization Check first
  //   const requestUser = await this.prisma.user.findUnique({
  //     where: { id: user.id },
  //     include: { user_roles: true, employee: true },
  //   });

  //   const allowedRoles = [
  //     'Administrator',
  //     'Super Administrator',
  //     'HR Administrator',
  //     'HR Manager',
  //     'HR Clerk',
  //     'HR Staff',
  //   ];
  //   const canView = requestUser?.user_roles.some((role) =>
  //     allowedRoles.includes(role.role_name),
  //   );

  //   if (!canView) {
  //     throw new ForbiddenException(
  //       'You are not authorized to perform this action',
  //     );
  //   }

  //   const evaluations = await this.prisma.hrEmployeeEvaluation.findMany({
  //     where: { employee_id: employeeId },
  //     include: {
  //       employee: {
  //         include: {
  //           person: true,
  //           company: true,
  //           department: true,
  //           position: true,
  //         },
  //       },
  //       evaluator: {
  //         include: {
  //           person: true,
  //         },
  //       },
  //     },
  //     orderBy: { created_at: 'asc' },
  //   });

  //   if (evaluations.length === 0) {
  //     throw new NotFoundException('No employee evaluation yet.');
  //   }

  //   return evaluations.map((evaluation) => ({
  //     ...evaluation,
  //     status: computeEvaluationStatus(evaluation), // dynamic
  //   }));
  // }

  async getEmployeeEvaluationsMonitoring(
    employeeId: string,
    user: RequestUser,
  ) {
    // Authorization Check first
    const requestUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: { user_roles: true, employee: true },
    });

    const allowedRoles = [
      'Administrator',
      'Super Administrator',
      'HR Administrator',
      'HR Manager',
      'HR Clerk',
      'HR Staff',
    ];
    const canView = requestUser?.user_roles.some((role) =>
      allowedRoles.includes(role.role_name),
    );

    if (!canView) {
      throw new ForbiddenException(
        'You are not authorized to perform this action',
      );
    }

    const employeeEvaluationMonitoring =
      await this.prisma.regularizationEligibility.findMany({
        where: { employeeId: employeeId },
        include: {
          employee: {
            select: {
              id: true,
              company: {
                select: {
                  id: true,
                  name: true,
                  abbreviation: true,
                },
              },
              person: {
                select: {
                  id: true,
                  first_name: true,
                  last_name: true,
                },
              },
              employee_id: true,
              department: {
                select: {
                  id: true,
                  name: true,
                },
              },
              position: {
                select: {
                  id: true,
                  name: true,
                },
              },
              division: {
                select: {
                  id: true,
                  name: true,
                },
              },
              employment_status: {
                select: {
                  id: true,
                  label: true,
                },
              },
              employee_type: true,
              employment_type: true,
              evaluations_received: {
                select: {
                  employee_id: true,
                  evaluator: {
                    select: {
                      id: true,
                      person: {
                        select: {
                          first_name: true,
                          middle_name: true,
                          last_name: true,
                        },
                      },
                    },
                  },
                  stage: true,
                  evaluation_period_start: true,
                  evaluation_period_end: true,
                  status: true,
                  is_active: true,
                  completed_at: true,
                },
              },
              evaluation_monitoring: true,
              evaluations_given: true,
              employment_history: {
                where: { is_active: true },
                take: 1,
                orderBy: { effective_date: 'desc' },
              },
              created_at: true,
            },
          },
        },
      });

    return {
      status: 'success',
      message: 'Employee evaluation monitoring',
      employeeEvaluationMonitoring,
    };
  }

  async getEvaluations(user: RequestUser, dto: RegularizationReviewDto) {
    const { search, status, sortBy, order, page, perPage } = dto;

    // Auth check first
    const requestUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: { user_roles: true },
    });

    const allowedRoles = [
      'Administrator',
      'Super Administrator',
      'HR Administrator',
      'HR Manager',
      'HR Clerk',
      'HR Staff',
    ];
    const canView = requestUser?.user_roles.some((role) =>
      allowedRoles.includes(role.role_name),
    );

    if (!canView) {
      throw new ForbiddenException(
        'You are not authorized to perform this action',
      );
    }

    // Prepare search conditions
    const whereCondition: Prisma.HrEmployeeEvaluationWhereInput = {};
    if (search) {
      // Exact match only
      // const stageEnumMatch = Object.values(EvaluationStage).find(v => v === search);
      // const statusEnumMatch = Object.values(EvaluationStatus).find(v => v === search);

      // Fuzzy search or as long as it matches input
      const stageMatches = Object.values(EvaluationStage).filter((v) =>
        v.toLowerCase().includes(search.toLowerCase()),
      );

      const statusMatches = Object.values(EvaluationStatus).filter((v) =>
        v.toLowerCase().includes(search.toLowerCase()),
      );

      whereCondition.OR = [
        {
          employee: {
            person: { first_name: { contains: search, mode: 'insensitive' } },
          },
        },
        {
          employee: {
            person: { last_name: { contains: search, mode: 'insensitive' } },
          },
        },
        {
          evaluator: {
            person: { first_name: { contains: search, mode: 'insensitive' } },
          },
        },
        {
          evaluator: {
            person: { last_name: { contains: search, mode: 'insensitive' } },
          },
        },
      ];

      // Exact match only
      // if (stageEnumMatch) whereCondition.OR.push({ stage: stageEnumMatch });
      // if (statusEnumMatch) whereCondition.OR.push({ status: statusEnumMatch });

      // Fuzzy search or as long as it matches input
      if (stageMatches.length > 0) {
        whereCondition.OR.push({
          stage: {
            in: stageMatches,
          },
        });
      }

      if (statusMatches.length > 0) {
        whereCondition.OR.push({
          status: {
            in: statusMatches,
          },
        });
      }
    }

    // Db fetch
    // If you must filter by a compted property (overall_status),
    // you have to fetch more records or handle pagination in memory.
    const evaluations = await this.prisma.hrEmployeeEvaluation.findMany({
      where: whereCondition,
      include: {
        employee: {
          select: {
            id: true,
            hire_date: true,
            person: {
              select: {
                first_name: true,
                last_name: true,
              },
            },
            company: {
              select: {
                id: true,
                name: true,
                abbreviation: true,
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
            employee_type: true,
            employment_type: true,
          },
        },
        evaluator: {
          select: {
            id: true,
            person: { select: { first_name: true, last_name: true } },
          },
        },
      },
      orderBy: { [sortBy || 'created_at']: order || 'asc' },
    });

    // In memory processing (grouping and computing)
    const grouped = new Map<string, Evaluation[]>();
    for (const evalItem of evaluations) {
      if (!grouped.has(evalItem.employee_id))
        grouped.set(evalItem.employee_id, []);
      grouped.get(evalItem.employee_id)!.push(evalItem);
    }

    // let processedResults = [];
    let processedResults: ProcessedEvaluation[] = [];

    for (const [employeeId, evals] of grouped.entries()) {
      const overallStatus = computeOverallStatus(evals);

      for (const evaluation of evals) {
        processedResults.push({
          employeeId,
          ...evaluation,
          stage_status: computeEvaluationStatus(evaluation),
          overall_status: overallStatus,
        });
      }
    }

    // Filtering by computed stats
    if (status) {
      processedResults = processedResults.filter(
        (e) => e.overall_status === status,
      );
    }

    // Manual Pagination (Since we filtered in memory)
    const total = processedResults.length;
    const skip = (page - 1) * perPage;
    const paginatedResults = processedResults.slice(skip, skip + perPage);

    return {
      status: 'success',
      message: 'List of evaluated employees',
      count: total,
      page,
      perPage,
      employeeEvaluations: paginatedResults,
    };
  }

  async statusCount(user: RequestUser) {
    // Auth check first
    const requestUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: { user_roles: true },
    });

    const allowedRoles = [
      'Administrator',
      'Super Administrator',
      'HR Administrator',
      'HR Manager',
      'HR Clerk',
      'HR Staff',
    ];
    const canView = requestUser?.user_roles.some((role) =>
      allowedRoles.includes(role.role_name),
    );

    if (!canView) {
      throw new ForbiddenException(
        'You are not authorized to perform this action',
      );
    }

    const whereCondition: Prisma.HrEmployeeEvaluationWhereInput = {
      is_active: true,
    };

    const [counts] = await Promise.all([
      this.prisma.hrEmployeeEvaluation.groupBy({
        by: ['status'],
        where: whereCondition,
        _count: { _all: true },
      }),
      this.prisma.hrEmployeeEvaluation.count({
        where: { is_active: true },
      }),
    ]);

    const result = {
      // all: 0,
      for_evaluation: 0,
      for_verification: 0,
      for_approval: 0,
      for_acknowledgment: 0,
    };

    counts.forEach((item) => {
      const statusKey = item.status.toLowerCase();

      if (Object.prototype.hasOwnProperty.call(result, statusKey)) {
        const key = statusKey as keyof typeof result;

        const countValue = item._count._all;
        result[key] = countValue;
        // result.all += countValue;
      }
    });

    return {
      status: 'success',
      message: 'Here is the status count for employee evaluation',
      result,
    };
  }

  async verify(employeeEvaluationId: string, user: RequestUser) {
    // Auth check first
    const requestUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: {
        employee: {
          include: {
            person: true,
            position: true,
          },
        },
        user_roles: true,
      },
    });

    if (!requestUser || !requestUser.employee || !requestUser.employee.person) {
      throw new BadRequestException(`User does not exist.`);
    }

    const allowedRoles = [
      'Administrator',
      'Super Administrator',
      'HR Administrator',
      'HR Manager',
      'HR Clerk',
      'HR Staff',
    ];
    const canView = requestUser?.user_roles.some((role) =>
      allowedRoles.includes(role.role_name),
    );

    if (!canView) {
      throw new ForbiddenException(
        'You are not authorized to perform this action',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      try {
        const verifyEvaluation = await tx.hrEmployeeEvaluation.update({
          where: { id: employeeEvaluationId, completed_at: { not: null } },
          data: {
            status: 'for_approval',
            // verifier_id: requestUser.employee_id,
            updated_by: requestUser.id,
          },
        });

        await tx.workflowAction.create({
          data: {
            actionable_type: WORKFLOW_ENTITY.EMPLOYEE_EVALUATION,
            actionable_id: employeeEvaluationId,
            action: 'verification',
            acted_by: requestUser.id,
          },
        });

        const userName = `${requestUser.employee.person?.first_name} ${requestUser.employee.person?.last_name}`;
        const userPosition = requestUser.employee.position?.name;

        return {
          status: 'success',
          message: 'Employee Evaluation Verified',
          verifyEvaluation,
          verified_by: `${userName} - ${userPosition}`,
        };
      } catch {
        throw new Error('Invalid status cannot be verified');
      }
    });
  }

  async approve(employeeEvaluationId: string, user: RequestUser) {
    // Auth check first
    const requestUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: {
        employee: {
          include: {
            person: true,
            position: true,
          },
        },
        user_roles: true,
      },
    });

    if (!requestUser || !requestUser.employee || !requestUser.employee.person) {
      throw new BadRequestException(`User does not exist.`);
    }

    const allowedRoles = [
      'Administrator',
      'Super Administrator',
      'HR Administrator',
      'HR Manager',
      'HR Clerk',
      'HR Staff',
    ];
    const canView = requestUser?.user_roles.some((role) =>
      allowedRoles.includes(role.role_name),
    );

    if (!canView) {
      throw new ForbiddenException(
        'You are not authorized to perform this action',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      try {
        const approveEvaluation = await tx.hrEmployeeEvaluation.update({
          where: {
            id: employeeEvaluationId,
            status: 'for_acknowledgment',
          },
          data: {
            status: 'approved',
            // approver_id: requestUser.employee_id,
            updated_by: requestUser.id,
          },
        });

        await tx.workflowAction.create({
          data: {
            actionable_type: WORKFLOW_ENTITY.EMPLOYEE_EVALUATION,
            actionable_id: employeeEvaluationId,
            action: 'approval',
            acted_by: requestUser.id,
          },
        });

        const userName = `${requestUser.employee.person?.first_name} ${requestUser.employee.person?.last_name}`;
        const userPosition = requestUser.employee.position?.name;

        return {
          status: 'success',
          message: 'Employee evaluation has been approved',
          approveEvaluation,
          approved_by: `${userName} - ${userPosition}`,
        };
      } catch {
        throw new Error('Invalid status cannot be approved');
      }
    });
  }

  async reject(employeeEvaluationId: string, user: RequestUser) {
    // Auth check first
    const requestUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: {
        employee: {
          include: {
            person: true,
            position: true,
          },
        },
        user_roles: true,
      },
    });

    if (!requestUser || !requestUser.employee || !requestUser.employee.person) {
      throw new BadRequestException(`User does not exist.`);
    }

    const allowedRoles = [
      'Administrator',
      'Super Administrator',
      'HR Administrator',
      'HR Manager',
      'HR Clerk',
      'HR Staff',
    ];
    const canView = requestUser?.user_roles.some((role) =>
      allowedRoles.includes(role.role_name),
    );

    if (!canView) {
      throw new ForbiddenException(
        'You are not authorized to perform this action',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      try {
        const rejectEvaluation = await tx.hrEmployeeEvaluation.update({
          where: {
            id: employeeEvaluationId,
            OR: [{ status: 'for_verification' }, { status: 'for_approval' }],
          },
          data: {
            status: 'rejected',
            updated_by: requestUser.id,
          },
        });

        await tx.workflowAction.create({
          data: {
            actionable_type: WORKFLOW_ENTITY.EMPLOYEE_EVALUATION,
            actionable_id: employeeEvaluationId,
            action: 'rejection',
            acted_by: requestUser.id,
          },
        });

        const userName = `${requestUser.employee.person?.first_name} ${requestUser.employee.person?.last_name}`;
        const userPosition = requestUser.employee.position?.name;

        return {
          status: 'success',
          message: 'Employee Evaluation Rejected',
          rejectEvaluation,
          rejected_by: `${userName} - ${userPosition}`,
        };
      } catch {
        // if (e instanceof BadRequestException) {
        //     throw e; // keep your validation errors
        // }
        throw new Error('Invalid status cannot be rejected');
      }
    });
  }
}
