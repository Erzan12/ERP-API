import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { EmployeeActionsService } from './employee-actions.service';
import { ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiGetResponse,
  ApiPatchResponse,
  ApiPostResponse,
} from 'src/utils/helpers/swagger-response.helper';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import {
  CreateEmployeeActionsDto,
  UpdateEmployeeActionsDto,
} from './dto/employee-actions.dto';

@ApiTags('Human Resources - Employee Actions (Recommendations)')
@Controller({ path: 'hris', version: '2' })
export class EmployeeActionsController {
  constructor(private readonly employeeActionService: EmployeeActionsService) {}

  @Get('time-and-attendance-cases/employee-actions')
  @ApiOperation({ summary: 'List of all Employee Actions' })
  @ApiGetResponse('List of Employee Actions')
  getActionRequest(@SessionUser() user: RequestUser) {
    return this.employeeActionService.getEmployeeActions(user);
  }

  @Get('time-and-attendance-cases/employee-actions/:employeeActionId')
  @ApiOperation({ summary: 'Get a single Employee Action' })
  @ApiPostResponse('Get a Employee Action')
  getEmployeeAction(
    @SessionUser() user: RequestUser,
    @Param('employeeActionId', ParseUUIDPipe) employeeActionId: string,
  ) {
    return this.employeeActionService.getEmployeeAction(employeeActionId, user);
  }

  @Post('time-and-attendance-cases/employee-actions')
  @ApiOperation({ summary: 'Create Employee Action' })
  @ApiPostResponse('Action Request successfully created')
  createActionRequest(
    @Body() dto: CreateEmployeeActionsDto,
    @SessionUser() user: RequestUser,
  ) {
    return this.employeeActionService.createEmployeeAction(dto, user);
  }

  @Put('time-and-attendance-cases/employee-actions/:employeeActionId')
  @ApiBody({
    type: UpdateEmployeeActionsDto,
    description: 'Payload to update Employee Actions',
  })
  @ApiOperation({ summary: 'Update a current Employee Action' })
  @ApiPatchResponse('Employee Actions updated successfullly')
  // @Can({ action: ACTION_UPDATE, subject})
  updateEmployeeAction(
    @Param('employeeActionId', ParseUUIDPipe) employeeActionId: string,
    @SessionUser() user: RequestUser,
    @Body() dto: UpdateEmployeeActionsDto,
  ) {
    return this.employeeActionService.updateEmployeeAction(
      employeeActionId,
      dto,
      user,
    );
  }

  // EMPLOYEE ACTION WORKFLOW STATUS
  @Put('time-and-attendance-cases/employee-actions/:employeeActionId/submit')
  @ApiOperation({ summary: 'Submit Employee Action' })
  @ApiPatchResponse('Employee Action submitted')
  submitEmployeeAction(
    @Param('employeeActionId', ParseUUIDPipe) employeeActionId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.employeeActionService.submitEmployeeAction(
      employeeActionId,
      user,
    );
  }

  @Put('time-and-attendance-cases/employee-actions/:employeeActionId/process')
  @ApiOperation({ summary: 'Process Employee Action' })
  @ApiPatchResponse('Employee Action processed')
  processEmployeeAction(
    @Param('employeeActionId', ParseUUIDPipe) employeeActionId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.employeeActionService.processEmployeeAction(
      employeeActionId,
      user,
    );
  }

  @Put('time-and-attendance-cases/employee-actions/:employeeActionId/reject')
  @ApiOperation({ summary: 'Reject Employee Action' })
  @ApiPatchResponse()
  rejectEmployeeAction(
    @Param('employeeActionId', ParseUUIDPipe) employeeActionId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.employeeActionService.rejectEmployeeAction(
      employeeActionId,
      user,
    );
  }
}
