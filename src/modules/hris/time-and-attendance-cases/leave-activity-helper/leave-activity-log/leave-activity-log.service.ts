import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { LeaveActivityAction } from '../leave-activity.constants';
import { LeaveStage, Prisma } from '@prisma/client';

interface LogParams {
  leaveRequestId: string;
  action: LeaveActivityAction;
  actorId?: string | null;
  stage?: LeaveStage | null;
  extendedLeaveId?: string | null;
  metadata?: Prisma.InputJsonValue;
  occuredAt?: Date;
}

@Injectable()
export class LeaveActivityLogService {
  constructor(private readonly prisma: PrismaService) {}

  /** Pass `tx` to write the log inside the callers transaction. */
  log(params: LogParams, tx?: Prisma.TransactionClient) {
    const db = tx ?? this.prisma;
    return db.hrLeaveRequestActivityLog.create({
      data: {
        leave_request_id: params.leaveRequestId,
        action: params.action,
        actor_id: params.actorId ?? null,
        stage: params.stage ?? null,
        extended_leave_id: params.extendedLeaveId ?? null,
        metadata: params.metadata,
        occurred_at: params.occuredAt,
      },
    });
  }

  async list(leaveRequestId: string) {
    const logs = await this.prisma.hrLeaveRequestActivityLog.findMany({
      where: { leave_request_id: leaveRequestId },
      orderBy: { occurred_at: 'asc' },
      include: {
        actor: {
          select: {
            id: true,
            person: {
              select: {
                first_name: true,
                last_name: true,
              },
            },
          }, // adjust to your User fields
        },
      },
    });

    return logs.map((l) => ({
      id: l.id,
      action: l.action,
      stage: l.stage,
      extended_leave_id: l.extended_leave_id,
      metadata: l.metadata,
      occured_at: l.occurred_at,
      actor: l.actor
        ? {
            id: l.actor.id,
            name: `${l.actor.person.first_name} ${l.actor.person.last_name}`,
          }
        : null, // null = system
    }));
  }
}
