import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { MyExtendedLeavesService } from './my-extended-leaves.service';
import { ApiGetResponse, ApiPatchResponse, ApiPostResponse } from 'src/utils/helpers/swagger-response.helper';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { LeaveRequestPaginationDto } from 'src/utils/dtos/leave-request-pagination.dto';
import { CreateMyExtendedLeaveRequestWithDetailsDto, UpdateMyExtendedLeaveRequestWithDetailsDto } from './dto/my-extended-leaves.dto';

@ApiTags('Employee Dashboard - My Extended Leaves')
@Controller({ path: 'employee-dashboard', version: '2' })
export class MyExtendedLeavesController {
    constructor(private readonly myExtendedLeaveService: MyExtendedLeavesService) {}
    
    @Get('my-extended-leaves')
    @ApiOperation({ summary: 'Get my Extended Leave Request list' })
    @ApiGetResponse('Here is the list of Extended Leave Request')
    getMyExtendedLeaves(
        @SessionUser() user: RequestUser,
        @Query() dto: LeaveRequestPaginationDto,
    ) {
        return this.myExtendedLeaveService.getMyExtendedLeaves(user, dto);
    }

    @Get('my-extended-leaves/:myExtendedLeaveId')
    @ApiOperation({ summary: 'Get my Leave Request' })
    @ApiGetResponse('Here is the Leave Request')
    getMyExtendedLeave(
        @SessionUser() user: RequestUser,
        @Param('myExtendedLeaveId', ParseUUIDPipe) myExtendedLeaveId: string,
    ) {
        return this.myExtendedLeaveService.getMyExtendedLeave(user, myExtendedLeaveId);
    }

    @Post('my-extended-leaves')
    @ApiOperation({ summary: 'Create Extended Leave Request' })
    @ApiPostResponse('Extended Leave Request created')
    createMyExtendedLeave(
        @SessionUser() user: RequestUser,
        @Body() dto: CreateMyExtendedLeaveRequestWithDetailsDto,
    ) {
        return this.myExtendedLeaveService.createMyExtendedLeave(user, dto);
    }

    @Put('my-extended-leaves/:myExtendedLeaveId')
    @ApiOperation({ summary: 'Update my Extended Leave Request' })
    @ApiPatchResponse('Extended Leave Request updated')
    updateMyExtendedLeave(
        @SessionUser() user: RequestUser,
        @Param('myExtendedLeaveId', ParseUUIDPipe) myExtendedLeaveId: string,
        @Body() dto: UpdateMyExtendedLeaveRequestWithDetailsDto,
    ) {
        return this.myExtendedLeaveService.updateMyExtendedLeave(user, dto, myExtendedLeaveId);
    }

    @Put('my-extended-leaves/:myExtendedLeaveId/submit')
    @ApiOperation({ summary: 'Submit Extended Leave Request' })
    @ApiPatchResponse('Extended Leave Request submitted')
    // @Can({ action: ACTION_SUBMIT, subject: LEAVE_REQUEST })
    submitMyExtendedLeave(
        @Param('myExtendedLeaveId', ParseUUIDPipe) myExtendedLeaveId: string,
        @SessionUser() user: RequestUser,
    ) {
        return this.myExtendedLeaveService.submitMyExtendedLeave(myExtendedLeaveId, user);
    }

    @Put('my-extended-leaves/:myExtendedLeaveId/cancel')
    @ApiOperation({ summary: 'Cancel Extended Leave Request' })
    @ApiPatchResponse('Extended Leave Request cancelled')
    // @Can({ action: ACTION_CANCEL, subject: LEAVE_REQUEST })
    cancelMyExtendedLeave(
        @Param('myExtendedLeaveId', ParseUUIDPipe) myExtendedLeaveId: string,
        @SessionUser() user: RequestUser,
    ) {
        return this.myExtendedLeaveService.cancelMyExtendedLeave(myExtendedLeaveId, user);
    }
}
