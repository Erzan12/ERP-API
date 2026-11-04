import {
  IsUUID,
  IsEnum,
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsBoolean,
  IsString,
} from 'class-validator';

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EvaluationStage, EvaluationRecommendation } from '@prisma/client';
import { Transform, Type } from 'class-transformer';

const EmptyToUndefined = () =>
  Transform(({ value }: { value: unknown }): unknown => {
    if (value === '' || value === 'null' || value === 'undefined') {
      return undefined;
    }

    return value;
  });

export class CreateEvaluationDto {
  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    // type: String,
    name: 'regularization_id',
    example: 'PK UUID of employee regularization',
    description: 'UUID of the employee regularization',
  })
  regularization_id: string;

  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    // type: String,
    name: 'employee_id',
    example: 'PK UUID of employee',
    description: 'UUID of the employee',
  })
  employee_id: string;

  @IsEnum(EvaluationStage, {
    message:
      'Evaluation Stage must be third_month_evaluation or fifth_month_evaluation',
  })
  @Type(() => String)
  @ApiProperty({
    enum: EvaluationStage,
    example: EvaluationStage.third_month_evaluation,
    description: 'The evaluation stage of this employee',
  })
  stage: EvaluationStage;

  @Transform(({ value }: { value: unknown }): unknown => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @IsBoolean()
  @IsNotEmpty()
  @ApiProperty({
    example: true,
  })
  is_reviewed: boolean;

  @IsEnum(EvaluationRecommendation, {
    message: 'Valid evaluation recommenation: pass, fail',
  })
  @IsOptional()
  @EmptyToUndefined()
  @ApiPropertyOptional({
    example: EvaluationRecommendation.pass,
  })
  recommendation: EvaluationRecommendation;

  @IsOptional()
  @IsDateString()
  @EmptyToUndefined()
  @ApiPropertyOptional({
    example: '2026-01-10',
    description: 'Evaluation date for this employee',
  })
  date_evaluated?: string;

  @IsDateString()
  @IsOptional()
  @EmptyToUndefined()
  @ApiProperty({
    example: '2026-01-10',
    description: 'The scheduled evaluation date for this employee',
  })
  scheduled_evaluation_date: string;

  @IsOptional()
  @IsString()
  attachments?: string;
}

export class UpdateEvaluationDto {
  @IsEnum(EvaluationStage, {
    message:
      'Evaluation Stage must be third_month_evaluation or fifth_month_evaluation',
  })
  @Type(() => String)
  @IsOptional()
  @ApiPropertyOptional({
    enum: EvaluationStage,
    example: EvaluationStage.third_month_evaluation,
    description: 'The evaluation stage of this employee',
  })
  stage?: EvaluationStage;

  @Transform(({ value }: { value: unknown }): unknown => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @IsBoolean()
  @IsOptional()
  @ApiProperty({
    example: true,
  })
  is_reviewed?: boolean;

  @IsEnum(EvaluationRecommendation, {
    message: 'Valid evaluation recommenation: pass, fail',
  })
  @IsOptional()
  @EmptyToUndefined()
  @ApiPropertyOptional({
    example: EvaluationRecommendation.pass,
  })
  recommendation?: EvaluationRecommendation;

  @IsOptional()
  @IsDateString()
  @EmptyToUndefined()
  @ApiPropertyOptional({
    example: '2026-01-10',
    description: 'Evaluation date for this employee',
  })
  date_evaluated?: string;

  @IsOptional()
  @IsDateString()
  @EmptyToUndefined()
  @ApiPropertyOptional({
    example: '2026-01-10',
    description: 'The scheduled evaluation date for this employee',
  })
  scheduled_evaluation_date?: string;

  @IsOptional()
  @IsString()
  attachments?: string;
}
