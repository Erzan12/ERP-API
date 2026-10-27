import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  HrErCasePartyRole,
  HrErCaseStage,
  HrErDecisionStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { RequestUser } from 'src/utils/types/request-user.interface';
import {
  CreateRehabDecisionDto,
  UpdateRehabDecisionDto,
} from './dto/rehab-decision.dto';

@Injectable()
export class CaseCloseService {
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

  private async assertRespondentAtStage(
    tx: Prisma.TransactionClient,
    caseId: string,
    partyId: string,
    expectedStage: HrErCaseStage,
  ) {
    const party = await tx.hrErCaseParty.findUniqueOrThrow({
      where: { id: partyId },
    });

    if (party.case_id !== caseId) {
      throw new BadRequestException('Party does not belong to this case.');
    }

    if (party.role !== HrErCasePartyRole.respondent) {
      throw new BadRequestException('Only respondents apply here.');
    }

    if (party.stage !== expectedStage) {
      throw new BadRequestException(
        `Party is at stage "${party.stage}", not ${expectedStage}.`,
      );
    }

    return party;
  }

  async closeCase(disciplinaryCaseId: string, user: RequestUser) {
    await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const disciplinaryCase = await tx.hrErCase.findUnique({
        where: { id: disciplinaryCaseId },
        include: {
          parties: {
            where: {
              role: 'respondent',
              stage: HrErCaseStage.case_closed,
            },
            select: {
              id: true,
              stage: true,
            },
          },
        },
      });

      if (!disciplinaryCase) {
        throw new NotFoundException('Disciplinary case not found.');
      }

      if (disciplinaryCase.status === 'closed') {
        return {
          status: 'success',
          message: 'Case is already closed',
        };
      }

      const now = new Date();

      // Close the current case_closed stage for every respondent
      await tx.hrErCaseStageLog.updateMany({
        where: {
          party_id: {
            in: disciplinaryCase.parties.map((party) => party.id),
          },
          stage: 'case_closed',
          exited_at: null,
        },
        data: {
          exited_at: now,
        },
      });

      // Close the case itself
      await tx.hrErCase.update({
        where: {
          id: disciplinaryCaseId,
        },
        data: {
          status: 'closed',
          stage: 'case_closed',
          closed_at: now,
          updated_by: user.id,
        },
      });

      await tx.hrErCaseActivityLog.create({
        data: {
          case_id: disciplinaryCaseId,
          actor_id: user.id,
          stage: HrErCaseStage.case_closed,
          action: 'case_closed',
        },
      });

      return {
        status: 'success',
        message: 'Case is now closed.',
      };
    });
  }

  async rehabilitationDecision(
    decisionId: string,
    dto: CreateRehabDecisionDto,
    user: RequestUser,
  ) {
    await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const existingDecision = await tx.hrErCaseDecision.findUnique({
        where: { id: decisionId, decision_type: 'rehabilitation' },
        include: {
          party: true,
        },
      });

      if (
        !existingDecision ||
        existingDecision.decision_type !== 'rehabilitation'
      ) {
        throw new BadRequestException(
          'Notice of decision does not exist or decision type is not rehabilitation.',
        );
      }

      await this.assertRespondentAtStage(
        tx,
        existingDecision.party.case_id,
        dto.party_id,
        HrErCaseStage.case_closed,
      );

      if (dto.effectivity_start && dto.effectivity_end) {
        const start = new Date(dto.effectivity_start);
        const end = new Date(dto.effectivity_end);
        if (start >= end) {
          throw new BadRequestException(
            'Effectivity end must be later than the start date.',
          );
        }
      }

      const rehabDecision = await tx.hrErCaseRehabFinalDecision.create({
        data: {
          er_case_decision_id: existingDecision.id,
          final_decision: dto.final_decision,
          effectivity_start: dto.effectivity_start
            ? new Date(dto.effectivity_start)
            : null,
          effectivity_end: dto.effectivity_end
            ? new Date(dto.effectivity_end)
            : null,
          remarks: dto.remarks,
          created_by: user.id,
        },
      });

      await tx.hrErCaseActivityLog.create({
        data: {
          case_id: existingDecision.party.case_id,
          party_id: dto.party_id,
          actor_id: user.id,
          action: 'nod_rehab_decision_created',
        },
      });

      return {
        status: 'success',
        message: 'NOD Rehabilitation Final Decision created',
        rehabDecision,
      };
    });
  }

  async getRehabilitationDecision(rehabDecisionId: string, user: RequestUser) {
    await this.assertHrAccess(user.id);

    const rehabilitationDecision =
      await this.prisma.hrErCaseRehabFinalDecision.findUnique({
        where: { id: rehabDecisionId },
        include: {
          signed_nod_attachment: true,
          supporting_attachment: true,
        },
      });

    if (!rehabilitationDecision) {
      throw new NotFoundException(
        'NOD Rehabiliation Final Decision does not exists.',
      );
    }

    return {
      status: 'success',
      message: 'Here is the NOD Rehabilitation Final Decision.',
      rehabilitationDecision,
    };
  }

  async updateRehabilitationDecision(
    rehabDecisionId: string,
    dto: UpdateRehabDecisionDto,
    user: RequestUser,
  ) {
    await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.hrErCaseRehabFinalDecision.findUnique({
        where: { id: rehabDecisionId },
        include: {
          er_case_decision: {
            select: {
              party: {
                select: {
                  case_id: true,
                },
              },
            },
          },
        },
      });

      if (!existing) {
        throw new BadRequestException(
          'NOD Rehabilitation final decision does not exists.',
        );
      }

      if (existing.issued_at) {
        throw new ConflictException(
          'A NOD Rehabilitation Final Decision has already been issued for this respondent.',
        );
      }

      const decision = await tx.hrErCaseRehabFinalDecision.update({
        where: { id: rehabDecisionId },
        data: {
          final_decision: dto.final_decision ?? existing.final_decision,
          effectivity_start: dto.effectivity_start
            ? new Date(dto.effectivity_start)
            : null,
          effectivity_end: dto.effectivity_end
            ? new Date(dto.effectivity_end)
            : null,
          remarks: dto.remarks ?? existing.remarks,
          created_by: user.id,
        },
      });

      await tx.hrErCaseActivityLog.create({
        data: {
          case_id: existing.er_case_decision.party.case_id,
          party_id: dto.party_id,
          actor_id: user.id,
          action: 'nod_rehab_decision_updated',
        },
      });

      return {
        status: 'success',
        message: 'NOD Rehabilitation Final Decision updated.',
        decision,
      };
    });
  }

  async submitRehabilitationDecision(
    rehabDecisionId: string,
    user: RequestUser,
  ) {
    await this.assertHrAccess(user.id);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.hrErCaseRehabFinalDecision.findUnique({
        where: { id: rehabDecisionId },
        include: {
          er_case_decision: {
            include: {
              party: true,
            },
          },
        },
      });

      if (!existing) {
        throw new BadRequestException('NOD Rehabilitation does not exists.');
      }

      if (existing.issued_at) {
        throw new ConflictException(
          'A NOD Rehabilitation Final Decision has already been issued for this respondent.',
        );
      }

      const rehabDecision = await tx.hrErCaseRehabFinalDecision.update({
        where: { id: rehabDecisionId },
        data: {
          status: HrErDecisionStatus.issued,
          issued_at: new Date(),
          updated_by: user.id,
        },
      });

      await tx.hrErCaseActivityLog.create({
        data: {
          case_id: existing.er_case_decision.party.case_id,
          party_id: existing.er_case_decision.party_id,
          actor_id: user.id,
          action: 'nod_rehab_final_decision_issued',
        },
      });

      return {
        status: 'success',
        message: 'NOD Rehabilitation Final Decision issued',
        rehabDecision,
      };
    });
  }
}
