// import { Controller, Get } from '@nestjs/common';
// import { ApiOperation, ApiTags } from '@nestjs/swagger';
// import { OfficialBusinessCasesService } from './official-business-cases.service';
// import { ApiGetResponse } from 'src/utils/helpers/swagger-response.helper';

// @ApiTags('Human Resources - Time and Attendance Cases (Official Business)')
// @Controller({ path: 'hris', version: '2' })
// export class OfficialBusinessCasesController {
//     constructor(private readonly officialBusinessService: OfficialBusinessCasesService) {}

//     @Get('time-and-attendance-cases/official-business-cases')
//     @ApiOperation({ summary: 'List of all Official Business Request' })
//     @ApiGetResponse('List of Official Business')
//     getOfficialBusinesses(

//     ) {
//         return this.officialBusinessService.getOfficialBusiness()
//     }
// }
