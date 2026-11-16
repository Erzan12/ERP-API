import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UndertimeCasesService } from './undertime-cases.service';
import { ApiGetResponse } from 'src/utils/helpers/swagger-response.helper';

@ApiTags()
@Controller({ path: 'hris', version: '2' })
export class UndertimeCasesController {
    constructor(private readonly undertimeCasesService: UndertimeCasesService) {}


}
