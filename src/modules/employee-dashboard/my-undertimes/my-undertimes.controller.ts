import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { MyUndertimesService } from './my-undertimes.service';
import { ApiGetResponse, ApiPatchResponse, ApiPostResponse } from 'src/utils/helpers/swagger-response.helper';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { UndertimeRequestsPaginationDto } from 'src/utils/dtos/worktime-cases-pagination.dto';
import { CreateMyUndertimeRequestDto, UpdateMyUndertimeRequestDto } from './dto/my-undertimes.dto';

@ApiTags('Employee Dashboard - My Undertimes')
@Controller({ path:'employee-dashboard', version: '2' })
export class MyUndertimesController {
    constructor(private readonly myUndertimeService: MyUndertimesService) {} 

    @Get('my-undertimes')
    @ApiOperation({ summary: 'Get Undertime Request list' })
    @ApiGetResponse('Here is the list of Undertime Request')
    getMyLeaves(
        @SessionUser() user: RequestUser,
        @Query() dto: UndertimeRequestsPaginationDto,
    ) {
        return this.myUndertimeService.getMyUndertimes(user, dto);
    }

    @Get('my-undertimes/:myUndertimeId')
    @ApiOperation({ summary: 'Get Undertime Request' })
    @ApiGetResponse('Here is the Undertime Request')
    getMyLeave(
        @SessionUser() user: RequestUser,
        @Param('myUndertimeId', ParseUUIDPipe) myUndertimeId: string,
    ) {
        return this.myUndertimeService.getMyUndertime(user, myUndertimeId);
    }

    @Post('my-undertimes')
    @ApiOperation({ summary: 'Create Undertime Request' })
    @ApiPostResponse('Undertime Request created')
    createMyUndertime(
        @SessionUser() user: RequestUser,
        @Body() dto: CreateMyUndertimeRequestDto,
    ) {
        return this.myUndertimeService.createMyUndertime(user, dto);
    }

    @Put('my-undertimes/:myUndertimeId')
    @ApiOperation({ summary: 'Update Undertime request' })
    @ApiPatchResponse('Undertime Request updated')
    updateMyUndertime(
        @SessionUser() user: RequestUser,
        @Param('myUndertimeId', ParseUUIDPipe) myUndertimeId: string,
        @Body() dto: UpdateMyUndertimeRequestDto,
    ) {
        return this.myUndertimeService.updateMyUndertime(user, dto, myUndertimeId);
    }

    @Put('my-undertimes/:myUndertimeId/submit')
    @ApiOperation({ summary: 'Submit Undertime Request' })
    @ApiPatchResponse('Undertime Request submitted')
    // @Can({ action: ACTION_SUBMIT, subject: LEAVE_REQUEST })
    submitMyUndertime(
        @Param('myUndertimeId', ParseUUIDPipe) myUndertimeId: string,
        @SessionUser() user: RequestUser,
    ) {
        return this.myUndertimeService.submitMyUndertime(myUndertimeId, user);
    }

    @Put('my-undertimes/:myUndertimeId/cancel')
    @ApiOperation({ summary: 'Cancel Undertime Request' })
    @ApiPatchResponse('Undertime Request cancelled')
    // @Can({ action: ACTION_CANCEL, subject: LEAVE_REQUEST })
    cancelMyUndertime(
        @Param('myUndertimeId', ParseUUIDPipe) myUndertimeId: string,
        @SessionUser() user: RequestUser,
    ) {
        return this.myUndertimeService.cancelUndertimeRequest(myUndertimeId, user);
    }
}
