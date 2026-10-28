import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { RequestUser } from 'src/utils/types/request-user.interface';
import {
  CreateSalaryGradeDto,
  UpdateSalaryGradeDto,
} from './dto/salary-grade.dto';
import { PaginationDto } from 'src/utils/dtos/pagination.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class SalaryGradeService {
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

  async getSalaryGrade(salaryGradeId: string, user: RequestUser) {
    await this.assertHrAccess(user.id);

    const salaryGrade = await this.prisma.salaryGrade.findUnique({
      where: { id: salaryGradeId, is_active: true },
    });

    if (!salaryGrade) {
      throw new NotFoundException('Salary Grade does not exist!');
    }

    return {
      status: 'success',
      message: 'Here is the Salary Grade',
      salaryGrade,
    };
  }

  async getSalaryGrades(user: RequestUser, dto: PaginationDto) {
    const { search, sortBy, order, page, perPage } = dto;

    await this.assertHrAccess(user.id);

    const skip = (page - 1) * perPage;

    const whereCondition: Prisma.SalaryGradeWhereInput = {
      is_active: true,
    };

    const whereConditions: Prisma.SalaryGradeWhereInput = {};

    if (search) {
      const terms = search.split(' ');

      whereConditions.OR = terms.flatMap((term) => [
        {
          grade: { contains: term, mode: 'insensitive' },
        },
      ]);
    }

    const allowSortFields = ['created_by'];

    const safeSortBy = allowSortFields.includes(sortBy) ? sortBy : 'created_at';

    const [total, salaryGrades] = await this.prisma.$transaction([
      this.prisma.salaryGrade.count({
        where: {
          ...whereCondition,
          ...whereConditions,
        },
      }),
      this.prisma.salaryGrade.findMany({
        where: {
          ...whereCondition,
          ...whereConditions,
        },
        skip,
        take: perPage,
        orderBy: {
          [safeSortBy]: order,
        },
      }),
    ]);

    // const salaryGrades = await this.prisma.salaryGrade.findMany({
    //   where: { is_active: true },
    // });

    if (salaryGrades.length === 0) {
      throw new NotFoundException('No salary grades found!');
    }

    return {
      status: 'success',
      message: 'List of Salary Grades',
      count: total,
      page,
      perPage,
      salaryGrades,
    };
  }

  async createSalaryGrade(user: RequestUser, dto: CreateSalaryGradeDto) {
    const { grade, rate, level, is_confidential } = dto;

    const requestUser = await this.assertHrAccess(user.id);

    const existingGrade = await this.prisma.salaryGrade.findFirst({
      where: { grade: dto.grade },
    });

    if (existingGrade) {
      throw new ConflictException('Salary Grade already exist!');
    }

    const salaryGrade = await this.prisma.salaryGrade.create({
      data: {
        grade,
        rate,
        level,
        is_confidential,
        created_by: user.id,
      },
    });

    const userName = `${requestUser.employee.person?.first_name} ${requestUser.employee.person?.last_name}`;
    const userPosition = requestUser.employee.position?.name;

    return {
      status: 'success',
      message: 'Salary Grade added successfully',
      salaryGrade,
      created_by: `${userName} - ${userPosition}`,
    };
  }

  async updateSalaryGrade(
    salaryGradeId: string,
    user: RequestUser,
    dto: UpdateSalaryGradeDto,
  ) {
    const { grade, rate, level, is_confidential, is_active } = dto;

    const requestUser = await this.assertHrAccess(user.id);

    const existingSalaryGrade = await this.prisma.salaryGrade.findUnique({
      where: { id: salaryGradeId },
    });

    if (!existingSalaryGrade || existingSalaryGrade.is_active === false) {
      throw new BadRequestException(
        'Salary Grade does not exists or is inactive.',
      );
    }

    const salaryGrade = await this.prisma.salaryGrade.update({
      where: { id: salaryGradeId },
      data: {
        grade: grade ?? existingSalaryGrade.grade,
        rate: rate ?? existingSalaryGrade.rate,
        level: level ?? existingSalaryGrade.level,
        is_confidential: is_confidential ?? existingSalaryGrade.is_confidential,
        is_active: is_active ?? existingSalaryGrade.is_active,
        updated_by: user.id,
      },
    });

    if (!salaryGrade) {
      throw new NotFoundException('Salary Grade does not exist');
    }

    const userName = `${requestUser.employee.person?.first_name} ${requestUser.employee.person?.last_name}`;
    const userPosition = requestUser.employee.position?.name;

    return {
      status: 'success',
      message: 'Salary Grade updated successfully',
      salaryGrade,
      updated_by: `${userName} - ${userPosition}`,
    };
  }
}
