import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ManagerOfficialBusinessRequestService } from './manager-official-business-request.service';
import { ApiGetResponse } from 'src/utils/helpers/swagger-response.helper';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { ManagerOfficialBusinessRequestsPaginationDto } from 'src/utils/dtos/manager-pagination.dto';

@ApiTags('Manager - Inbox(Official Business Request')
@Controller({ path: 'manager', version: '2' })
export class ManagerOfficialBusinessRequestController {
    constructor(
        private readonly managerOfficialBusinessRequestService: ManagerOfficialBusinessRequestService,
    ) {}

    @Get('official-businesses')
    @ApiOperation({ summary: 'Get Official Business Requests' })
    @ApiGetResponse('Here are the list of Official Business Request that needs actions')
    getManagerOfficialBusinessRequests(
        @SessionUser() user: RequestUser,
        @Query() dto: ManagerOfficialBusinessRequestsPaginationDto,
    ) {
        return this.managerOfficialBusinessRequestService.getManagerOfficialBusinessRequests(user, dto);
    }
}
