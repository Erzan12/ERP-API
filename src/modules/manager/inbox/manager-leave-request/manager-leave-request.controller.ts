import { Controller, Get, Param, ParseUUIDPipe, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ManagerLeaveRequestService } from './manager-leave-request.service';
import { ApiGetResponse } from 'src/utils/helpers/swagger-response.helper';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { ManagerLeaveRequestPaginationDto } from 'src/utils/dtos/leave-request-pagination.dto';

@ApiTags('Manager - Inbox(Leave Request)')
@Controller({ path: 'manager', version: '2' })
export class ManagerLeaveRequestController {
    constructor(private managerLeaveRequestService: ManagerLeaveRequestService) {}

    @Get('leave-requests')
    @ApiOperation({ summary: 'Get Leave Requests' })
    @ApiGetResponse('Here are the list of Leave Requests that needs action')
    getManagerLeaveRequests(
        @SessionUser() user: RequestUser,
        @Query() dto: ManagerLeaveRequestPaginationDto,
    ) {
        return this.managerLeaveRequestService.getManagerLeaveRequests(user, dto);
    }

    // @Get('leave-requests/:managerLeaveRequestId')
    // @ApiOperation({ summary: 'Get a Leave Request' })
    // @ApiGetResponse('Here is the Leave Request')
    // getManagerLeaveRequest(
    //     @SessionUser() user: RequestUser,
    //     @Param('managerLeaveRequestId', ParseUUIDPipe) managerLeaveRequestId: string,
    // ) {
    //     return this.managerLeaveRequestService.getManagerLeaveRequest(user, managerLeaveRequestId);
    // }

    @Put('leave-requests/:managerLeaveRequestId/verify')
    @ApiOperation({ summary: 'Verify Leave Request' })
    @ApiGetResponse('Leave Request verified')
    verifyManagerLeaveRequest(
        @SessionUser() user: RequestUser,
        @Param('managerLeaveRequestId', ParseUUIDPipe) managerLeaveRequestId: string,
    ) {
        return this.managerLeaveRequestService.verifyLeaveRequest(managerLeaveRequestId, user)
    }

    @Put('leave-requests/:managerLeaveRequestId/approve')
    @ApiOperation({ summary: 'ApproveLeave Request' })
    @ApiGetResponse('Leave Request approved')
    approveManagerLeaveRequest(
        @SessionUser() user: RequestUser,
        @Param('managerLeaveRequestId', ParseUUIDPipe) managerLeaveRequestId: string,
    ) {
        return this.managerLeaveRequestService.approveLeaveRequest(managerLeaveRequestId, user)
    }
}
