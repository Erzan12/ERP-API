import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { RegularizationReviewsService } from './regularization-reviews.service';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiGetResponse,
  ApiPatchResponse,
  ApiPostResponse,
} from 'src/utils/helpers/swagger-response.helper';
import { Can } from 'src/utils/decorators/can.decorator';
import {
  ACTION_CREATE,
  ACTION_READ,
  ACTION_UPDATE,
  REGULARIZATION_REVIEW,
} from 'src/utils/constants/ability.constants';
import { SessionUser } from 'src/utils/decorators/session-user.decorator';
import { RequestUser } from 'src/utils/types/request-user.interface';
import { CreateEvaluationDto, UpdateEvaluationDto } from './dto/evaluation.dto';
import { RegularizationReviewDto } from 'src/utils/dtos/regularization-pagination.dto';
import { FilesInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';

@ApiTags('Human Resources - Performance Management (Regularization Reviews)')
@Controller({ path: 'hris/regularization-reviews', version: '2' })
export class RegularizationReviewsController {
  constructor(
    private readonly regularizationService: RegularizationReviewsService,
  ) {}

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

  @Post()
  @UseInterceptors(
    FilesInterceptor('attachments', 5, {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        employee_id: { type: 'string', example: 'Employee UUID' },
        stage: {
          type: 'string',
          enum: ['third_month_evaluation', 'fifth_month_evaluation'],
        },
        is_reviewed: { type: 'boolean' },
        recommendation: {
          type: 'string',
          enum: ['pass', 'fail'],
          nullable: true,
        },
        date_evaluated: {
          type: 'string',
          nullable: true,
          example: '2026-10-21',
        },
        scheduled_evaluation_date: {
          type: 'string',
          example: '2026-10-21',
          nullable: true,
        },
        attachments: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
          nullable: true,
        },
      },
    },
  })
  @ApiOperation({
    summary:
      'Create an Employee Monitoring Evaluation for the first 3rd and 5th month',
  })
  @ApiPostResponse('Employee Monitoring successfully created')
  @Can({ action: ACTION_CREATE, subject: REGULARIZATION_REVIEW })
  createMonitorEvaluation(
    @SessionUser() user: RequestUser,
    @Body() dto: CreateEvaluationDto,
    @UploadedFiles() attachments: Express.Multer.File[] | undefined,
  ) {
    return this.regularizationService.monitorEvaluation(dto, user, attachments);
  }

  @Put(':monitorEvaluationId')
  @UseInterceptors(
    FilesInterceptor('attachments', 5, {
      storage: memoryStorage(),
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        // employee_id: { type: 'string', example: 'Employee UUID' },
        stage: {
          type: 'string',
          enum: ['third_month_evaluation', 'fifth_month_evaluation'],
          nullable: true,
        },
        is_reviewed: { type: 'boolean', nullable: true },
        recommendation: {
          type: 'string',
          enum: ['pass', 'fail'],
          nullable: true,
        },
        date_evaluated: {
          type: 'string',
          nullable: true,
          example: '2026-10-21',
        },
        scheduled_evaluation_date: {
          type: 'string',
          example: '2026-10-21',
          nullable: true,
        },
        attachments: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
          nullable: true,
        },
      },
    },
  })
  @ApiOperation({
    summary:
      'Update an Employee Monitoring Evaluation for the first 3rd and 5th month',
  })
  @ApiPatchResponse('Employee Monitoring Evaluation successfully updated')
  @Can({ action: ACTION_UPDATE, subject: REGULARIZATION_REVIEW })
  updateMonitorEvaluation(
    @Param('monitorEvaluationId', ParseUUIDPipe) monitorEvaluationId: string,
    @SessionUser() user: RequestUser,
    @Body() dto: UpdateEvaluationDto,
    @UploadedFiles() attachments: Express.Multer.File[] | undefined,
  ) {
    return this.regularizationService.updateMonitorEvaluation(
      monitorEvaluationId,
      dto,
      user,
      attachments,
    );
  }
}
