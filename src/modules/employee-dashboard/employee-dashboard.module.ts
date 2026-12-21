import { Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { PerformanceEvaluationService } from './performance-evaluations/performance_evaluations.service';
import { PerformanceEvaluationController } from './performance-evaluations/performance_evaluations.controller';
import { EmployeeReportService } from './employee-report/employee-report.service';
import { EmployeeReportController } from './employee-report/employee-report.controller';
import { MyLeavesController } from './my-leaves/my-leaves.controller';
import { MyLeavesService } from './my-leaves/my-leaves.service';
import { ControlNumberService } from 'src/jobs/control-number/control-number.service';
import { MyOvertimesController } from './my-overtimes/my-overtimes.controller';
import { MyOvertimesService } from './my-overtimes/my-overtimes.service';
import { UndertimeCasesService } from '../hris/time-and-attendance-cases/undertime-cases/undertime-cases.service';
import { OvertimeCasesService } from '../hris/time-and-attendance-cases/overtime-cases/overtime-cases.service';
import { MyExtendedLeavesController } from './my-extended-leaves/my-extended-leaves.controller';
import { MyExtendedLeavesService } from './my-extended-leaves/my-extended-leaves.service';
import { MyUndertimesController } from './my-undertimes/my-undertimes.controller';
import { MyUndertimesService } from './my-undertimes/my-undertimes.service';
import { MyOfficialBusinessController } from './my-official-business/my-official-business.controller';
import { MyOfficialBusinessService } from './my-official-business/my-official-business.service';

@Module({
  imports: [AuthModule],
  providers: [
    PrismaService,
    MyLeavesService,
    PerformanceEvaluationService,
    EmployeeReportService,
    ControlNumberService,
    MyOvertimesService,
    UndertimeCasesService,
    OvertimeCasesService,
    MyExtendedLeavesService,
    MyUndertimesService,
    MyOfficialBusinessService,
  ],
  controllers: [
    MyLeavesController,
    MyExtendedLeavesController,
    MyOfficialBusinessController,
    MyOvertimesController,
    MyUndertimesController,
    PerformanceEvaluationController,
    EmployeeReportController,
  ],
})
export class EmployeeDashboardModule {}
