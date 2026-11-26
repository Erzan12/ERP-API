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
import { LeaveCasesService } from './leave-cases.service';
import { ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiGetResponse,
  ApiPatchResponse,
  ApiPostResponse,
} from 'src/utils/helpers/swagger-response.helper';
import { Can } from 'src/utils/decorators/can.decorator';
import {
  ACTION_CREATE,
  ACTION_PROCESS,
  ACTION_READ,
  ACTION_REJECT,
  ACTION_SUBMIT,
  ACTION_UPDATE,
  LEAVE_REQUEST,
} from 'src/utils/constants/ability.constants';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import {
  CreateLeaveRequestWithDetailsDto,
  UpdateBasicLeaveRequestDetailsDto,
  UpdateLeaveRequestWithDetailsDto,
} from './dto/leave-case.dto';
import { LeaveRequestWithMultiStatusPaginationDto } from 'src/utils/dtos/leave-request-pagination.dto';

@ApiTags('Human Resources - Time and Attendance Cases (Leave Cases)')
@Controller({ path: 'hris', version: '2' })
export class LeaveCasesController {
  constructor(private readonly leaveCasesService: LeaveCasesService) {}

  @Get('time-and-attendance-cases/leaves')
  @ApiOperation({ summary: 'List of all Leave Request' })
  @ApiGetResponse('List of Leave Request')
  @Can({ action: ACTION_READ, subject: LEAVE_REQUEST })
  getLeaveRequest(
    @SessionUser() user: RequestUser,
    @Query() dto: LeaveRequestWithMultiStatusPaginationDto,
  ) {
    return this.leaveCasesService.getLeaveCases(user, dto);
  }

  @Get('time-and-attendance-cases/leaves/status-count')
  @ApiOperation({ summary: 'List of all Leave Request status' })
  @ApiGetResponse('List of all Leave Request status')
  @Can({ action: ACTION_READ, subject: LEAVE_REQUEST })
  getStatusCountActive(@SessionUser() user: RequestUser) {
    return this.leaveCasesService.statusCount(user);
  }

  @Get('time-and-attendance-cases/leaves/:hrLeaveRequestId')
  @ApiOperation({ summary: 'Get a single Leave Request' })
  @ApiGetResponse('Here is the Leave Request')
  @Can({ action: ACTION_READ, subject: LEAVE_REQUEST })
  getLeaveRequests(
    @SessionUser() user: RequestUser,
    @Param('hrLeaveRequestId', ParseUUIDPipe) hrLeaveRequestId: string,
  ) {
    return this.leaveCasesService.getLeaveCase(hrLeaveRequestId, user);
  }

  @Post('time-and-attendance-cases/leave')
  @ApiBody({
    type: CreateLeaveRequestWithDetailsDto,
    description: 'Payload to create Leave Request',
  })
  @ApiOperation({ summary: 'Create Leave Request' })
  @ApiPostResponse('Leave Request successfully created')
  @Can({ action: ACTION_CREATE, subject: LEAVE_REQUEST })
  createLeaveRequest(
    @Body() dto: CreateLeaveRequestWithDetailsDto,
    @SessionUser() user: RequestUser,
  ) {
    return this.leaveCasesService.createLeaveCase(user, dto);
  }

  @Put('time-and-attendance-cases/leave/:hrLeaveRequestId')
  @ApiBody({
    type: UpdateLeaveRequestWithDetailsDto,
    description: 'Payload to update leave request/case',
  })
  @ApiOperation({ summary: 'Update a current leave request/case' })
  @ApiPatchResponse('Leave Request updated successfully')
  @Can({ action: ACTION_UPDATE, subject: LEAVE_REQUEST })
  updateLeaveRequest(
    @Param('hrLeaveRequestId', ParseUUIDPipe) hrLeaveRequestId: string,
    @Body() dto: UpdateLeaveRequestWithDetailsDto,
    @SessionUser() user: RequestUser,
  ) {
    return this.leaveCasesService.updateLeaveCase(user, hrLeaveRequestId, dto);
  }

  @Put('time-and-attendace-cases/leave/:hrLeaveRequestId/details')
  @ApiBody({
    type: UpdateBasicLeaveRequestDetailsDto,
    description: 'Payload to update basic leave details',
  })
  @ApiOperation({ summary: 'Update Leave request details.' })
  @Can({ action: ACTION_UPDATE, subject: LEAVE_REQUEST })
  addLeaveDates(
    @Param('hrLeaveRequestId', ParseUUIDPipe) hrLeaveRequestId: string,
    @Body() dto: UpdateBasicLeaveRequestDetailsDto,
    @SessionUser() user: RequestUser,
  ) {
    return this.leaveCasesService.updateBasicLeaveDetails(
      user,
      hrLeaveRequestId,
      dto,
    );
  }

