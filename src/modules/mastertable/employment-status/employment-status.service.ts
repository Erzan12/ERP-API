import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CreateEmployeeStatusDto,
  UpdateEmployeeStatusDto,
} from './dto/employee-status.dto';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { PaginationDto } from 'src/utils/dtos/pagination.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class EmploymentStatusService {
  constructor(private prisma: PrismaService) {}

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

  //get all employee_status
  async getEmployeeStats(user: RequestUser, dto: PaginationDto) {
    const { search, sortBy, order, page, perPage } = dto;

    await this.assertHrAccess(user.id);

    //pagination area
    const skip = (page - 1) * perPage;

    const whereCondition: Prisma.EmploymentStatusWhereInput = {};

    const stringFields = ['label', 'code'] as const;

    if (search) {
      const orConditions: Prisma.EmploymentStatusWhereInput[] = [];

      orConditions.push(
        ...stringFields.map((field) => ({
          [field]: {
            contains: search,
            mode: 'insensitive',
          },
        })),
      );

      whereCondition.OR = orConditions;
    }

    const allowSortFields = ['id', 'created_at', 'updated_at', 'code', 'label'];
    // if (!allowSortFields.includes(sortBy)) {
    //   sortBy;
    // }
    const safeSortBy = allowSortFields.includes(sortBy) ? sortBy : 'created_at';

    const [total, employmentStatus] = await this.prisma.$transaction([
      this.prisma.employmentStatus.count({
        where: {
          ...whereCondition,
        },
      }),
      this.prisma.employmentStatus.findMany({
        where: {
          ...whereCondition,
        },
        include: {
          createdBy: {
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
          updatedBy: {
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
        skip,
        take: perPage,
        orderBy: {
          [safeSortBy]: order,
        },
      }),
    ]);

    return {
      status: 'success',
      message: 'Here are the list of Employment Status',
      count: total,
      page,
      perPage,
      employmentStatus,
    };
  }

  //get a single employee_status
  async getEmployeeStat(employeeStatusId: string, user: RequestUser) {
    await this.assertHrAccess(user.id);

    const employeeStat = await this.prisma.employmentStatus.findUnique({
      where: { id: employeeStatusId },
      include: {
        createdBy: {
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
        updatedBy: {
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

    if (!employeeStat) {
      throw new BadRequestException('Employee status not found.');
    }

    return {
      status: 'success',
      message: 'Here is the Employee Status',
      employeeStat,
    };
  }

  async createEmployeeStatus(
    empStatusDto: CreateEmployeeStatusDto,
    user: RequestUser,
  ) {
    const requestUser = await this.assertHrAccess(user.id);

    const existingEmpStat = await this.prisma.employmentStatus.findUnique({
      where: { code: empStatusDto.code },
    });

    if (existingEmpStat) {
      throw new BadRequestException('Employee Status already exist');
    }

    const employeeStatus = await this.prisma.employmentStatus.create({
      data: {
        code: empStatusDto.code,
        label: empStatusDto.label,
        created_by: user.id,
      },
    });

    const userName = `${requestUser.employee.person?.first_name} ${requestUser.employee.person?.last_name}`;
    const userPosition = requestUser.employee.position?.name;

    return {
      status: 'success',
      mesage: 'Employment Status created successfully',
      employeeStatus,
      created_by_user: `${userName} - ${userPosition}`,
    };
  }

  async updateEmployeeStatus(
    employeeStatusId: string,
    updateEmployeeStatusDto: UpdateEmployeeStatusDto,
    user: RequestUser,
  ) {
    const requestUser = await this.assertHrAccess(user.id);
    
    const employment_status = await this.prisma.employmentStatus.findUnique({
      where: { id: employeeStatusId },
    });

    if (!employment_status) {
      throw new BadRequestException('Employee status does not exist.');
    }

    const updatedEmployeeStatus = await this.prisma.employmentStatus.update({
      where: { id: employeeStatusId },
      data: {
        code: updateEmployeeStatusDto.code ?? undefined,
        label: updateEmployeeStatusDto.label ?? undefined,
        updatedBy: {
          connect: { id: user.id },
        },
      },
    });

    const userName = `${requestUser.employee.person?.first_name} ${requestUser.employee.person?.last_name}`;
    const userPosition = requestUser.employee.position?.name;

    return {
      status: 'success',
      message: 'Employment Status updated successfully.',
      updatedEmployeeStatus,
      updated_by_user: `${userName} - ${userPosition}`,
    };
  }
}
