import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { WORKFLOW_ENTITY } from 'src/utils/constants/workflow-entity.constants';
import { WorktimeCasesPaginationDto } from 'src/utils/dtos/worktime-cases-pagination.dto';
import { RequestUser } from 'src/utils/types/request-user.interface';

@Injectable()
export class WorktimeCasesService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertHrAccess(userId: string) {
    const requestUser = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        employee: { include: { person: true, position: true } },
        user_roles: true,
      },
    });

    if (!requestUser?.employee?.person) {
      throw new NotFoundException('User does not exist.');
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

  async getWorkTimeCases(
    user: RequestUser,
    dto: WorktimeCasesPaginationDto,
  ) {
    const {
      search,
      // date_filed_from,
      // date_filed_to,
      // employee_id,
      sortBy,
      order,
      page,
      perPage,
      status,
      // show_by_status,
    } = dto;

    await this.assertHrAccess(user.id);

    const skip = (page - 1) * perPage;

    // Validate employee if employee_id is provided
    // if (employee_id) {
    //   const existingEmployee = await this.prisma.employee.findUnique({
    //     where: { id: employee_id },
    //   });

    //   if (!existingEmployee) {
    //     throw new NotFoundException('Employee does not exists');
    //   }
    // }

    // Combined overtime and undertime records
    const workTimeUnion = Prisma.sql`
        SELECT 
          o.id, 'overtime'::text AS type, 
          o.employee_id, 
          o.case_code,
          o.overtime_date AS work_date, 
          o.time_from, 
          o.time_to,
          o.total_hours AS hours, 
          o.reason, 
          o.status, 
          o.created_at
        FROM "HrOvertimeRequest" o
        WHERE o.is_active = true

        UNION ALL

        SELECT 
          u.id, 'undertime'::text, 
          u.employee_id, 
          u.case_code,
          u.undertime_date, 
          u.time_from, 
          u.time_to,
          -u.total_hours, 
          u.reason, 
          u.status, 
          u.created_at
        FROM "HrUndertimeRequest" u
        WHERE u.is_active = true
    `;

    // Dynamic filters
    const conditions: Prisma.Sql[] = [];

    // if (show_by_status?.length) {
    //   conditions.push(Prisma.sql`t.status IN (${Prisma.join(show_by_status)})`);
    // } else if (status) {
    //   conditions.push(Prisma.sql`t.status = ${status}`);
    // }

    // if (employee_id) {
    //   conditions.push(Prisma.sql`t.employee_id = ${employee_id}`);
    // }

    // Search employee first and last name
    if (search) {
      const terms = search.trim().split(/\s+/).filter(Boolean);

      for (const term of terms) {
        conditions.push(Prisma.sql`
          EXISTS (
            SELECT 1
            FROM "Employee" e
            INNER JOIN "Person" p ON p.id = e.person_id
            WHERE e.id = t.employee_id
            AND (
              p.first_name ILIKE ${`%${term}%`}
              OR p.last_name ILIKE ${`%${term}%`}
            )
          )
        `);
      }
    }

    // Date filed filter (using created_at)
    const today = new Date();
    today.setHours(23, 59, 59, 999);

    // if (date_filed_from || date_filed_to) {
    //   const fromDate = date_filed_from ? new Date(date_filed_from) : null;

    //   let toDate = date_filed_to ? new Date(date_filed_to) : new Date(today);

    //   if (today > today) {
    //     toDate = today;
    //   } else if (date_filed_to) {
    //     toDate.setHours(23, 59, 59, 999);
    //   }

    //   if (fromDate) {
    //     conditions.push(Prisma.sql`t.created_at >= ${fromDate}`);
    //   }

    //   conditions.push(Prisma.sql`t.created_at <= ${toDate}`);
    // }

    const where = conditions.length
      ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
      : Prisma.empty;

    // Whitelisted sorting
    const allowedSortFields: Record<string, string> = {
      created_at: 'created_at',
      work_date: 'work_date',
      status: 'status',
      case_code: 'case_code',
    };

    const safeSortBy = allowedSortFields[sortBy] ?? 'created_at';
    const safeOrder = order.toLowerCase() === 'asc' ? 'ASC' : 'DESC';

    const orderBy = Prisma.raw(`t.${safeSortBy} ${safeOrder}`);

    type WorkTimeRow = {
      id: string;
      type: 'overtime' | 'undertime';
      employee_id: string;
      case_code: string;
      work_date: Date;
      time_from: Date;
      time_to: Date;
      hours: number;
      reason: string | null;
      status: string;
      created_at: Date;
    };

    // Fetch total and paginated records
    const [countResult, rows] = await Promise.all([
      this.prisma.$queryRaw<{ total: number }[]>`
        SELECT COUNT(*)::int AS total
        FROM (${workTimeUnion}) t
        ${where}
      `,

      this.prisma.$queryRaw<WorkTimeRow[]>`
        SELECT *
        FROM (${workTimeUnion}) t
        ${where}
        ORDER BY ${orderBy}
        LIMIT ${perPage}
        OFFSET ${skip}
      `,
    ]);

    const total = countResult[0].total ?? 0;

    // Fetch employee information
    const employeeIds = [...new Set(rows.map((r) => r.employee_id))];

    const employees = await this.prisma.employee.findMany({
      where: {
        id: { in: employeeIds },
      },
      select: {
        id: true,
        person: {
          select: {
            first_name: true,
            middle_name: true,
            last_name: true,
          },
        },
        user_location: {
          select: {
            location_name: true,
          },
        },
      },
    });

    const employeeMap = new Map(
      employees.map((employee) => [employee.id, employee]),
    );

    // Fetch workflow actions for both overtime and undertime
    const workflowActions = await this.prisma.workflowAction.findMany({
      where: {
        actionable_type: {
          in: [
            WORKFLOW_ENTITY.OVERTIME_REQUEST,
            WORKFLOW_ENTITY.UNDERTIME_REQUEST,
          ],
        },
        actionable_id: {
          in: rows.map((r) => r.id),
        },
        action: {
          in: ['verification', 'approval'],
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

    // Format response
    const formattedWorkTimeCases = rows.map((row) => {
      const actionableType =
        row.type === 'overtime'
          ? WORKFLOW_ENTITY.OVERTIME_REQUEST
          : WORKFLOW_ENTITY.UNDERTIME_REQUEST;

      const verifier = workflowActions.find(
        (a) =>
          a.actionable_id === row.id &&
          a.actionable_type === actionableType &&
          a.action === 'verification',
      );

      const approver = workflowActions.find(
        (a) =>
          a.actionable_id === row.id &&
          a.actionable_type === actionableType &&
          a.action === 'approval',
      );

      return {
        ...row,
        employee: employeeMap.get(row.employee_id) ?? null,
        verifier: verifier?.acted_by_user ?? null,
        approver: approver?.acted_by_user ?? null,
      };
    });

    return {
      status: 'success',
      message: 'List of Worktime Cases',
      count: total,
      page,
      perPage,
      workTimeCases: formattedWorkTimeCases,
    };
  }
}
