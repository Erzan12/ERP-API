import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { RequestUser } from 'src/utils/types/request-user.interface';
import {
  CreateLeaveCreditDto,
  UpdateLeaveCreditDto,
} from './dto/leave-credit.dto';
import { Cron } from '@nestjs/schedule';
import { LeaveTransactionType } from '@prisma/client';
import {
  BuildResult,
  CreditRow,
  EmployeeForLeaveCredit,
  LeaveCreditRule,
} from './type/leave-credit.interface';

const CHUNK_SIZE = 1000;

@Injectable()
export class LeaveCreditService {
  private readonly logger = new Logger(LeaveCreditService.name);

  constructor(private readonly prisma: PrismaService) {}

  // Jan 1, 00:00 every year (runs as the system, no user session involved)
  @Cron('0 0 1 1 *')
  async handleYearlyAccrual() {
    await this.applyCreditsForYear(new Date().getFullYear());
  }

  // ALL employees: callable from an endpoint to backfill or re-run a year
  async applyCreditsForYear(year: number) {
    const [employees, rules] = await Promise.all([
      this.prisma.employee.findMany({
        where: { is_active: true, date_permanent: { not: null } },
      }),
      this.getActiveRules(),
    ]);

    const { rows, rulesMatched } = this.buildRows(employees, rules, year);
    const created = await this.save(rows);

    this.logger.log(
      `Leave credits ${year} (all): employees=${employees.length}, rules=${rules.length}, built=${rows.length}, created=${created}`,
    );

    return {
      year,
      employees: employees.length,
      rulesLoaded: rules.length,
      rulesMatched,
      created,
    };
  }

