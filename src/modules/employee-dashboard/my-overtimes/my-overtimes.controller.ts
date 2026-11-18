import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { MyOvertimesService } from './my-overtimes.service';
import { ApiGetResponse, ApiPatchResponse, ApiPostResponse } from 'src/utils/helpers/swagger-response.helper';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { OvertimeRequestsPaginationDto } from 'src/utils/dtos/worktime-cases-pagination.dto';
import { CreateMyOvertimeRequestDto, UpdateMyOvertimeRequestDto } from './dto/my-overtimes.dto';

@ApiTags('Employee Dashboard - My Overtimes')
@Controller({ path: 'employee-dashboard', version: '2' })
export class MyOvertimesController {
    constructor(private readonly myOvertimeService: MyOvertimesService) {}

    @Get('my-overtimes')
    @ApiOperation({ summary: 'Get my Overtime Request list' })
    @ApiGetResponse('Here is the list of Overtime Request')
    getMyOvertimes(
        @SessionUser() user: RequestUser,
        @Query() dto: OvertimeRequestsPaginationDto,
    ) {
        return this.myOvertimeService.getMyOvertimes(user, dto);
    }

    @Get('my-overtimes/:myOvertimeId')
    @ApiOperation({ summary: 'Get my Overtime Request' })
    @ApiGetResponse('Here is the Overtime Request')
    getMyOvertime(
        @SessionUser() user: RequestUser,
        @Param('myOvertimeId', ParseUUIDPipe) myOvertimeId: string,
    ) {
        return this.myOvertimeService.getMyOvertime(user, myOvertimeId);
    }

    @Post('my-overtimes')
    @ApiOperation({ summary: 'Create Overtime Request' })
    @ApiPostResponse('Overtime Request created')
    createMyOvertime(
        @SessionUser() user: RequestUser,
        @Body() dto: CreateMyOvertimeRequestDto,
    ) {
        return this.myOvertimeService.createMyOvertime(user, dto);
    }

    @Put('my-overtimes/:myOvertimeId')
    @ApiOperation({ summary: 'Update Overtime Request' })
    @ApiPostResponse('Overtime Request updated')
    updateMyOvertime(
        @SessionUser() user: RequestUser,
        @Body() dto: UpdateMyOvertimeRequestDto,
        @Param('myOvertimeId', ParseUUIDPipe) myOvertimeId: string,
    ) {
        return this.myOvertimeService.updateMyOvertime(user, dto, myOvertimeId);
    }

    @Put('my-overtimes/:myOvertimeId/submit')
    @ApiOperation({ summary: 'Submit Overtime Request' })
    @ApiPatchResponse('Overtime Request submitted')
    submitMyOvertime(
        @Param('myOvertimeId', ParseUUIDPipe) myOvertimeId: string,
        @SessionUser() user: RequestUser,
    ) {
        return this.myOvertimeService.submitMyOvertime(myOvertimeId, user);
    }

    @Put('my-overtimes/:myOvertimeId/cancel')
    @ApiOperation({ summary: 'Cancel Overtime Request' })
    @ApiPatchResponse('Overtime Request cancelled')
    cancelMyOvertime(
        @Param('myOvertimeId', ParseUUIDPipe) myOvertimeId: string,
        @SessionUser() user: RequestUser,
    ) {
        return this.myOvertimeService.cancelOvertime(myOvertimeId, user);
    }
}
