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
import { ApiBody, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { UndertimeCasesService } from './undertime-cases.service';
import {
  ApiGetResponse,
  ApiPatchResponse,
  ApiPostResponse,
} from 'src/utils/helpers/swagger-response.helper';
import { OvertimeStatus } from '@prisma/client';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { UndertimeRequestsPaginationDto } from 'src/utils/dtos/worktime-cases-pagination.dto';
import {
  CreateUndertimeRequestDto,
  UpdateUndertimeRequestDto,
} from './dto/undertime-cases.dto';

@ApiTags('Human Resources - Time and Attendance Cases (Undertime Request')
@Controller({ path: 'hris', version: '2' })
export class UndertimeCasesController {
  constructor(private readonly undertimeCasesService: UndertimeCasesService) {}

  @Get('time-and-attendance-cases/undertimes')
  @ApiOperation({ summary: 'List of Undertime Requests' })
  @ApiGetResponse('List of Undertime Requests')
  @ApiQuery({
    name: 'show_by_status',
    required: false,
    isArray: true,
    enum: OvertimeStatus,
    style: 'form',
    explode: false,
  })
  getUndertimeRequests(
    @SessionUser() user: RequestUser,
    @Query() dto: UndertimeRequestsPaginationDto,
  ) {
    return this.undertimeCasesService.getUndertimeRequests(user, dto);
  }

  @Get('time-and-attendance-cases/undertimes/:undertimeRequestId')
  @ApiOperation({ summary: 'Get Undertime Request' })
  @ApiGetResponse('Here is the Undertime Request')
  getUndertimeRequest(
    @SessionUser() user: RequestUser,
    @Param('undertimeRequestId', ParseUUIDPipe) undertimeRequestId: string,
  ) {
    return this.undertimeCasesService.getUndertimeRequest(
      user,
      undertimeRequestId,
    );
  }

  @Post('time-and-attendance-cases/undertimes')
  @ApiBody({
    type: CreateUndertimeRequestDto,
    description: 'Payload to create Undertime Request',
  })
  @ApiOperation({ summary: 'Create undertime request' })
  @ApiPostResponse('Undertime request successfully created')
  createUndertimeRequest(
    @SessionUser() user: RequestUser,
    @Body() dto: CreateUndertimeRequestDto,
  ) {
    return this.undertimeCasesService.createUndertimeRequest(user, dto);
  }

  @Put('time-and-attendance-cases/undertimes/:undertimeRequestId')
  @ApiBody({
    type: UpdateUndertimeRequestDto,
    description: 'Payload to update Undertime Request',
  })
  @ApiOperation({ summary: 'Update undertime request' })
  @ApiPostResponse('Undertime Request updated successfully')
  updateUndertimeRequest(
    @SessionUser() user: RequestUser,
    @Body() dto: UpdateUndertimeRequestDto,
    @Param('undertimeRequestId', ParseUUIDPipe) undertimeRequestId: string,
  ) {
    return this.undertimeCasesService.updateUndertimeRequest(
      user,
      dto,
      undertimeRequestId,
    );
  }

  @Put('time-and-attendance-cases/undertimes/:undertimeRequestId/submit')
  @ApiOperation({ summary: 'Submit Undertime Request' })
  @ApiPatchResponse('Undertime Request submitted')
  // @Can({ action: ACTION_VERIFY, subject: OVERTIME_REQUEST })
  submitUndertimeRequest(
    @Param('undertimeRequestId', ParseUUIDPipe) undertimeRequestId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.undertimeCasesService.submitUndertimeRequest(
      undertimeRequestId,
      user,
    );
  }

  @Put('time-and-attendance-cases/undertimes/:undertimeRequestId/verify')
  @ApiOperation({ summary: 'Verify Undertime Request' })
  @ApiPatchResponse('Undertime Request verified')
  // @Can({ action: ACTION_VERIFY, subject: OVERTIME_REQUEST })
  verifyUndertimeRequest(
    @Param('undertimeRequestId', ParseUUIDPipe) undertimeRequestId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.undertimeCasesService.verifyUndertimeRequest(
      undertimeRequestId,
      user,
    );
  }

  @Put('time-and-attendance-cases/undertimes/:undertimeRequestId/approve')
  @ApiOperation({ summary: 'Approve Undertime Request' })
  @ApiPatchResponse('Undertime Request approved')
  // @Can({ action: ACTION_APPROVE, subject: OVERTIME_REQUEST })
  approveUndertimeRequest(
    @Param('undertimeRequestId', ParseUUIDPipe) undertimeRequestId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.undertimeCasesService.approveUndertimeRequest(
      undertimeRequestId,
      user,
    );
  }

  @Put('time-and-attendance-cases/undertimes/:undertimeRequestId/processed')
  @ApiOperation({ summary: 'Process Undertime Request' })
  @ApiPatchResponse('Undertime Request processed')
  // @Can({ action: ACTION_APPROVE, subject: OVERTIME_REQUEST })
  processUndertimeRequest(
    @Param('undertimeRequestId', ParseUUIDPipe) undertimeRequestId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.undertimeCasesService.processUndertimeRequest(
      undertimeRequestId,
      user,
    );
  }

  @Put('time-and-attendance-cases/undertimes/:undertimeRequestId/reject')
  @ApiOperation({ summary: 'Reject Undertime Request' })
  @ApiPatchResponse('Undertime Request rejected')
  // @Can({ action: ACTION_REJECT, subject: OVERTIME_REQUEST })
  rejectUndertimeRequest(
    @Param('undertimeRequestId', ParseUUIDPipe) undertimeRequestId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.undertimeCasesService.rejectUndertimeRequest(
      undertimeRequestId,
      user,
    );
  }

  @Put('time-and-attendance-cases/undertimes/:undertimeRequestId/cancel')
  @ApiOperation({ summary: 'Cancel Undertime Request' })
  @ApiPatchResponse('Undertime Request cancelled')
  // @Can({ action: ACTION_CANCEL, subject: OVERTIME_REQUEST })
  cancelUndertimeRequest(
    @Param('undertimeRequestId', ParseUUIDPipe) undertimeRequestId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.undertimeCasesService.cancelUndertimeRequest(
      undertimeRequestId,
      user,
    );
  }
}
