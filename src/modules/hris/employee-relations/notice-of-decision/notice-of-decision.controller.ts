import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { NoticeOfDecisionService } from './notice-of-decision.service';
import { CreateDecisionDto, UpdateDecisionDto } from './dto/decision.dto';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import {
  CreateRehabDecisionDto,
  UpdateRehabDecisionDto,
} from './dto/rehab-decision.dto';

@ApiTags('Human Resources - Employee Relations(Notice of Decision)')
@Controller({ path: 'hris', version: '2' })
export class NoticeOfDecisionController {
  constructor(
    private readonly noticeOfDecisionService: NoticeOfDecisionService,
  ) {}

  @Get('employee-relations/notice-of-decision/:decisionId')
  @ApiOperation({
    summary: 'Get a Notice of Decision',
  })
  getDecision(
    @Param('decisionId', ParseUUIDPipe) decisionId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.noticeOfDecisionService.getNoticeOfDecision(decisionId, user);
  }

  @Get(
    'employee-relations/notice-of-decision/rehabilitation-decision/:rehabDecisionId',
  )
  @ApiOperation({
    summary: 'Get a NOD Rehabilitation Final Decision',
  })
  getRehabDecision(
    @Param('rehabDecisionId', ParseUUIDPipe) rehabDecisionId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.noticeOfDecisionService.getRehabilitationDecision(
      rehabDecisionId,
      user,
    );
  }

  @Post('employee-relations/notice-of-decision')
  @ApiOperation({
    summary: 'Create a Notice of Decision',
  })
  createDecision(
    @Body() dto: CreateDecisionDto,
    @SessionUser() user: RequestUser,
  ) {
    return this.noticeOfDecisionService.createNoticeOfDecision(dto, user);
  }

  @Post(
    'employee-relations/notice-of-decision/:decisionId/rehabilitation-decision',
  )
  @ApiOperation({
    summary: 'Create a Rehabilitation Final Decision',
  })
  createRehabDecision(
    @Param('decisionId', ParseUUIDPipe) decisionId: string,
    @Body() dto: CreateRehabDecisionDto,
    @SessionUser() user: RequestUser,
  ) {
    return this.noticeOfDecisionService.rehabilitationDecision(
      decisionId,
      dto,
      user,
    );
  }

  @Put('employee-relations/notice-of-decision/:decisionId')
  @ApiOperation({
    summary: 'Update an existing Notice of Decision.',
  })
  updateDecision(
    @Param('decisionId', ParseUUIDPipe) decisionId: string,
    @Body() dto: UpdateDecisionDto,
    @SessionUser() user: RequestUser,
  ) {
    return this.noticeOfDecisionService.updateNoticeOfDecision(
      decisionId,
      dto,
      user,
    );
  }

  @Put(
    'employee-relations/notice-of-decision/rehabilitation-decision/:rehabDecisionId',
  )
  @ApiOperation({
    summary: 'Update an existing NOD Rehabilitation Final Decision.',
  })
  updatedRehabDecision(
    @Param('rehabDecisionId', ParseUUIDPipe) rehabDecisionId: string,
    @Body() dto: UpdateRehabDecisionDto,
    @SessionUser() user: RequestUser,
  ) {
    return this.noticeOfDecisionService.updateRehabilitationDecision(
      rehabDecisionId,
      dto,
      user,
    );
  }

  @Put('employee-relations/notice-of-decision/:decisionId/party')
  @ApiOperation({
    summary: 'Record and serve the Notice of Decision for a respondent.',
  })
  submitDecision(
    @Param('decisionId', ParseUUIDPipe) decisionId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.noticeOfDecisionService.submitNoticeOfDecision(
      decisionId,
      user,
    );
  }

  @Put(
    'employee-relations/notice-of-decision/:decisionId/rehabilitation-decision',
  )
  @ApiOperation({
    summary:
      'Record and serve the NOD Rehabilitation Final Decision for a respondent',
  })
  submitRehabDecision(
    @Param('decisionId', ParseUUIDPipe) decisionId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.noticeOfDecisionService.submitRehabilitationDecision(
      decisionId,
      user,
    );
  }
}
