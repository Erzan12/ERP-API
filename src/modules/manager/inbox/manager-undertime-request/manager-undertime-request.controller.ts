import { Controller, Get, Param, ParseUUIDPipe, Put, Query } from '@nestjs/common';
import { ManagerUndertimeRequestService } from './manager-undertime-request.service';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiGetResponse, ApiPatchResponse } from 'src/utils/helpers/swagger-response.helper';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { ManagerUndertimeRequestsPaginationDto } from 'src/utils/dtos/manager-pagination.dto';

@ApiTags('Manager - Inbox(Undertime Request)')
@Controller({ path: 'manager', version: '2' })
export class ManagerUndertimeRequestController {
    constructor(private readonly managerUndertimeRequestService: ManagerUndertimeRequestService) {}

    @Get('undertimes')
    @ApiOperation({ summary: 'Get Undertime Request' })
    @ApiGetResponse('Here are the list of Overtime Request that needs action')
    getManagerUndertimeRequests(
        @SessionUser() user: RequestUser,
        @Query() dto: ManagerUndertimeRequestsPaginationDto,
    ) {
        return this.managerUndertimeRequestService.getManagerUndertimeRequest(
            user,
            dto,
        );
    }

    @Put('undertimes/:undertimeRequestId/verify')
    @ApiOperation({ summary: 'Verify Undertime Request' })
    @ApiPatchResponse('Undertime Request verified')
    // @Can({ action: ACTION_VERIFY, subject: OVERTIME_REQUEST })
    verifyUndertimeRequest(
        @Param('undertimeRequestId', ParseUUIDPipe) undertimeRequestId: string,
        @SessionUser() user: RequestUser,
    ) {
        return this.managerUndertimeRequestService.verifyUndertimeRequest(
            undertimeRequestId,
            user,
        );
    }

    @Put('undertimes/:undertimeRequestId/approve')
    @ApiOperation({ summary: 'Approve Undertime Request' })
    @ApiPatchResponse('Undertime Request approved')
    // @Can({ action: ACTION_APPROVE, subject: OVERTIME_REQUEST })
    approveUndertimeRequest(
        @Param('undertimeRequestId', ParseUUIDPipe) undertimeRequestId: string,
        @SessionUser() user: RequestUser,
    ) {
        return this.managerUndertimeRequestService.approveUndertimeRequest(
            undertimeRequestId,
            user,
        );
    }
}
