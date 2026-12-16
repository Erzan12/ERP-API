import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { LeaveCreditService } from './leave-credit.service';
import {
  ApiGetResponse,
  ApiPatchResponse,
  ApiPostResponse,
} from 'src/utils/helpers/swagger-response.helper';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import {
  CreateLeaveCreditDto,
  UpdateLeaveCreditDto,
} from './dto/leave-credit.dto';

@ApiTags('Human Resources - Time and Attendance Cases (Leave Credit)')
@Controller({ path: 'hris', version: '2' })
export class LeaveCreditController {
  constructor(private readonly leaveCreditService: LeaveCreditService) {}

  @Get('time-and-attendance-cases/leave-credit')
  @ApiOperation({ summary: 'List of all Leave Credits' })
  @ApiGetResponse('List of Leave Credits')
  // @Can({ action: ACTION_READ, subject: L})
  getLeaveCredits(@SessionUser() user: RequestUser) {
    return this.leaveCreditService.getLeaveCredits(user);
  }

  @Get('time-and-attendance-cases/leave-credit/:leaveCreditId')
  @ApiOperation({ summary: 'Get a Leave Credit' })
  @ApiGetResponse('Here is the Leave Credit')
  getLeaveCredit(
    @Param('leaveCreditId', ParseUUIDPipe) leaveCreditId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.leaveCreditService.getLeaveCredit(leaveCreditId, user);
  }

  @Post('time-and-attendance-cases/leave-credit')
  @ApiOperation({ summary: 'Create Leave Credit' })
  @ApiPostResponse('Leave Credit successfully created')
  createLeaveCredit(
    @Body() dto: CreateLeaveCreditDto,
    @SessionUser() user: RequestUser,
  ) {
    return this.leaveCreditService.createLeaveCredit(dto, user);
  }

  // POST /hr/leave-credits/apply  { "year": 2027 } manual yearly increment
  @Post('time-and-attendance-cases/leave-credit/apply')
  @ApiOperation({
    summary: 'Manual apply of leave credits to employees annually',
  })
  @ApiPostResponse('Leave Credits applied to employees')
  applyToAll(@Body('year') year: number) {
    return this.leaveCreditService.applyCreditsForYear(
      year ?? new Date().getFullYear(),
    );
  }

  // PUT /hr/leave-credits/apply/:employeeId  { "year": 2027 }
  @Put('time-and-attendance-cases/leave-credit/apply/:employeeId')
  @ApiOperation({ summary: 'Apply leave credits to a single employee' })
  @ApiPostResponse('Leave Credits applied to an employee')
  applyToEmployee(
    @Param('employeeId', ParseUUIDPipe) employeeId: string,
    @Body('year') year: number,
  ) {
    return this.leaveCreditService.applyCreditsForEmployee(
      employeeId,
      year ?? new Date().getFullYear(),
    );
  }

  @Put('time-and-attendance-cases/leave-credit/:leaveCreditId')
  @ApiOperation({ summary: 'Update Leave Credit' })
  @ApiPatchResponse('Leave Credit successfully updated')
  updateLeaveCredit(
    @Param('leaveCreditId', ParseUUIDPipe) leaveCreditId: string,
    @SessionUser() user: RequestUser,
    @Body() dto: UpdateLeaveCreditDto,
  ) {
    return this.leaveCreditService.updateLeaveCredit(leaveCreditId, user, dto);
  }

  @Delete('time-and-attendance-cases/leave-credit/:leaveCreditId')
  @ApiOperation({ summary: 'Delete a Leave Credit' })
  deleteLeaveCredit(
    @Param('leaveCreditId', ParseUUIDPipe) leaveCreditId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.leaveCreditService.deleteLeaveCredit(leaveCreditId, user);
  }
}
