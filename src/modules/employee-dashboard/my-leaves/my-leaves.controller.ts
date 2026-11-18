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
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import {
  CreateMyLeaveRequestWithDetailsDto,
  UpdateMyLeaveRequestWithDetailsDto,
} from './dto/my-leaves.dto';
import { LeaveRequestPaginationDto } from 'src/utils/dtos/leave-request-pagination.dto';
import { ApiGetResponse, ApiPatchResponse, ApiPostResponse } from 'src/utils/helpers/swagger-response.helper';
import { Can } from 'src/utils/decorators/can.decorator';

@ApiTags('Employee Dashboard - My Leaves')
@Controller({ path: 'employee-dashboard', version: '2' })
export class MyLeavesController {
  constructor(private readonly myLeaveService: MyLeavesService) {}

  @Get('my-leaves')
  @ApiOperation({ summary: 'Get Leave Request list' })
  @ApiGetResponse('Here is the list of Leave Request')
  getMyLeaves(
    @SessionUser() user: RequestUser,
    @Query() dto: LeaveRequestPaginationDto,
  ) {
    return this.myLeaveService.getMyLeaves(user, dto);
  }

  @Get('my-leaves/:myLeaveId')
  @ApiOperation({ summary: 'Get Leave Request' })
  @ApiGetResponse('Here is the Leave Request')
  getMyLeave(
    @SessionUser() user: RequestUser,
    @Param('myLeaveId', ParseUUIDPipe) myLeaveId: string,
  ) {
    return this.myLeaveService.getMyLeave(user, myLeaveId);
  }

  @Post('my-leaves')
  @ApiOperation({ summary: 'Create Leave Request' })
  @ApiPostResponse('Leave Request created')
  createMyLeave(
    @SessionUser() user: RequestUser,
    @Body() dto: CreateMyLeaveRequestWithDetailsDto,
  ) {
    return this.myLeaveService.createMyLeave(user, dto);
  }

  @Put('my-leaves/:myLeaveId')
  @ApiOperation({ summary: 'Update Leave request' })
  @ApiPatchResponse('Leave Request updated')
  updateMyLeave(
    @SessionUser() user: RequestUser,
    @Param('myLeaveId', ParseUUIDPipe) myLeaveId: string,
    @Body() dto: UpdateMyLeaveRequestWithDetailsDto,
  ) {
    return this.myLeaveService.updateMyLeave(user, myLeaveId, dto);
  }

  @Put('time-and-attendance-cases/leave/:myLeaveId/submit')
  @ApiOperation({ summary: 'Submit Leave Request' })
  @ApiPatchResponse('Leave Request submitted')
  // @Can({ action: ACTION_SUBMIT, subject: LEAVE_REQUEST })
  submitLeave(
    @Param('myLeaveId', ParseUUIDPipe) myLeaveId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.myLeaveService.submitLeave(myLeaveId, user);
  }

  @Put('time-and-attendance-cases/leave/:myLeaveId/cancel')
  @ApiOperation({ summary: 'Cancel Leave Request' })
  @ApiPatchResponse('Leave Request cancelled')
  // @Can({ action: ACTION_CANCEL, subject: LEAVE_REQUEST })
  cancelLeave(
    @Param('myLeaveId', ParseUUIDPipe) myLeaveId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.myLeaveService.cancelLeave(myLeaveId, user);
  }
}
