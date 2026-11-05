import { Body, Controller, Get, Post } from '@nestjs/common';
import { EmployeeActionsService } from './employee-actions.service';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiGetResponse, ApiPostResponse } from 'src/utils/helpers/swagger-response.helper';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { CreateEmployeeActionsDto } from './dto/employee-actions.dto';

@ApiTags('Human Resources - Employee Actions (Recommendations)')
@Controller({ path: 'hris', version: '2' })
export class EmployeeActionsController {
    constructor (
        private readonly employeeActionService: EmployeeActionsService
    ) {}

    @Get('employee-actions')
    @ApiOperation({ summary: 'List of all Employee Actions' })
    @ApiGetResponse('List of Employee Actions')
    getActionRequest(
        @SessionUser() user: RequestUser,
    ) {
        return this.employeeActionService.getActionRequests(user);
    }

    @Post('employee-actions')
    @ApiOperation({ summary: 'Create Employee Action' })
    @ApiPostResponse('Action Request successfully created')
    createActionRequest(
        @Body() dto: CreateEmployeeActionsDto,
        @SessionUser() user: RequestUser,
    ) {
        return this.employeeActionService.createActionRequest(
            dto,
            user,
        );
    }
}
