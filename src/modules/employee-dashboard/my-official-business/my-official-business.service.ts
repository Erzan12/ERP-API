import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { CreateMyOfficialBusinessWithDetailsDto } from './dto/my-official-business.dto';
import { ControlNumberService } from 'src/jobs/control-number/control-number.service';
import {
  OfficialBusinessStatus,
  Prisma,
  WorkflowActionType,
} from '@prisma/client';
import { WORKFLOW_ENTITY } from 'src/utils/constants/workflow-entity.constants';
import { OfficialBusinessRequestPaginationDto } from 'src/utils/dtos/official-business-pagination.dto';

@Injectable()
export class MyOfficialBusinessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly controlNumberService: ControlNumberService,
  ) {}

  private async generate(db: Prisma.TransactionClient) {
    const year = new Date().getFullYear();

    const controlNumber = await this.controlNumberService.getNextNumber(
      'HR_OFFICIAL_BUSINESS',
      year,
      db,
    );

    const caseCode = `OB-${year}-${String(controlNumber).padStart(4, '0')}`;

    return {
      controlNumber,
      caseCode,
    };
  }

  async getMyOfficialBusinesses(
    user: RequestUser,
    dto: OfficialBusinessRequestPaginationDto,
  ) {
    const { search, status, sortBy, order, page, perPage } = dto;

    // Validate employee account
    // User/Employee Account check
    if (!user.employee_id) {
      throw new BadRequestException('Employee account not found');
    }

    const currentPage = Math.max(1, Number(page) || 1);
    const limit = Math.min(100, Math.max(1, Number(perPage) || 10));
    const skip = (currentPage - 1) * limit;

    // Sorting
    const allowSortFields = ['created_by'];

    const safeSortBy = allowSortFields.includes(sortBy) ? sortBy : 'created_at';

    const safeOrder = order === 'asc' ? 'asc' : 'desc';

    const whereCondition: Prisma.HrOfficialBusinessRequestWhereInput = {
      employee_id: user.employee_id,
      is_active: true,
    };

    // Filter by status
    if (
      status &&
      Object.values(OfficialBusinessStatus).includes(
        status as OfficialBusinessStatus,
      )
    ) {
      whereCondition.status = status as OfficialBusinessStatus;
    }

    if (search?.trim) {
      const terms = search.trim().split(/\s+/);

      whereCondition.AND = terms.map((term) => ({
        OR: [
          {
            employee: {
              person: {
                first_name: {
                  contains: term,
                  mode: 'insensitive',
                },
              },
            },
          },
          {
            employee: {
              person: {
                last_name: {
                  contains: term,
                  mode: 'insensitive',
                },
              },
            },
          },
        ],
      }));
    }

    const [total, myOfficialBusinesses] = await this.prisma.$transaction([
      this.prisma.hrOfficialBusinessRequest.count({
        where: whereCondition,
      }),
      this.prisma.hrOfficialBusinessRequest.findMany({
        where: whereCondition,
        include: {
          hr_ob_dates: true,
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
        skip,
        take: limit,
        orderBy: {
          [safeSortBy]: safeOrder,
        },
      }),
    ]);

    const officialBusinessIds = myOfficialBusinesses.map(
      (myOfficialBusinesses) => myOfficialBusinesses.id,
    );

    const workflowActions = officialBusinessIds.length
      ? await this.prisma.workflowAction.findMany({
          where: {
            actionable_type: WORKFLOW_ENTITY.OFFICIAL_BUSINESS_REQUEST,
            actionable_id: {
              in: officialBusinessIds,
            },
            action: {
              in: [
                WorkflowActionType.verification,
                WorkflowActionType.approval,
              ],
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
        })
      : [];

    // Format response
    const formattedOfficialBusinesses = myOfficialBusinesses.map(
      (myOfficialBusinesses) => {
        const verifier = workflowActions.find(
          (action) =>
            action.actionable_id === myOfficialBusinesses.id &&
            action.action === WorkflowActionType.verification,
        );

        const approver = workflowActions.find(
          (action) =>
            action.actionable_id === myOfficialBusinesses.id &&
            action.action === WorkflowActionType.approval,
        );

        return {
          ...myOfficialBusinesses,
          verifier: verifier?.acted_by_user ?? null,
          approver: approver?.acted_by_user ?? null,
        };
      },
    );

    return {
      status: 'success',
      message: 'My Official Business',
      count: total,
      page: currentPage,
      perPage: limit,
      myOfficialBusinesses: formattedOfficialBusinesses,
    };
  }

  async getMyOfficialBusiness(user: RequestUser, myOfficialBusinessId: string) {
    // User/Employee Account check
    if (!user.employee_id) {
      throw new BadRequestException('Employee account not found');
    }

    const existingOfficialBusiness =
      await this.prisma.hrOfficialBusinessRequest.findFirst({
        where: {
          id: myOfficialBusinessId,
          employee_id: user.employee_id,
          is_active: true,
        },
        include: {
          hr_ob_dates: true,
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
      });

    if (!existingOfficialBusiness) {
      throw new NotFoundException('Official Business does not exists');
    }

    const workflowActions = await this.prisma.workflowAction.findMany({
      where: {
        actionable_type: WORKFLOW_ENTITY.OFFICIAL_BUSINESS_REQUEST,
        actionable_id: existingOfficialBusiness.id,
        action: {
          in: [WorkflowActionType.verification, WorkflowActionType.approval],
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
    });

    const verifier = workflowActions.find(
      (a) => a.action === WorkflowActionType.verification,
    );

    const approver = workflowActions.find(
      (a) => a.action === WorkflowActionType.approval,
    );

    const officialBusiness = {
      ...existingOfficialBusiness,
      verifier: verifier?.acted_by_user ?? null,
      approver: approver?.acted_by_user ?? null,
    };

    return {
      status: 'success',
      message: 'My Official Business',
      myOfficialBusiness: officialBusiness,
    };
  }

  async createMyOfficialBusiness(
    user: RequestUser,
    dto: CreateMyOfficialBusinessWithDetailsDto,
  ) {
    const { my_official_business_request, my_official_business_dates } = dto;
    // User/Employee Account check
    const requestUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: {
        employee: { include: { person: true, position: true } },
        user_roles: true,
      },
    });
    if (!requestUser) {
      throw new BadRequestException('User does not exist.');
    }
    return this.prisma.$transaction(async (tx) => {
      const { controlNumber, caseCode } = await this.generate(tx);

      if (my_official_business_dates.length === 0) {
        throw new BadRequestException(
          'Official Business dates cannot be empty',
        );
      }

      const from = new Date(my_official_business_request.date_from);
      const to = new Date(my_official_business_request.date_to);

      const expectedDates: string[] = [];

      const current = new Date(from);

      while (current <= to) {
        expectedDates.push(current.toISOString().split('T')[0]);
        current.setDate(current.getDate() + 1);
      }

      const inputDates = my_official_business_dates.map(
        (d) => new Date(d.official_business_date).toISOString().split('T')[0],
      );

      if (expectedDates.length !== inputDates.length) {
        throw new BadRequestException(
          'Official Business date do not match the selected date range',
        );
      }

      const missingDates = expectedDates.filter((d) => !inputDates.includes(d));

      if (missingDates.length > 0) {
        throw new BadRequestException(
          `Missing official business dates: ${missingDates.join(', ')}`,
        );
      }

      const uniqueDates = new Set(
        my_official_business_dates.map((d) => d.official_business_date),
      );

      if (uniqueDates.size !== my_official_business_dates.length) {
        throw new BadRequestException(
          'Duplicate official business dates detected',
        );
      }

      const no_of_days = my_official_business_dates.reduce(
        (sum, d) => sum + (d.fraction ?? 1),
        0,
      );

      const conflict = await tx.hrOfficialBusinessDates.findFirst({
        where: {
          employee_id: requestUser.employee_id,
          ob_date: {
            in: my_official_business_dates.map(
              (d) => new Date(d.official_business_date),
            ),
          },
          hr_ob_request: {
            status: {
              notIn: [
                OfficialBusinessStatus.cancelled,
                OfficialBusinessStatus.rejected,
              ],
            },
          },
        },
      });

      if (conflict) {
        throw new BadRequestException(
          'Conflicting official business date exists (active request already exists)',
        );
      }

      const officialBusinessRequest = await tx.hrOfficialBusinessRequest.create(
        {
          data: {
            employee_id: requestUser.employee_id,
            control_number: controlNumber,
            ob_case_code: caseCode,
            date_from: new Date(my_official_business_request.date_from),
            date_to: new Date(my_official_business_request.date_to),
            no_of_days: no_of_days,
            status: OfficialBusinessStatus.draft,
            reason: my_official_business_request.reason,
            approver_id: my_official_business_request.approver_id,
            verifier_id: my_official_business_request.verifier_id,
            created_by: requestUser.id,
            hr_ob_dates: {
              create: my_official_business_dates.map((d) => ({
                ob_date: new Date(d.official_business_date),
                employee: {
                  connect: { id: requestUser.employee_id },
                },
                fraction: d.fraction ?? 1.0,
              })),
            },
          },
          include: {
            hr_ob_dates: true,
            employee: true,
          },
        },
      );

      // query users first
      const [verifierUser, approverUser, currentUser] = await Promise.all([
        tx.user.findUnique({
          where: {
            id: my_official_business_request.verifier_id,
          },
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
        }),

        tx.user.findUnique({
          where: {
            id: my_official_business_request.approver_id,
          },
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
        }),

        tx.user.findUnique({
          where: {
            id: user.id,
          },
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
        }),
      ]);

      // build names
      const verifierName = verifierUser
        ? [
            verifierUser.employee?.person?.first_name,
            verifierUser.employee?.person?.middle_name,
            verifierUser.employee?.person?.last_name,
          ]
            .filter(Boolean)
            .join(' ')
        : '';

      const approverName = approverUser
        ? [
            approverUser.employee?.person?.first_name,
            approverUser.employee?.person?.middle_name,
            approverUser.employee?.person?.last_name,
          ]
            .filter(Boolean)
            .join(' ')
        : '';

      const creatorName = currentUser
        ? [
            currentUser.employee?.person?.first_name,
            currentUser.employee?.person?.middle_name,
            currentUser.employee?.person?.last_name,
          ]
            .filter(Boolean)
            .join(' ')
        : '';

      // ADD WORKFLOW ACTION
      // If either verifier_id or approver_id is not empty it will create if its empty then it will not create
      await tx.workflowAction.createMany({
        data: [
          {
            actionable_type: WORKFLOW_ENTITY.LEAVE_REQUEST,
            actionable_id: officialBusinessRequest.id,
            action: WorkflowActionType.creation,
            acted_by: user.id,
            acted_at: new Date(),
            metadata: {
              title: 'Official Business Request created',
              message: 'You have created a new Official Business Request',
              user: creatorName,
              role: 'creator',
            },
          },

          ...(my_official_business_request.verifier_id
            ? [
                {
                  actionable_type: WORKFLOW_ENTITY.OFFICIAL_BUSINESS_REQUEST,
                  actionable_id: officialBusinessRequest.id,
                  action: WorkflowActionType.verification,
                  acted_by: officialBusinessRequest.verifier_id,
                  metadata: {
                    title: 'Verify Official Business Request',
                    message: 'You have a new Verify Request',
                    user: verifierName,
                    role: 'verifier',
                  },
                  acted_at: null,
                },
              ]
            : []),

          ...(my_official_business_request.approver_id
            ? [
                {
                  actionable_type: WORKFLOW_ENTITY.OFFICIAL_BUSINESS_REQUEST,
                  actionable_id: officialBusinessRequest.id,
                  action: WorkflowActionType.approval,
                  acted_by: officialBusinessRequest.approver_id,
                  metadata: {
                    title: 'Approve Official Business Request',
                    message: 'You have a new Approval Request',
                    user: approverName,
                    role: 'approver',
                  },
                  acted_at: null,
                },
              ]
            : []),
        ],
      });

      const userName = `${requestUser.employee.person.first_name} ${requestUser.employee.person.last_name}`;
      const userPosition = requestUser.employee.position.name;

      return {
        status: 'success',
        message: 'Official Business Request created',
        officialBusinessRequest,
        created_by: `${userName} - ${userPosition}`,
      };
    });
  }

  async updateMyOfficialBusiness() {}

  async submitMyOfficialBusiness() {}

  async cancelMyOfficialBusiness() {}
}
