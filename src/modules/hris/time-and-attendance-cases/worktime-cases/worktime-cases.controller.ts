import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiGetResponse } from 'src/utils/helpers/swagger-response.helper';
import { WorktimeCasesService } from './worktime-cases.service';

@ApiTags('Human Resources - Time and Attendance Cases (Worktime Cases)')
@Controller({ path: 'hris', version: '2' })
export class WorktimeCasesController {
    constructor(private readonly worktimeCasesService: WorktimeCasesService) {}
    
    @Get('time-and-attendance-cases/worktime-cases')
    @ApiOperation({ summary: 'List Overtime and UnderTime request' })
    @ApiGetResponse('List of Overtime and Undertime Request')
    getWorktimeCases(
    ) {
        return this.worktimeCasesService.getWorkTimeCases()
    }
}
