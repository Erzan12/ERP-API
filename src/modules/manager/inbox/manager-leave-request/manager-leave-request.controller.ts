import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ManagerLeaveRequestService } from './manager-leave-request.service';
import { ApiGetResponse } from 'src/utils/helpers/swagger-response.helper';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { ManagerLeaveRequestPaginationDto } from 'src/utils/dtos/leave-request-pagination.dto';

@ApiTags('Manager - Inbox')
@Controller({ path: 'manager', version: '2' })
export class ManagerLeaveRequestController {
    constructor(private managerLeaveRequestService: ManagerLeaveRequestService) {}

    @Get('leave-requests')
    @ApiOperation({ summary: 'Get all Roles' })
    @ApiGetResponse('Here are the list of Roles')
    getManagerLeaveRequests(
        @SessionUser() user: RequestUser,
        @Query() dto: ManagerLeaveRequestPaginationDto,
    ) {
        return this.managerLeaveRequestService.getManagerLeaveRequests(user, dto);
    }
}