  // @Put('time-and-attendace-cases/leave/:hrLeaveRequestId/add-leave-dates')
  // @ApiBody({
  //   type: AddLeaveDatesWithDetailsDto,
  //   description: 'Payload to add Leave Dates',
  // })
  // @ApiOperation({ summary: 'Update/Add Leave dates.' })
  // @Can({ action: ACTION_UPDATE, subject: LEAVE_REQUEST })
  // addLeaveDates(
  //   @Param('hrLeaveRequestId', ParseUUIDPipe) hrLeaveRequestId: string,
  //   @Body() dto: AddLeaveDatesWithDetailsDto,
  //   @SessionUser() user: RequestUser,
  // ) {
  //   return this.leaveCasesService.addLeaveDates(hrLeaveRequestId, user, dto);
  // }

  // LEAVE REQUEST WORKFLOW STATUS
  @Put('time-and-attendance-cases/leave/:hrLeaveRequestId/submit')
  @ApiOperation({ summary: 'Submit Leave Request' })
  @ApiPatchResponse('Leave Request submitted')
  @Can({ action: ACTION_SUBMIT, subject: LEAVE_REQUEST })
  submitLeave(
    @Param('hrLeaveRequestId', ParseUUIDPipe) hrLeaveRequestId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.leaveCasesService.submitLeave(hrLeaveRequestId, user);
  }

  // @Put('time-and-attendance-cases/leave/:hrLeaveRequestId/verify')
  // @ApiOperation({ summary: 'Verify Leave Request' })
  // @ApiPatchResponse('Leave Request verified')
  // @Can({ action: ACTION_VERIFY, subject: LEAVE_REQUEST })
  // verifyLeave(
  //   @Param('hrLeaveRequestId', ParseUUIDPipe) hrLeaveRequestId: string,
  //   @SessionUser() user: RequestUser,
  // ) {
  //   return this.leaveCasesService.verifyLeave(hrLeaveRequestId, user);
  // }

  // @Put('time-and-attendance-cases/leave/:hrLeaveRequestId/approve')
  // @ApiOperation({ summary: 'Approve Leave Request' })
  // @ApiPatchResponse('Leave Request approved')
  // @Can({ action: ACTION_APPROVE, subject: LEAVE_REQUEST })
  // approveLeave(
  //   @Param('hrLeaveRequestId', ParseUUIDPipe) hrLeaveRequestId: string,
  //   @SessionUser() user: RequestUser,
  // ) {
  //   return this.leaveCasesService.approveLeave(hrLeaveRequestId, user);
  // }

  @Put('time-and-attendance-cases/leave/:hrLeaveRequestId/process')
  @ApiOperation({ summary: 'Process Leave Request' })
  @ApiPatchResponse('Leave Request processed')
  @Can({ action: ACTION_PROCESS, subject: LEAVE_REQUEST })
  processLeave(
    @Param('hrLeaveRequestId', ParseUUIDPipe) hrLeaveRequestId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.leaveCasesService.processLeave(hrLeaveRequestId, user);
  }

  @Put('time-and-attendance-cases/leave/:hrLeaveRequestId/reject')
  @ApiOperation({ summary: 'Reject Leave Request' })
  @ApiPatchResponse('Leave Request rejected')
  @Can({ action: ACTION_REJECT, subject: LEAVE_REQUEST })
  rejectLeave(
    @Param('hrLeaveRequestId', ParseUUIDPipe) hrLeaveRequestId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.leaveCasesService.rejectLeave(hrLeaveRequestId, user);
  }

  // @Put('time-and-attendance-cases/leave/:hrLeaveRequestId/cancel')
  // @ApiOperation({ summary: 'Cancel Leave Request' })
  // @ApiPatchResponse('Leave Request cancelled')
  // @Can({ action: ACTION_CANCEL, subject: LEAVE_REQUEST })
  // cancelLeave(
  //   @Param('hrLeaveRequestId', ParseUUIDPipe) hrLeaveRequestId: string,
  //   @SessionUser() user: RequestUser,
  // ) {
  //   return this.leaveCasesService.cancelLeave(hrLeaveRequestId, user);
  // }
}
