import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { RequestUser } from 'src/utils/types/request-user.interface';
import {
  AcknowledgeEvaluationDto,
  CreatePerfomanceEvaluationDto,
  SubmitEvaluationDto,
} from './dto/performance_evaluation.dto';
import { WORKFLOW_ENTITY } from 'src/utils/constants/workflow-entity.constants';
import { EvaluationStatus } from '@prisma/client';
import { CreateEvaluationDto } from 'src/modules/hris/performance-management/regularization-reviews/dto/evaluation.dto';
import { computeEvaluationStatus } from 'src/modules/hris/performance-management/performance-management-helper/calculate-date-helper/calculate-date.helper';
import { PREVIOUS_STAGE_MAP } from 'src/utils/constants/evaluation.constants';

@Injectable()
export class PerformanceEvaluationService {
  constructor(private readonly prisma: PrismaService) {}

  // Helper for auth check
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

  async getMyEvaluations(user: RequestUser) {
    const requestUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: {
        employee: {
          select: {
            id: true,
          },
        },
      },
    });

    const myEvaluations = await this.prisma.hrEmployeeEvaluation.findMany({
      where: {
        employee_id: requestUser?.employee?.id,
      },
    });

    return {
      status: 'success',
      message: 'List of evaluations I received',
      myEvaluations,
    };
  }

  async getToBeEvaluated(user: RequestUser) {
    const requestUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: {
        employee: {
          select: {
            id: true,
          },
        },
      },
    });

    const toBeEvaluated = await this.prisma.hrEmployeeEvaluation.findMany({
      where: {
        evaluator_id: requestUser?.employee?.id,
        evaluated_on: null,
      },
    });

    return {
      status: 'success',
      message: 'List of Employees I will evaluate',
      toBeEvaluated,
    };
  }

  async getDoneEvaluated(user: RequestUser) {
    const requestUser = await this.assertHrAccess(user.id);

    const doneEvaluated = await this.prisma.hrEmployeeEvaluation.findMany({
      where: {
        evaluator_id: requestUser.employee.id,
        evaluated_on: { not: null },
      },
    });

    if (!doneEvaluated.length) {
      throw new NotFoundException('No evaluations done yet');
    }

    return {
      status: 'success',
      message: 'List of completed/submitted evaluations',
      doneEvaluated,
    };
  }

  async createPerformanceEvaluation(
    dto: SubmitEvaluationDto,
    user: RequestUser,
  ) {
    await this.assertHrAccess(user.id);

    const employee = await this.prisma.employee.findUnique({
      where: { id: dto.employee_id },
    });

    if (!employee) {
      throw new BadRequestException('Employee not found');
    }

    // Enforce stage order
    const requiredPreviousStage = PREVIOUS_STAGE_MAP[dto.stage];

    if (requiredPreviousStage) {
      const previous = await this.prisma.hrEmployeeEvaluation.findFirst({
        where: {
          employee_id: dto.employee_id,
          stage: requiredPreviousStage,
        },
      });

      if (!previous) {
        throw new BadRequestException(
          `You must complete ${requiredPreviousStage} first`,
        );
      }

      if (!previous.completed_at) {
        throw new BadRequestException(
          `${requiredPreviousStage} must be completed before proceeding`,
        );
      }
    }

    // Block missing earlier evaluations
    // for (const [stage, months] of Object.entries(STAGE_RULES)) {
    //     // const due = addMonths(hireDate, months);

    //     if (isAfter(now)) {
    //     const existingEval = await this.prisma.employeeEvaluation.findFirst({
    //         where: {
    //         employee_id: dto.employee_id,
    //         stage: stage as any,
    //         },
    //     });

    //     if (!existingEval) {
    //         throw new BadRequestException(
    //         `Missing ${stage}. It is already overdue.`
    //         );
    //     }
    //     }
    // }

    // Create evaluation (NO status saved)
    const evaluation = await this.prisma.hrEmployeeEvaluation.create({
      data: {
        employee_id: dto.employee_id,
        evaluator_id: dto.evaluator_id,
        stage: dto.stage,
        type_of_evaluation: dto.type_of_evaluation,
        evaluation_period_start: new Date(dto.evaluation_period_start),
        evaluation_period_end: new Date(dto.evaluation_period_end),
        created_by: user.id,
        details: {
          create: dto.details.map((d) => ({
            competency_id: d.competency_id,
            rating: d.rating,
            remarks: d.remarks,
          })),
        },
      },
    });

    const fullEvaluation = await this.prisma.hrEmployeeEvaluation.findUnique({
      where: { id: evaluation.id },
      include: {
        employee: {
          include: {
            person: true,
            company: true,
            department: true,
            position: true,
          },
        },
        evaluator: {
          include: {
            person: true,
          },
        },
      },
    });

    if (!fullEvaluation) {
      throw new BadRequestException('Evaluation not found after creation');
    }

    // Return with computed status
    return {
      ...evaluation,
      status: computeEvaluationStatus(fullEvaluation),
    };
  }

  async submit(
    evaluationId: string,
    user: RequestUser,
    dto: SubmitEvaluationDto,
  ) {
    const requestUser = await this.assertHrAccess(user.id);

    const existingEvaluation = await this.prisma.hrEmployeeEvaluation.findFirst(
      {
        where: { id: evaluationId },
      },
    );

    if (!existingEvaluation) {
      throw new NotFoundException('Evaluation not found or does not exist');
    }

    return this.prisma.$transaction(async (tx) => {
      // Delete old details (if re-submitting)
      await tx.hrPerformanceEvaluationDetails.deleteMany({
        where: { evaluation_id: evaluationId },
      });

      // Insert new details
      await tx.hrPerformanceEvaluationDetails.createMany({
        data: dto.details.map((d) => ({
          evaluation_id: evaluationId,
          competency_id: d.competency_id,
          rating: d.rating,
          remarks: d.remarks,
        })),
      });

      // Compute overall rating
      const map = {
        unsatisfactory: 1,
        needs_improvement: 2,
        meets_expectations: 3,
        exceed_expectations: 4,
        exceptional: 5,
      };

      const scores = dto.details.map((d) => map[d.rating]);
      const overall = Math.round(
        scores.reduce((a, b) => a + b, 0) / scores.length,
      );

      // Update evaluation
      const submitEvaluation = await tx.hrEmployeeEvaluation.create({
        // where: { id: evaluationId },
        data: {
          employee_id: dto.employee_id,
          evaluator_id: requestUser.employee.id,
          stage: dto.stage,
          type_of_evaluation: dto.type_of_evaluation,
          evaluation_period_start: dto.evaluation_period_start,
          evaluation_period_end: dto.evaluation_period_end,
          status: EvaluationStatus.for_acknowledgment,
          overall_rating: overall,
          decision: dto.decision,
          comments: dto.comments,
          evaluated_on: new Date(),
          updated_by: requestUser.id,
          completed_at: new Date(),
          // status: 'evaluated',
        },
      });

      await tx.workflowAction.create({
        data: {
          actionable_type: WORKFLOW_ENTITY.EMPLOYEE_EVALUATION,
          actionable_id: evaluationId,
          action: 'submission',
          acted_by: requestUser.id,
        },
      });

      const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
      const userPosition = requestUser.employee.position.name;

      return {
        status: 'success',
        message: 'Employee Evaluation Verified',
        submitEvaluation,
        verified_by: `${userName} - ${userPosition}`,
      };
    });
  }

  async acknowledge(
    user: RequestUser,
    evaluationId: string,
    dto: AcknowledgeEvaluationDto,
  ) {
    const requestUser = await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      try {
        const acknowledgeEvaluation = await tx.hrEmployeeEvaluation.update({
          where: {
            id: evaluationId,
            employee_id: requestUser.employee.id,
            evaluated_on: { not: null },
            type_of_evaluation: { not: null },
            overall_rating: { not: null },
          },
          data: {
            status: EvaluationStatus.for_evaluation,
            response: dto.response,
            acknowledged_on: new Date(),
          },
        });

        if (!acknowledgeEvaluation) {
          throw new NotFoundException('No evaluations done yet');
        }

        await tx.workflowAction.create({
          data: {
            actionable_type: WORKFLOW_ENTITY.EMPLOYEE_EVALUATION,
            actionable_id: evaluationId,
            action: 'acknowledgment',
            acted_by: requestUser.id,
          },
        });

        const userName = `${requestUser.employee.person?.first_name} ${requestUser.employee.person?.last_name}`;
        const userPosition = requestUser.employee.position?.name;

        return {
          status: 'success',
          message: 'Evaluation successfully acknowledge',
          acknowledgeEvaluation,
          acknowledge_by: `${userName} - ${userPosition}`,
        };
      } catch (e) {
        if (e instanceof NotFoundException) {
          throw e; // keep your validation errors
        }
      }
    });
  }
}
