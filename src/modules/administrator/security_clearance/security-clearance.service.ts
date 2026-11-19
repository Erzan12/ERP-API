import {
  Injectable,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { UpdateSecurityClearanceDto } from './dto/update-security-clearance.dto';
import { RequestUser } from 'src/utils/types/request-user.interface';

@Injectable()
export class SecurityClearanceService {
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

  async updateUserClearance(
    userId: string,
    user: RequestUser,
    dto: UpdateSecurityClearanceDto,
  ) {
    await this.assertAdminAccess(user.id);

    // validate admin authority
    if (user.security_clearance_level < 7) {
      throw new ForbiddenException(
        'Only administrators with security clearance level 9 can modify clearance levels.',
      );
    }

    if (user.security_clearance_level === dto.new_level) {
      throw new BadRequestException(
        `User already has security clearance level ${dto.new_level}.`,
      );
    }

    // apply the update
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        security_clearance_level: dto.new_level,
      },
      include: {
        person: true,
      },
    });

    return {
      status: 'success',
      message: `Security clearance updated to level ${dto.new_level}, for user ${updated.person.first_name} ${updated.person.last_name}`,
      user: {
        id: updated.id,
        email: updated.email,
        security_clearance_level: updated.security_clearance_level,
      },
    };
  }
}
