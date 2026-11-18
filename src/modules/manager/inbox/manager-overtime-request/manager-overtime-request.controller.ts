import { Controller, Get, Param, ParseUUIDPipe, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ManagerOvertimeRequestService } from './manager-overtime-request.service';
import { ApiGetResponse } from 'src/utils/helpers/swagger-response.helper';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { ManagerOvertimeRequestsPaginationDto } from 'src/utils/dtos/worktime-cases-pagination.dto';

@ApiTags('Manager - Inbox(Overtime Request)')
@Controller({ path: 'manager', version: '2' })
export class ManagerOvertimeRequestController {
    constructor(private managerOvertimeRequestService: ManagerOvertimeRequestService) {}

    @Get('overtime-requests')
    @ApiOperation({ summary: 'Get Overtime Requests' })
    @ApiGetResponse('Here are the list of Overtime Requests that needs action')
    getManagerOvertimeRequests(
        @SessionUser() user: RequestUser,
        @Query() dto: ManagerOvertimeRequestsPaginationDto,
    ) {
        return this.managerOvertimeRequestService.getManagerOvertimeRequest(user, dto);
    }

    @Put('leave-requests/:managerOvertimeRequestId/verify')
    @ApiOperation({ summary: 'Verify Overtime Request' })
    @ApiGetResponse('Overtime Request verified')
    verifyManagerOvertimeRequest(
        @SessionUser() user: RequestUser,
        @Param('managerOvertimeRequestId', ParseUUIDPipe) managerOvertimeRequestId: string,
    ) {
        return this.managerOvertimeRequestService.verifyOvertimeRequest(
            managerOvertimeRequestId,
            user,
        );
    }

    @Put('leave-requests/:managerOvertimeRequestId/approve')
    @ApiOperation({ summary: 'Approve Overtime Request' })
    @ApiGetResponse('Overtime Request approved')
    approveManagerOvertimeRequest(
        @SessionUser() user: RequestUser,
        @Param('managerOvertimeRequestId', ParseUUIDPipe) managerOvertimeRequestId: string,
    ) {
        return this.managerOvertimeRequestService.approveOvertimeRequest(
            managerOvertimeRequestId,
            user,
        );
    }
}
