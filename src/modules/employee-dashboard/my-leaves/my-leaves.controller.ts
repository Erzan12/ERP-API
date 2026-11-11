import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { MyLeavesService } from './my-leaves.service';
import { ApiTags } from '@nestjs/swagger';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import {
  CreateMyLeaveRequestWithDetailsDto,
  UpdateMyLeaveRequestWithDetailsDto,
} from './dto/my-leaves.dto';
import { LeaveRequestPaginationDto } from 'src/utils/dtos/leave-request-pagination.dto';

@ApiTags('Employee Dashboard - My Leaves')
@Controller({ path: 'employee-dashboard', version: '2' })
export class MyLeavesController {
  constructor(private readonly myLeaveService: MyLeavesService) {}

  @Get('my-leaves')
  getMyLeaves(
    @SessionUser() user: RequestUser,
    @Query() dto: LeaveRequestPaginationDto,
  ) {
    return this.myLeaveService.getMyLeaves(user, dto);
  }

  @Get('my-leaves/:myLeaveId')
  getMyLeave(
    @SessionUser() user: RequestUser,
    @Param('myLeaveId', ParseUUIDPipe) myLeaveId: string,
  ) {
    return this.myLeaveService.getMyLeave(user, myLeaveId);
  }

  @Post('my-leaves')
  createMyLeave(
    @SessionUser() user: RequestUser,
    @Body() dto: CreateMyLeaveRequestWithDetailsDto,
  ) {
    return this.myLeaveService.createMyLeave(user, dto);
  }

  @Put('my-leaves/:myLeaveId')
  updateMyLeave(
    @SessionUser() user: RequestUser,
    @Param('myLeaveId', ParseUUIDPipe) myLeaveId: string,
    @Body() dto: UpdateMyLeaveRequestWithDetailsDto,
  ) {
    return this.myLeaveService.updateMyLeave(user, myLeaveId, dto);
  }
}
