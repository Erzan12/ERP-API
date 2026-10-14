import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { RegularizationReviewsService } from './regularization-reviews.service';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiGetResponse,
  ApiPostResponse,
} from 'src/utils/helpers/swagger-response.helper';
import { Can } from 'src/utils/decorators/can.decorator';
import {
  ACTION_CREATE,
  ACTION_READ,
  REGULARIZATION_REVIEW,
} from 'src/utils/constants/ability.constants';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { CreateEvaluationDto } from './dto/evaluation.dto';
import { RegularizationReviewDto } from 'src/utils/dtos/regularization-pagination.dto';

@ApiTags('Human Resources - Performance Management (Regularization Reviews)')
@Controller({ path: 'hris/regularization-reviews', version: '2' })
export class RegularizationReviewsController {
  constructor(
    private readonly regularizationService: RegularizationReviewsService,
  ) {}

  @Get('for-regularization')
  @ApiOperation({ summary: 'List of all employees for regularization' })
  @ApiGetResponse('List of for regularization employees')
  @Can({ action: ACTION_READ, subject: REGULARIZATION_REVIEW })
  getForRegularizaiton(
    @SessionUser() user: RequestUser,
    @Query() dto: RegularizationReviewDto,
  ) {
    return this.regularizationService.getForRegularization(user, dto);
  }

  @Get('status-count')
  @ApiOperation({ summary: 'List of all Employee Evalaution Status' })
  @ApiGetResponse('List of all Employee Evaluation status count')
  @Can({ action: ACTION_READ, subject: REGULARIZATION_REVIEW })
  getStatusCountActive(@SessionUser() user: RequestUser) {
    return this.regularizationService.statusCount(user);
  }

  @Post()
  @ApiOperation({
    summary: 'Create an Employee Evaluation for the first 3rd and 5th month',
  })
  @ApiPostResponse('Evaluation successfully created')
  @Can({ action: ACTION_CREATE, subject: REGULARIZATION_REVIEW })
  createEvaluation(
    @SessionUser() user: RequestUser,
    @Body() dto: CreateEvaluationDto,
  ) {
    return this.regularizationService.monitorEvaluation(dto, user);
  }

  @Get(':employeeId')
  @ApiOperation({ summary: 'Get employee with evaluation' })
  @ApiGetResponse('Employee with evaluation')
  @Can({ action: ACTION_READ, subject: REGULARIZATION_REVIEW })
  getEvaluations(
    @Param('employeeId', ParseUUIDPipe) employeeId: string,
    @SessionUser() user: RequestUser,
  ) {
    return this.regularizationService.getEmployeeEvaluationsMonitoring(
      employeeId,
      user,
    );
  }

  @Get()
  @ApiOperation({ summary: 'List of evaluated employees' })
  @ApiGetResponse('List of evalauted employees')
  @Can({ action: ACTION_READ, subject: REGULARIZATION_REVIEW })
  getForEvaluation(
    @SessionUser() user: RequestUser,
    @Query() dto: RegularizationReviewDto,
  ) {
    return this.regularizationService.getEvaluations(user, dto);
  }
}
