import { Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { JwtStrategy } from 'src/middleware/jwt/jwt.strategy';
import { JwtService } from '@nestjs/jwt';
import { AuditService } from 'src/modules/administrator/audit/audit.service';
import { ManagerLeaveRequestService } from './manager-leave-request/manager-leave-request.service';
import { ManagerLeaveRequestController } from './manager-leave-request/manager-leave-request.controller';
import { ManagerOvertimeRequestController } from './manager-overtime-request/manager-overtime-request.controller';
import { ManagerOvertimeRequestService } from './manager-overtime-request/manager-overtime-request.service';
import { ManagerExtendedLeaveRequestController } from './manager-extended-leave-request/manager-extended-leave-request.controller';
import { ManagerExtendedLeaveRequestService } from './manager-extended-leave-request/manager-extended-leave-request.service';
import { ManagerUndertimeRequestController } from './manager-undertime-request/manager-undertime-request.controller';
import { ManagerUndertimeRequestService } from './manager-undertime-request/manager-undertime-request.service';
import { ManagerOfficialBusinessRequestService } from './manager-official-business-request/manager-official-business-request.service';
import { ManagerOfficialBusinessRequestController } from './manager-official-business-request/manager-official-business-request.controller';

@Module({
  imports: [AuthModule],
  controllers: [
    ManagerLeaveRequestController,
    ManagerOvertimeRequestController,
    ManagerExtendedLeaveRequestController,
    ManagerUndertimeRequestController,
    ManagerOfficialBusinessRequestController,
  ],
  providers: [
    PrismaService,
    JwtStrategy,
    JwtService,
    AuditService,
    ManagerLeaveRequestService,
    ManagerOvertimeRequestService,
    ManagerExtendedLeaveRequestService,
    ManagerUndertimeRequestService,
    ManagerOfficialBusinessRequestService,
  ],
  exports: [],
})
export class InboxModule {}
