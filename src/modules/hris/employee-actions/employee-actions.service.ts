import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/config/prisma/prisma.service';
import {
  CreateEmployeeActionsDto,
  UpdateEmployeeActionsDto,
} from './dto/employee-actions.dto';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { ControlNumberService } from 'src/jobs/control-number/control-number.service';
import {
  HrEmployeeActionStatus,
  Prisma,
  WorkflowActionType,
} from '@prisma/client';
import { WORKFLOW_ENTITY } from 'src/utils/constants/workflow-entity.constants';

@Injectable()
export class EmployeeActionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly controlNumberService: ControlNumberService,
  ) {}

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

  private async generate(db?: Prisma.TransactionClient) {
    const year = new Date().getFullYear();

    const controlNumber = await this.controlNumberService.getNextNumber(
      'HR_EMPLOYEE_ACTION',
      year,
      db,
    );

    const caseCode = `EA-${year}-${String(controlNumber).padStart(4, '0')}`;

    return {
      controlNumber,
      caseCode,
    };
  }

  async getEmployeeAction(employeeActionId: string, user: RequestUser) {
    await this.assertHrAccess(user.id);

    const employeeAction = await this.prisma.salaryGrade.findUnique({
      where: { id: employeeActionId, is_active: true },
    });

    if (!employeeAction) {
      throw new NotFoundException('Employee Action does not exist!');
    }

    return {
      status: 'success',
      message: 'Here is the Employee Action Request',
      employeeAction,
    };
  }

  async getEmployeeActions(user: RequestUser) {
    await this.assertHrAccess(user.id);

    const recommendations =
      await this.prisma.hrEmployeeActionRecommendation.findMany({
        include: {
          employee: true,
          initiator: true,
          evaluation: true,
          recommendation_details: true,
          action_recommendation_attachment: true,
        },
      });

    if (recommendations.length === 0) {
      throw new NotFoundException('No recommendations found.');
    }

    return {
      status: 'success',
      message: 'Here is the list of Recommendations.',
      recommendations,
    };
  }

  async createEmployeeAction(dto: CreateEmployeeActionsDto, user: RequestUser) {
    await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const existingEvaluation =
        await this.prisma.hrEmployeeEvaluation.findUnique({
          where: { id: dto.evaluation_id },
        });

      if (!existingEvaluation || existingEvaluation.is_active === false) {
        throw new NotFoundException(
          'Evaluation does not exists or is inactive.',
        );
      }

      const existingCompany = await this.prisma.company.findUnique({
        where: { id: dto.company_id },
      });

      if (!existingCompany || existingCompany.is_active === false) {
        throw new NotFoundException('Company does not exists or is inactive.');
      }

      const existingEmployee = await this.prisma.employee.findUnique({
        where: { id: dto.employee_id },
        include: {
          person: {
            select: {
              first_name: true,
              middle_name: true,
              last_name: true,
              suffix: true,
            },
          },
        },
      });

      if (!existingEmployee) {
        throw new NotFoundException('Employee does not exists.');
      }

      const { first_name, middle_name, last_name, suffix } =
        existingEmployee.person;

      const employeeName = [first_name, middle_name, last_name, suffix]
        .filter(Boolean)
        .join(' ');

      const existingInitiatorEmployee = await this.prisma.employee.findUnique({
        where: { id: dto.initiator_id },
      });

      if (!existingInitiatorEmployee) {
        throw new NotFoundException('Initiator Employee does not exists.');
      }

      const { controlNumber, caseCode } = await this.generate(tx);

      const recommendation = await tx.hrEmployeeActionRecommendation.create({
        data: {
          control_number: controlNumber,
          case_code: caseCode,
          company_id: dto.company_id,
          employee_id: dto.employee_id,
          initiator_id: dto.initiator_id,
          evaluation_id: dto.evaluation_id,
          recommendation_subject: dto.recommendation_subject,
          review_path: dto.review_path,
          others: dto.others,
          employee_name: employeeName,
          employee_group: existingEmployee.employee_type,
          created_by: user.id,
        },
      });

      return {
        status: 'success',
        message: 'Employee Action Recommendation successfully created',
        recommendation,
      };
    });
  }

  async updateEmployeeAction(
    employeeActionId: string,
    dto: UpdateEmployeeActionsDto,
    user: RequestUser,
  ) {
    await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const existingEvaluation =
        await this.prisma.hrEmployeeEvaluation.findUnique({
          where: { id: dto.evaluation_id },
        });

      if (!existingEvaluation || existingEvaluation.is_active === false) {
        throw new NotFoundException(
          'Evaluation does not exists or is inactive.',
        );
      }

      const existingCompany = await this.prisma.company.findUnique({
        where: { id: dto.company_id },
      });

      if (!existingCompany || existingCompany.is_active === false) {
        throw new NotFoundException('Company does not exists or is inactive.');
      }

      const existingEmployee = await this.prisma.employee.findUnique({
        where: { id: dto.employee_id },
        include: {
          person: {
            select: {
              first_name: true,
              middle_name: true,
              last_name: true,
              suffix: true,
            },
          },
        },
      });

      if (!existingEmployee) {
        throw new NotFoundException('Employee does not exists.');
      }

      const { first_name, middle_name, last_name, suffix } =
        existingEmployee.person;

      const employeeName = [first_name, middle_name, last_name, suffix]
        .filter(Boolean)
        .join(' ');

      const existingInitiatorEmployee = await this.prisma.employee.findUnique({
        where: { id: dto.initiator_id },
      });

      if (!existingInitiatorEmployee) {
        throw new NotFoundException('Initiator Employee does not exists.');
      }

      const existingRecommendation =
        await tx.hrEmployeeActionRecommendation.findUnique({
          where: { id: employeeActionId },
        });

      const { controlNumber, caseCode } = await this.generate(tx);

      const recommendation = await tx.hrEmployeeActionRecommendation.update({
        where: { id: employeeActionId },
        data: {
          control_number: controlNumber,
          case_code: caseCode,
          company_id: dto.company_id,
          employee_id: dto.employee_id,
          initiator_id: dto.initiator_id,
          evaluation_id: dto.evaluation_id,
          recommendation_subject:
            dto.recommendation_subject ??
            existingRecommendation?.recommendation_subject,
          review_path: dto.review_path,
          others: dto.others,
          employee_name: employeeName,
          employee_group: existingEmployee.employee_type,
          updated_by: user.id,
        },
      });

      return {
        status: 'success',
        message: 'Employee Action Recommendation successfully updated',
        recommendation,
      };
    });
  }

  async submitEmployeeAction(employeeActionId: string, user: RequestUser) {
    const requestUser = await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const existingEmployeeAction =
        await tx.hrEmployeeActionRecommendation.findUnique({
          where: { id: employeeActionId },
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

      if (
        !existingEmployeeAction ||
        existingEmployeeAction.is_active === false
      ) {
        throw new NotFoundException(
          'Employee Action does not exists or is inactive.',
        );
      }

      if (existingEmployeeAction.status !== HrEmployeeActionStatus.draft) {
        throw new BadRequestException('Invalid! status must be draft');
      }

      if (!existingEmployeeAction.approver_id) {
        throw new BadRequestException(
          'No approver assigned to this employee action',
        );
      }

      if (!existingEmployeeAction.verifier_id) {
        throw new BadRequestException(
          'No verifier assigned to this employee action',
        );
      }

      if (!existingEmployeeAction.initiator_id) {
        throw new BadRequestException(
          'No initiator assigned to this employee action',
        );
      }

      // const now = new Date();

      const submitEmployeeAction =
        await tx.hrEmployeeActionRecommendation.update({
          where: { id: existingEmployeeAction.id },
          data: {
            status: HrEmployeeActionStatus.pending,
            updated_by: requestUser.id,
          },
          // include: {
          //   approver: true,
          //   verifier
          // }
        });

      const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
      const userPosition = requestUser.employee.position.name;

      return {
        status: 'success',
        message: 'Employee Action Submitted',
        submitEmployeeAction,
        submitted_by: `${userName} - ${userPosition}`,
      };
    });
  }

  async processEmployeeAction(employeeActionId: string, user: RequestUser) {
    const requestUser = await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const existingEmployeeAction =
        await tx.hrEmployeeActionRecommendation.findUnique({
          where: { id: employeeActionId },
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

      if (
        !existingEmployeeAction ||
        existingEmployeeAction.is_active === false
      ) {
        throw new NotFoundException(
          'Employee Action does not exists or is inactive',
        );
      }

      if (
        existingEmployeeAction.status !== HrEmployeeActionStatus.for_processing
      ) {
        throw new BadRequestException(
          'Invalid! status must be: for_processing',
        );
      }

      const first_name = requestUser.employee.person.first_name;
      const last_name = requestUser.employee.person.last_name;

      // const now = new Date();

      const processEmployeeAction =
        await tx.hrEmployeeActionRecommendation.update({
          where: {
            id: existingEmployeeAction.id,
          },
          data: {
            status: HrEmployeeActionStatus.processed,
            date_processed: new Date(),
            updated_by: requestUser.id,
            processed_by: `${first_name} ${last_name}`,
          },
        });

      await tx.workflowAction.create({
        data: {
          actionable_type: WORKFLOW_ENTITY.EMPLOYEE_ACTION_REQUEST,
          actionable_id: existingEmployeeAction.id,
          action: WorkflowActionType.processing,
          acted_by: requestUser.id,
        },
      });

      const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
      const userPosition = requestUser.employee.position.name;

      return {
        status: 'success',
        message: 'Employee Action Processed',
        processEmployeeAction,
        processed_by: `${userName} - ${userPosition}`,
      };
    });
  }

  async rejectEmployeeAction(employeeActionId: string, user: RequestUser) {
    const requestUser = await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const existingEmployeeAction =
        await tx.hrEmployeeActionRecommendation.findUnique({
          where: { id: employeeActionId },
        });

      if (
        !existingEmployeeAction ||
        existingEmployeeAction.is_active === false
      ) {
        throw new NotFoundException(
          'Employee Action does not exists or is inactive',
        );
      }

      if (existingEmployeeAction.status !== HrEmployeeActionStatus.approved) {
        throw new BadRequestException(
          'Employee Action must be status approved to be rejected',
        );
      }

      // const now = new Date();

      const rejectEmployeeAction =
        await tx.hrEmployeeActionRecommendation.updateMany({
          where: {
            id: existingEmployeeAction.id,
          },
          data: {
            status: HrEmployeeActionStatus.rejected,
            updated_by: requestUser.id,
          },
        });

      if (rejectEmployeeAction.count === 0) {
        throw new BadRequestException('Update failed due to invalid status');
      }

      await tx.workflowAction.create({
        data: {
          actionable_type: WORKFLOW_ENTITY.EMPLOYEE_ACTION_REQUEST,
          actionable_id: existingEmployeeAction.id,
          action: WorkflowActionType.rejection,
          acted_by: requestUser.id,
        },
      });

      const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
      const userPosition = requestUser.employee.position.name;

      return {
        status: 'success',
        message: 'Employee Action Rejected',
        rejectEmployeeAction,
        rejected_by: `${userName} - ${userPosition}`,
      };
    });
  }
}
