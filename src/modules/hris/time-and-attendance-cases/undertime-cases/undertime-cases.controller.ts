import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { UndertimeCasesService } from './undertime-cases.service';
import { ApiGetResponse, ApiPostResponse } from 'src/utils/helpers/swagger-response.helper';
import { OvertimeStatus } from '@prisma/client';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { UndertimeRequestsPaginationDto } from 'src/utils/dtos/worktime-cases-pagination.dto';
import { CreateUndertimeRequestDto, UpdateUndertimeRequestDto } from './dto/undertime-cases.dto';

@ApiTags('Human Resources - Time and Attendance Cases (Undertime Request')
@Controller({ path: 'hris', version: '2' })
export class UndertimeCasesController {
    constructor(private readonly undertimeCasesService: UndertimeCasesService) {}

    @Get('time-and-attendance-cases/undertimes')
    @ApiOperation({ summary: 'List of Undertime Requests' })
    @ApiGetResponse('List of Undertime Requests')
    @ApiQuery({
        name: 'show_by_status',
        required: false,
        isArray: true,
        enum: OvertimeStatus,
        style: 'form',
        explode: false,
    })
    getUndertimeRequests(
        @SessionUser() user: RequestUser,
        @Query() dto: UndertimeRequestsPaginationDto,
    ) {
        return this.undertimeCasesService.getUndertimeRequests(user, dto);
    }

    @Get('time-and-attendance-cases/undertimes/:undertimeRequestId')
    @ApiOperation({ summary: 'Get Undertime Request' })
    @ApiGetResponse('Here is the Undertime Request')
    getUndertimeRequest(
        @SessionUser() user: RequestUser,
        @Param('undertimeRequestId', ParseUUIDPipe) undertimeRequestId: string,
    ) {
        return this.undertimeCasesService.getUndertimeRequest(
            user,
            undertimeRequestId,
        );
    }

    @Post('time-and-attendance-cases/undertimes')
    @ApiBody({
        type: CreateUndertimeRequestDto,
        description: "Payload to create Undertime Request",
    })
    @ApiOperation({ summary: 'Create undertime request' })
    @ApiPostResponse('Undertime request successfully created')
    createUndertimeRequest(
        @SessionUser() user: RequestUser,
        @Body() dto: CreateUndertimeRequestDto,
    ) {
        return this.undertimeCasesService.createUndertimeRequest(user, dto);
    }

    @Put('time-and-attendance-cases/undertimes/:undertimeRequestId')
    @ApiBody({
        type: UpdateUndertimeRequestDto,
        description: 'Payload to update Undertime Request',
    })
    @ApiOperation({ summary: 'Update undertime request' })
    @ApiPostResponse('Undertime Request updated successfully')
    updateUndertimeRequest(
        @SessionUser() user: RequestUser,
        @Body() dto: UpdateUndertimeRequestDto,
        @Param('undertimeRequestId', ParseUUIDPipe) undertimeRequestId: string,
    ) {
        return this.undertimeCasesService.updateUndertimeRequest(
            user,
            dto,
            undertimeRequestId,
        )
    }
}
