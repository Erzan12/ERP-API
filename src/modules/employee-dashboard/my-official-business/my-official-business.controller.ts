import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { MyOfficialBusinessService } from './my-official-business.service';
import {
  ApiGetResponse,
  ApiPostResponse,
} from 'src/utils/helpers/swagger-response.helper';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { CreateMyOfficialBusinessWithDetailsDto } from './dto/my-official-business.dto';
import { OfficialBusinessRequestPaginationDto } from 'src/utils/dtos/official-business-pagination.dto';

@ApiTags('Employee Dashboard - My Official Business')
@Controller({ path: 'employee-dashboard', version: '2' })
export class MyOfficialBusinessController {
  constructor(
    private readonly myOfficialBusinessService: MyOfficialBusinessService,
  ) {}

  @Get('my-official-business')
  @ApiOperation({ summary: 'Get Official Business request list' })
  @ApiGetResponse('Here is the list of Official Business Request')
  getMyOfficialBusinesses(
    @SessionUser() user: RequestUser,
    @Param() dto: OfficialBusinessRequestPaginationDto,
  ) {
    return this.myOfficialBusinessService.getMyOfficialBusinesses(user, dto);
  }

  @Get('my-official-business/:myOfficialBusinessId')
  @ApiOperation({ summary: 'Get Official Business Request' })
  @ApiGetResponse('Here is the Official Business Request')
  getMyOfficialBusiness(
    @SessionUser() user: RequestUser,
    @Param('myOfficialBusinessId', ParseUUIDPipe) myOfficialBusinessId: string,
  ) {
    return this.myOfficialBusinessService.getMyOfficialBusiness(
      user,
      myOfficialBusinessId,
    );
  }

  @Post('my-official-business')
  @ApiOperation({ summary: 'Create Official Business Request' })
  @ApiPostResponse()
  createMyOfficialBusiness(
    @SessionUser() user: RequestUser,
    @Body() dto: CreateMyOfficialBusinessWithDetailsDto,
  ) {
    return this.myOfficialBusinessService.createMyOfficialBusiness(user, dto);
  }
}