  // ONE specific employee
  async applyCreditsForEmployee(employeeId: string, year: number) {
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
    });

    if (!employee) {
      throw new NotFoundException('Employee not Found');
    }

    // if (!employee.date_permanent) {
    //   throw new NotFoundException('Employee has no permanency date');
    // }

    const rules = await this.getActiveRules();
    const { rows, rulesMatched } = this.buildRows([employee], rules, year);
    const created = await this.save(rows);

    this.logger.log(
      `Leave credits ${year} (employee ${employeeId}): rules=${rules.length}, matched=${rulesMatched}, built=${rows.length}, created=${created}`,
    );

    return {
      year,
      employeeId,
      // rulesLoaded: rules.length,
      // rulesMatched,
      rowsBuilt: rows.length,
      created,
      skipped: rows.length - created, // > 0 means the rows already existed
    };
  }

  private getActiveRules() {
    return this.prisma.hrLeaveCredits.findMany({
      where: { is_active: true, category: { is_active: true } },
    });
  }

  private buildRows(
    employees: EmployeeForLeaveCredit[],
    rules: LeaveCreditRule[],
    year: number,
  ): BuildResult {
    const rows: CreditRow[] = [];
    let rulesMatched = 0;

    for (const emp of employees) {
      // date_permanent must not be empty
      // const yearsServed = Math.max(0, year - emp.date_permanent.getFullYear());

      // date_permanent is temp remove
      // const yearsServed = 0;

      // date_permanent is optional can be nullable
      const yearsServed = emp.date_permanent
        ? Math.max(0, year - emp.date_permanent.getFullYear())
        : 0;

      // Managers: rules flagged is_manager (office/field ignored).
      // Everyone else: non-manager rules matching office/field.
      const empRules = rules.filter((r) =>
        emp.is_manager
          ? r.is_manager === true
          : !r.is_manager && r.is_office_based === emp.is_office_based,
      );

      if (empRules.length === 0) {
        this.logger.warn(
          `No matching leave rule for employee ${emp.id} ` +
            `(is_manager=${emp.is_manager}, is_office_based=${emp.is_office_based})`,
        );
      }

      rulesMatched += empRules.length;

      for (const rule of empRules) {
        const total = Math.min(
          (rule.base_credit ?? 0) + (rule.increment ?? 0) * yearsServed,
          rule.max_credit ?? Infinity,
        );

        rows.push({
          employee_id: emp.id,
          leave_category_id: rule.leave_category_id,
          leave_credit_id: rule.id,
          year,
          total,
          used: 0,
          transaction_type: LeaveTransactionType.accrual, // use your LeaveTransactionType value
        });
      }
    }

    return { rows, rulesMatched };
  }

  // Safe to re-run: the unique key skips rows that already exist
  private async save(rows: CreditRow[]) {
    let created = 0;

    for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
      const result = await this.prisma.hrEmployeeLeaveCredits.createMany({
        data: rows.slice(i, i + CHUNK_SIZE),
        skipDuplicates: true,
      });
      created += result.count;
    }

    return created;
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

  async getLeaveCredits(user: RequestUser) {
    await this.assertHrAccess(user.id);

    const leaveCredits = await this.prisma.hrLeaveCredits.findMany();

    return {
      status: 'success',
      message: 'Here is the list of Leave Credits',
      leaveCredits,
    };
  }

  async getLeaveCredit(leaveCreditId: string, user: RequestUser) {
    await this.assertHrAccess(user.id);

    const leaveCredit = await this.prisma.hrLeaveCredits.findUnique({
      where: { id: leaveCreditId, is_active: true },
    });

    if (!leaveCredit) {
      throw new NotFoundException('Leave Credit does not exists');
    }

    return {
      status: 'success',
      message: 'Here is the Leave Credit',
      leaveCredit,
    };
  }

  async createLeaveCredit(dto: CreateLeaveCreditDto, user: RequestUser) {
    const requestUser = await this.assertHrAccess(user.id);

    const existingLeaveCredit = await this.prisma.hrLeaveCredits.findFirst({
      where: { code: dto.code },
    });

    if (existingLeaveCredit) {
      throw new ConflictException('Leave Credit already exist');
    }

    const leaveCredit = await this.prisma.hrLeaveCredits.create({
      data: {
        code: dto.code,
        leave_category_id: dto.leave_category_id,
        // tenurity: dto.tenurity,
        base_credit: dto.base_credit,
        increment: dto.increment,
        max_credit: dto.max_credit,
        is_office_based: dto.is_office_based,
        description: dto.description,
        created_by: user.id,
      },
    });

    const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
    const userPosition = requestUser.employee.position.name;

    return {
      status: 'success',
      message: 'Leave Credit created',
      leaveCredit,
      created_by: `${userName} - ${userPosition}`,
    };
  }

  async updateLeaveCredit(
    leaveCreditId: string,
    user: RequestUser,
    dto: UpdateLeaveCreditDto,
  ) {
    const requestUser = await this.assertHrAccess(user.id);

    const existingLeaveCredit = await this.prisma.hrLeaveCredits.findUnique({
      where: { id: leaveCreditId },
    });

    if (!existingLeaveCredit || existingLeaveCredit.is_active === false) {
      throw new BadRequestException(
        'Leave Credit does not exists or is inactive',
      );
    }

    const leaveCredit = await this.prisma.hrLeaveCredits.update({
      where: { id: leaveCreditId },
      data: {
        code: dto.code ?? existingLeaveCredit.code,
        // tenurity: dto.tenurity ?? existingLeaveCredit.tenurity,
        base_credit: dto.base_credit ?? existingLeaveCredit.base_credit,
        increment: dto.increment ?? existingLeaveCredit.increment,
        max_credit: dto.max_credit ?? existingLeaveCredit.max_credit,
        is_office_based:
          dto.is_office_based ?? existingLeaveCredit.is_office_based,
        is_active:
          dto.is_active ??
          existingLeaveCredit.is_active ??
          existingLeaveCredit.is_active,
        description: dto.description ?? existingLeaveCredit.description,
        updated_by: user.id,
      },
    });

    const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
    const userPosition = requestUser.employee.position.name;

    return {
      status: 'success',
      message: 'Leave Credit updated',
      leaveCredit,
      updated_by: `${userName} - ${userPosition}`,
    };
  }

  async deleteLeaveCredit(
    leaveCreditId: string,
    user: RequestUser,
  ) {
    await this.assertHrAccess(user.id);

    const existingLeaveCredit = await this.prisma.hrLeaveCredits.findUnique({
      where: { id: leaveCreditId },
    });

    if (!existingLeaveCredit || existingLeaveCredit.is_active === false) {
      throw new BadRequestException(
        'Leave Credit does not exists or is inactive',
      );
    }   
    
    const leaveCredit = await this.prisma.hrLeaveCredits.delete({
      where: { id: leaveCreditId },
    });

    return {
      status: 'success',
      message: 'Leave Credit deleted',
      leaveCredit,
    };
  }
}
