import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CreateUserLocationDto,
  UpdateUserLocationDto,
} from './dto/user-location.dto';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { PaginationDto } from 'src/utils/dtos/pagination.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class UserLocationService {
  constructor(private readonly prisma: PrismaService) {}

  // Helper for auth check
  private async assertAdminAccess(userId: string) {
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

    const allowedRoles = ['Administrator', 'Super Administrator'];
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

  //query all available user locations
  async getUserLocations(user: RequestUser, dto: PaginationDto) {
    const { search, sortBy, order, page, perPage } = dto;

    await this.assertAdminAccess(user.id);

    const skip = (page - 1) * perPage;

    const whereCondition: Prisma.UserLocationWhereInput = {
      is_active: true,
    };

    const stringFields = [
      'location_name',
      'address_line_1',
      'address_line_2',
      'city',
      'province',
      'country',
    ] as const;

    if (search) {
      //handle init and boolean search
      const orConditions: Prisma.UserLocationWhereInput[] = [];

      //string search
      orConditions.push(
        ...stringFields.map((field) => ({
          [field]: {
            contains: search,
            mode: 'insensitive',
          },
        })),
      );

      //boolean search
      // if ( search === 'true' || search === 'false' ) {
      //   orConditions.push({
      //     stat or isActive: search === 'true',
      //   })
      // }

      whereCondition.OR = orConditions;
    }

    const allowSortFields = [
      'id',
      'created_at',
      'updated_at',
      'location_name',
      'province',
      'city',
    ];

    const safeSortBy = allowSortFields.includes(sortBy) ? sortBy : 'created_at';

    const [total, userLocations] = await this.prisma.$transaction([
      this.prisma.userLocation.count({
        where: {
          ...whereCondition,
        },
      }),
      this.prisma.userLocation.findMany({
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
      message: 'Here are the list of User Locations.',
      count: total,
      page,
      perPage,
      // totalPages: Math.ceil( total / perPage ),
      userLocations,
    };
  }

  //query a user location
  async getUserLocation(userLocationId: string, user: RequestUser) {
    await this.assertAdminAccess(user.id);

    const user_location = await this.prisma.userLocation.findUnique({
      where: { id: userLocationId },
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

    if (!user_location) {
      throw new BadRequestException('User Location not found');
    }

    return {
      status: 'success',
      message: 'Here is the User Location.',
      user_location,
    };
  }

  //create a user location
  async createUserLocation(dto: CreateUserLocationDto, user: RequestUser) {
    const {
      location_name,
      address_line_1,
      address_line_2,
      city,
      province,
      country,
    } = dto;

    const requestUser = await this.assertAdminAccess(user.id);

    const existingUserLocation = await this.prisma.userLocation.findFirst({
      where: {
        location_name: dto.location_name,
      },
    });
    if (existingUserLocation) {
      throw new BadRequestException('User Location already exists!');
    }

    const userLocation = await this.prisma.userLocation.create({
      data: {
        location_name,
        address_line_1,
        address_line_2,
        city,
        province,
        country,
        created_by: user.id,
      },
    });

    const userName = `${requestUser.employee.person?.first_name} ${requestUser.employee.person?.last_name}`;
    const userPosition = requestUser.employee.position?.name;

    return {
      status: 'success',
      message: `${userLocation.location_name} User Location has been created successfully!`,
      userLocation,
      created_by_user: `${userName} - ${userPosition}`,
    };
  }

  async updateUserLocation(
    userLocationId: string,
    dto: UpdateUserLocationDto,
    user: RequestUser,
  ) {
    const requestUser = await this.assertAdminAccess(user.id);

    const existingUserLocation = await this.prisma.userLocation.findUnique({
      where: { id: userLocationId },
    });

    if (!existingUserLocation) {
      throw new NotFoundException('User location does not exist');
    }

    const updateUserLocation = await this.prisma.userLocation.update({
      where: { id: userLocationId },
      data: {
        location_name: dto.location_name ?? existingUserLocation.location_name,
        address_line_1:
          dto.address_line_1 ?? existingUserLocation.address_line_1,
        address_line_2:
          dto.address_line_2 ?? existingUserLocation.address_line_2,
        city: dto.city ?? existingUserLocation.city,
        province: dto.province ?? existingUserLocation.province,
        country: dto.country ?? existingUserLocation.country,
        is_active: dto.is_active ?? existingUserLocation.is_active,
        updated_by: user.id,
      },
    });

    const userName = `${requestUser.employee.person?.first_name} ${requestUser.employee.person?.last_name}`;
    const userPosition = requestUser.employee.position?.name;

    return {
      status: 'success',
      message: `${existingUserLocation.location_name} User Location has been updated successfully!`,
      updateUserLocation,
      updated_by: `${userName} - ${userPosition}`,
    };
  }
}
