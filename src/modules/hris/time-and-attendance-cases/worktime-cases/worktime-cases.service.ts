import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/config/prisma/prisma.service';

@Injectable()
export class WorktimeCasesService {
    constructor(private readonly prisma: PrismaService) {}

    async getWorkTimeCases(
        status?: string,
        take = 10,
        skip = 0,
    ) {
        const workTimeUnion = Prisma.sql`
            SELECT o.id, 'overtime'::text AS type, o.employee_id, o.case_code,
                    o.overtime_date AS work_date, o.time_from, o.time_to,
                    o.total_hours AS hours, o.reason, o.status, o.created_at
            FROM "HrOvertimeRequest" o
            WHERE o.is_active = true
            UNION ALL
            SELECT u.id, 'undertime'::text, u.employee_id, u.case_code,
                    u.undertime_date, u.time_from, u.time_to,
                    -u.total_hours, u.reason, u.status, u.created_at
            FROM "HrUndertimeRequest" u
            WHERE u.is_active = true
        `;

        const typeFilter = Prisma.empty;

        const where = status
            ? Prisma.sql`
                WHERE t.status = ${status}::"OvertimeStatus"
                ${typeFilter}
            `
            : Prisma.sql`${typeFilter}`;

        type WorkTimeRow = {
            id: string | number;
            type: 'overtime' | 'undertime';
            employee_id: string;
            work_date: Date;
            time_from: Date;
            time_to: Date;
            hours: number;
            reason: string | null;
            status: string;
            created_at: Date;
        };

        const [rows, counts] = await Promise.all([
            this.prisma.$queryRaw<WorkTimeRow[]>`
                SELECT * FROM (${workTimeUnion}) t
                ${where}
                ORDER BY t.created_at DESC
                LIMIT ${take} OFFSET ${skip}
            `,
            this.prisma.$queryRaw<{ status: string; total: number }[]>`
                SELECT t.status, COUNT(*)::int AS total
                FROM (${workTimeUnion}) t
                GROUP BY t.status
            `,
        ]);

        const employeeIds = [...new Set(rows.map(r => r.employee_id))];

        const employees = await this.prisma.employee.findMany({
            where: { id: { in: employeeIds as string[] } },
            select: {
                id: true,
                user: {
                    select: {
                        id: true,
                        avatar: true,
                    }
                },
                person: { select: { first_name: true, last_name: true } },
                position: { select: { name: true } },
            },
        });

        const map = new Map(employees.map(e => [e.id, e]));

        return {
            data: rows.map(r => ({ ...r, employee: map.get(r.employee_id) ?? null })),
            counts,
            total: status
                ? counts.find(c => c.status === status)?.total ?? 0
                : counts.reduce((sum, c) => sum + c.total, 0),
        };
    }
}
