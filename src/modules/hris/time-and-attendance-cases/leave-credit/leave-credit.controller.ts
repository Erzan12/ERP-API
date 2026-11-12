import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { LeaveCreditService } from './leave-credit.service';
import { ApiGetResponse, ApiPatchResponse, ApiPostResponse } from 'src/utils/helpers/swagger-response.helper';
import { ACTION_READ } from 'src/utils/constants/ability.constants';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { CreateLeaveCreditDto, UpdateLeaveCreditDto } from './dto/leave-credit.dto';

@ApiTags('Human Resources - Time and Attendance Cases (Leave Credit)')
@Controller({ path: 'hris', version: '2' })
export class LeaveCreditController {
    constructor (private readonly leaveCreditService: LeaveCreditService) {}

    @Get('time-and-attendance-cases/leave-credit')
    @ApiOperation({ summary: 'List of all Leave Credits' })
    @ApiGetResponse('List of Leave Credits')
    // @Can({ action: ACTION_READ, subject: L})
    getLeaveCredits(@SessionUser() user: RequestUser) {
        return this.leaveCreditService.getLeaveCredits(user);
    }

    @Get('time-and-attendance/leave-credit/:leaveCreditId')
    @ApiOperation({ summary: 'Get a Leave Credit' })
    @ApiGetResponse('Here is the Leave Credit')
    getLeaveCredit(
        @Param('leaveCreditId', ParseUUIDPipe) leaveCreditId: string,
        @SessionUser() user: RequestUser,
    ) {
        return this.leaveCreditService.getLeaveCredit(leaveCreditId, user);
    }

    @Post('time-and-attendance/leave-credit')
    @ApiOperation({ summary: 'Create Leave Credit' })
    @ApiPostResponse('Leave Credit successfully created')
    createLeaveCredit(
        @Body() dto: CreateLeaveCreditDto,
        @SessionUser() user: RequestUser,
    ) {
        return this.leaveCreditService.createLeaveCredit(dto, user);
    }

    @Put('time-and-attendance/leave-credit/:leaveCreditId')
    @ApiOperation({ summary: 'Update Leave Credit' })
    @ApiPatchResponse('Leave Credit successfully updated')
    updateLeaveCredit(
        @Param('leaveCreditId', ParseUUIDPipe) leaveCreditId: string,
        @SessionUser() user: RequestUser,
        @Body() dto: UpdateLeaveCreditDto,
    ) {
        return this.leaveCreditService.updateLeaveCredit(leaveCreditId, user, dto);
    }
}
