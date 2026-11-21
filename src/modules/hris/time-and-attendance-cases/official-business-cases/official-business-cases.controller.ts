import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { OfficialBusinessCasesService } from './official-business-cases.service';
import { ApiGetResponse, ApiPatchResponse, ApiPostResponse } from 'src/utils/helpers/swagger-response.helper';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { OfficialBusinessRequestPaginationDto } from 'src/utils/dtos/official-business-pagination.dto';
import { CreateOfficialBusinessWithDetailsDto, UpdateOfficialBusinessWithDetailsDto } from './dto/official-business-cases.dto';

@ApiTags('Human Resources - Time and Attendance Cases (Official Business)')
@Controller({ path: 'hris', version: '2' })
export class OfficialBusinessCasesController {
    constructor(private readonly officialBusinessService: OfficialBusinessCasesService) {}

    @Get('time-and-attendance-cases/official-business')
    @ApiOperation({ summary: 'List of all Official Business Request' })
    @ApiGetResponse('List of Official Business')
    getOfficialBusinesses(
        @SessionUser() user: RequestUser,
        @Param() dto: OfficialBusinessRequestPaginationDto,
    ) {
        return this.officialBusinessService.getOfficialBusinesses(user, dto);
    }

    @Get('time-and-attendance-cases/official-business/:officialBusinessId')
    @ApiOperation({ summary: 'Get Official Business Request' })
    @ApiGetResponse('Here is the Official Business Request')
    getOfficialBusiness(
        @Param('officialBusinessId', ParseUUIDPipe) officialBusinessId: string,
        @SessionUser() user: RequestUser,
    ) {
        return this.officialBusinessService.getOfficialBusiness(
            officialBusinessId,
            user,
        )
    }

    @Post('time-and-attendance-cases/official-business')
    @ApiBody({
        type: CreateOfficialBusinessWithDetailsDto,
        description: 'Payload to create Official Business'
    })
    @ApiOperation({ summary: 'Create Official Business Request' })
    @ApiPostResponse('Here is the Official Business Request')
    createOfficialBusiness(
        @SessionUser() user: RequestUser,
        @Body() dto: CreateOfficialBusinessWithDetailsDto,
    ) {
        return this.officialBusinessService.createOfficialBusiness(
            user,
            dto,
        );
    }

    @Put('time-and-attendance-cases/official-business/:officialBusinessId')
    @ApiBody({
        type: UpdateOfficialBusinessWithDetailsDto,
        description: 'Payload to update official business request',
    })
    @ApiOperation({ summary: 'Update a current official business request' })
    @ApiPatchResponse('Official Business request updated successfully')
    updateOfficialBusiness(
        @Param('officialBusinessId', ParseUUIDPipe) officialBusinessId: string,
        @Body() dto: UpdateOfficialBusinessWithDetailsDto,
        @SessionUser() user: RequestUser,
    ) { 
        return this.officialBusinessService.updateOfficialBusiness(user, officialBusinessId, dto)
    }

    @Put('time-and-attendance-cases/official-business/:officialBusinessId/process')
    @ApiOperation({ summary: 'Process Official Business Request' })
    @ApiPatchResponse('Official Business Request processed')
    processOfficialBusiness(
        @Param('officialBusinessId', ParseUUIDPipe) officialBusinessId: string,
        @SessionUser() user: RequestUser,
    ) {
        return this.officialBusinessService.processOfficialBusiness(officialBusinessId, user);
    }

    @Put('time-and-attendace-cases/official-business/:officialBusinessId/reject')
    @ApiOperation({ summary: 'Reject Official Business' })
    @ApiPatchResponse('Official Business Request rejected')
    rejectOfficialBusiness(
        @Param('officialBusinessId', ParseUUIDPipe) officialBusinessId: string,
        @SessionUser() user: RequestUser,
    ) {
        return this.officialBusinessService.rejectOfficialBusiness(officialBusinessId, user);
    }
}
