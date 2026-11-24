import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/config/prisma/prisma.service';

@Injectable()
export class MyOfficialBusinessService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyOfficialBusinesses() {}

  async getMyOfficialBusiness() {}

  async createMyOfficialBusiness(
    // user: RequestUser,
    // dto: CreateMyOfficialBusinessWithDetailsDto,
  ) {
    // const { my_official_business_request, my_official_business_dates } = dto;
    // // User/Employee Account check
    // const requestUser = await this.prisma.user.findUnique({
    //   where: { id: user.id },
    //   include: {
    //     employee: { include: { person: true, position: true } },
    //     user_roles: true,
    //   },
    // });
    // if (!requestUser) {
    //   throw new BadRequestException('User does not exist.');
    // }
    // return this.prisma.$transaction(async (tx) => {});
  }

  async updateMyOfficialBusiness() {}

  async submitMyOfficialBusiness() {}

  async cancelMyOfficialBusiness() {}
}
