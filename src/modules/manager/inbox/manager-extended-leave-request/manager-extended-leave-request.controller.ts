import { Controller, Get, Param, ParseUUIDPipe, Put, Query } from '@nestjs/common';
import { ManagerExtendedLeaveRequestService } from './manager-extended-leave-request.service';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiGetResponse, ApiPatchResponse } from 'src/utils/helpers/swagger-response.helper';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { ManagerLeaveRequestPaginationDto } from 'src/utils/dtos/leave-request-pagination.dto';

@ApiTags('Manager - Inbox(Extended Leave Request)')
@Controller({ path: 'manager', version: '2' })
export class ManagerExtendedLeaveRequestController {
    constructor(private readonly managerExtendedLeaveRequestService: ManagerExtendedLeaveRequestService) {}

    @Get('extended-leave-requests')
    @ApiOperation({ summary: 'Get Extended Leave Requests' })
    @ApiGetResponse('Here are the list of Extended Leave Requests that needs action')
    getManagerLeaveRequests(
        @SessionUser() user: RequestUser,
        @Query() dto: ManagerLeaveRequestPaginationDto,
    ) {
        return this.managerExtendedLeaveRequestService.getManagerExtendedLeaveRequests(user, dto);
    }

    @Put('extended-leave-requests/:managerExtendedLeaveRequestId/verify')
    @ApiOperation({ summary: 'Verify Extended Leave Request' })
    @ApiPatchResponse('Extended Leave Request verified')
    // @({ action: ACTION_VERIFY, subject: EXTENDED_LEAVE_REQUEST })
    verifyManagerExtendedLeave(
        @Param('extendedHrLeaveRequestId', ParseUUIDPipe) extendedHrLeaveRequestId: string,
        @SessionUser() user: RequestUser,
    ) {
        return this.managerExtendedLeaveRequestService.verifyExtendedLeave(
            extendedHrLeaveRequestId,
            user,
        );
    }

    @Put('extended-leave-requests/:managerExtendedLeaveRequestId/approve')
    @ApiOperation({ summary: 'Approve Extended Leave Request' })
    @ApiPatchResponse('Extended Leave Request approved')
    // @Can({ action: ACTION_APPROVE, subject: EXTENDED_LEAVE_REQUEST })
    approveManagerExtendedLeave(
        @Param('extendedHrLeaveRequestId', ParseUUIDPipe) extendedHrLeaveRequestId: string,
        @SessionUser() user: RequestUser,
    ) {
        return this.managerExtendedLeaveRequestService.approveExtendedLeave(
            extendedHrLeaveRequestId,
            user,
        );
    }
}
