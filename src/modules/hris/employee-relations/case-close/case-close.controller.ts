import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CaseCloseService } from './case-close.service';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { CreateRehabDecisionDto } from './dto/rehab-decision.dto';
import { UpdateDecisionDto } from '../notice-of-decision/dto/decision.dto';

@ApiTags('Human Resources - Employee Relations(Case Close)')
@Controller({ path: 'hris', version: '2' })
export class CaseCloseController {
  constructor(private readonly caseCloseService: CaseCloseService) {}

  @Get(
    'employee-relations/case-close/rehabilitation-decision/:rehabDecisionId',
  )
  @ApiOperation({
    summary: 'Get a NOD Rehabilitation Final Decision',
  })
  getRehabDecision(
    @Param('rehabDecisionId', ParseUUIDPipe) rehabDecisionId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.caseCloseService.getRehabilitationDecision(
      rehabDecisionId,
      user,
    );
  }

  @Post(
    'employee-relations/case-close/:decisionId/rehabilitation-decision',
  )
  @ApiOperation({
    summary: 'Create a Rehabilitation Final Decision',
  })
  createRehabDecision(
    @Param('decisionId', ParseUUIDPipe) decisionId: string,
    @Body() dto: CreateRehabDecisionDto,
    @SessionUser() user: RequestUser,
  ) {
    return this.caseCloseService.rehabilitationDecision(
      decisionId,
      dto,
      user,
    );
  }

  @Put('employee-relations/discplinary-case/:disciplinaryCaseId/case-close')
  @ApiOperation({
    summary: 'Close disciplinary case',
    description:
      'Closes the disciplinary case and exits the case_cloased stage for all respondents.',
  })
  closeCase(
    @Param('disciplinaryCaseId', ParseUUIDPipe)
    disciplinaryCaseId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.caseCloseService.closeCase(disciplinaryCaseId, user);
  }

  @Put(
    'employee-relations/case-close/rehabilitation-decision/:rehabDecisionId',
  )
  @ApiOperation({
    summary: 'Update an existing NOD Rehabilitation Final Decision.',
  })
  updatedRehabDecision(
    @Param('rehabDecisionId', ParseUUIDPipe) rehabDecisionId: string,
    @Body() dto: UpdateDecisionDto,
    @SessionUser() user: RequestUser,
  ) {
    return this.caseCloseService.updateRehabilitationDecision(
      rehabDecisionId,
      dto,
      user,
    );
  }

  @Put(
    'employee-relations/case-close/:decisionId/rehabilitation-decision',
  )
  @ApiOperation({
    summary:
      'Record and serve the NOD Rehabilitation Final Decision for a respondent',
  })
  submitRehabDecision(
    @Param('decisionId', ParseUUIDPipe) decisionId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.caseCloseService.submitRehabilitationDecision(
      decisionId,
      user,
    );
  }
}
