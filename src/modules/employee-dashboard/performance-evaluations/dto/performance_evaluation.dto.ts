import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  EvaluationDecision,
  EvaluationStage,
  PerformanceRating,
  TypeOfEvaluation,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';

export class EvaluationDetailDto {
  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: 'uuid-1',
  })
  competency_id: string;

  @IsNotEmpty()
  @IsEnum(PerformanceRating, {
    message:
      'Valid inputs are unsatisfactory, needs_improvement, meets_expectations, exceed_expectations, exceptional',
  })
  @Type(() => String)
  @ApiProperty({
    example: PerformanceRating.meets_expectations,
  })
  rating: PerformanceRating;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    example: 'Doing well',
  })
  remarks: string;
}

export class UpdateEvaluationDetailDto {
  @IsUUID()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'uuid-1',
  })
  competency_id?: string;

  @IsOptional()
  @IsEnum(PerformanceRating, {
    message:
      'Valid inputs are unsatisfactory, needs_improvement, meets_expectations, exceed_expectations, exceptional',
  })
  @Type(() => String)
  @ApiPropertyOptional({
    example: PerformanceRating.meets_expectations,
  })
  rating?: PerformanceRating;

  @IsString()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'Doing well',
  })
  remarks?: string;
}

export class CreatePerfomanceEvaluationDto {
  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: 'PK UUID of employee',
  })
  employee_id: string;

  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: 'PK UUID of evaluator employee',
  })
  evaluator_id: string;

  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: 'PK UUID of approver employee',
  })
  approver_id: string;

  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: 'PK UUID of verifier employee',
  })
  verifier_id: string;

  @IsEnum(EvaluationStage)
  @ApiProperty({
    enum: EvaluationStage, 
  })
  stage: EvaluationStage;

  @IsEnum(TypeOfEvaluation)
  @ApiProperty({
    enum: TypeOfEvaluation,
  })
  type_of_evaluation: TypeOfEvaluation;

  @IsNotEmpty()
  @IsDateString()
  @ApiProperty({
    example: '2026-01-10',
  })
  evaluation_period_start: string;

  @IsNotEmpty()
  @IsDateString()
  @ApiProperty({
    example: '2026-01-10',
  })
  evaluation_period_end: string;

  // @IsArray()
  // @ValidateNested({ each: true })
  // @Type(() => EvaluationDetailDto)
  // @ApiProperty({
  //   type: [EvaluationDetailDto],
  //   description: 'List of competency evaluations',
  //   example: [
  //     {
  //       competency_id: 'uuid-1',
  //       rating: 'meets_expectations',
  //       remarks: 'Doing well',
  //     },
  //     {
  //       competency_id: 'uuid-2',
  //       rating: 'exceptional',
  //       remarks: 'Exceeded targets',
  //     },
  //   ],
  // })
  // details: EvaluationDetailDto[];

  // @IsNotEmpty()
  // @IsEnum(EvaluationDecision, {
  //   message:
  //     'Valid inputs are for_evaluation, for_regularization, for_rehire, for_promotion, for_dismissal',
  // })
  // @Type(() => String)
  // @ApiProperty({
  //   example: EvaluationDecision.for_regularization,
  // })
  // decision: EvaluationDecision;

  // @IsString()
  // @IsNotEmpty()
  // @ApiProperty({
  //   example: 'Overall strong performance',
  //   description: 'Overall evaluator comments',
  // })
  // comments: string;
}

export class SubmitEvaluationDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EvaluationDetailDto)
  @ApiProperty({
    type: [EvaluationDetailDto],
    description: 'List of competency evaluations',
    example: [
      {
        competency_id: 'uuid-1',
        rating: 'meets_expectations',
        remarks: 'Doing well',
      },
      {
        competency_id: 'uuid-2',
        rating: 'exceptional',
        remarks: 'Exceeded targets',
      },
    ],
  })
  details: EvaluationDetailDto[];

  @IsNotEmpty()
  @IsEnum(EvaluationDecision, {
    message:
      'Valid inputs are for_evaluation, for_regularization, for_rehire, for_promotion, for_dismissal',
  })
  @Type(() => String)
  @ApiProperty({
    example: EvaluationDecision.for_regularization,
  })
  decision: EvaluationDecision;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    example: 'Overall strong performance',
  })
  comments: string;
}

export class UpdatePerfomanceEvaluationDto {
  // @IsUUID()
  // @IsNotEmpty()
  // @ApiProperty({
  //   name: 'employee_id',
  //   example: 'PK UUID of employee',
  //   description: 'UUID of the employee',
  // })
  // employee_id: string;

  @IsUUID()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'PK UUID of evaluator employee',
  })
  evaluator_id?: string;

  @IsUUID()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'PK UUID of approver user',
  })
  approver_id?: string;

  @IsUUID()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'PK UUID of verifier user',
  })
  verifier_id?: string;

  @IsEnum(EvaluationStage)
  @IsOptional()
  @ApiPropertyOptional({
    enum: EvaluationStage, 
  })
  stage?: EvaluationStage;

  @IsEnum(TypeOfEvaluation)
  @IsOptional()
  @ApiPropertyOptional({
    enum: TypeOfEvaluation,
  })
  type_of_evaluation?: TypeOfEvaluation;

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({
    example: '2026-01-10',
  })
  evaluation_period_start?: string;

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({
    example: '2026-01-10',
  })
  evaluation_period_end?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @IsOptional()
  @Type(() => UpdateEvaluationDetailDto)
  @ApiPropertyOptional({
    type: [UpdateEvaluationDetailDto],
    description: 'List of competency evaluations',
    example: [
      {
        competency_id: 'uuid-1',
        rating: 'meets_expectations',
        remarks: 'Doing well',
      },
      {
        competency_id: 'uuid-2',
        rating: 'exceptional',
        remarks: 'Exceeded targets',
      },
    ],
  })
  details: UpdateEvaluationDetailDto[];

  @IsOptional()
  @IsEnum(EvaluationDecision)
  @ApiPropertyOptional({
    enum: EvaluationDecision,
  })
  decision?: EvaluationDecision;

  @IsString()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'Overall strong performance',
  })
  comments?: string;
}

export class AcknowledgeEvaluationDto {
  @IsString()
  @ApiProperty({
    example: 'Employee response or message of appreciation',
  })
  @IsNotEmpty()
  response: string;
}
