import { Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { JwtStrategy } from 'src/middleware/jwt/jwt.strategy';
import { JwtService } from '@nestjs/jwt';
import { AuditService } from 'src/modules/administrator/audit/audit.service';
import { ManagerLeaveRequestService } from './manager-leave-request/manager-leave-request.service';
import { ManagerLeaveRequestController } from './manager-leave-request/manager-leave-request.controller';

@Module({
    imports: [AuthModule],
    controllers: [ManagerLeaveRequestController],
    providers: [
        PrismaService,  
        JwtStrategy,
        JwtService,
        AuditService,
        ManagerLeaveRequestService,
    ],
    exports: [],
})
export class InboxModule {}
