import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  HrEmployeeActionRecommendationSubject,
  HrEmployeeActionReviewPath,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';

export class CreateEmployeeActionRecommendationDetailsDto {
  @IsDateString()
  @IsNotEmpty()
  @ApiProperty({
    example: '2026-10-11',
  })
  effectivity_date: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    example: 'regularization',
  })
  value_changed?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    example: 'others',
  })
  other?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    example: 'previous uuid',
  })
  previous_id?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    example: 'current uuid',
  })
  current_id?: string;

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({
    example: '2026-12-10',
  })
  start_date?: string;

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({
    example: '2026-12-10',
  })
  end_date?: string;
}

export class CreateEmployeeActionsDto {
  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: 'Company UUID',
  })
  company_id: string;

  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: 'Employee UUID',
  })
  employee_id: string;

  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: 'Employee UUID(Recommendation Initiator)',
  })
  initiator_id: string;

  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: 'Evaluation UUID',
  })
  evaluation_id: string;

  @IsEnum(HrEmployeeActionRecommendationSubject)
  @ApiProperty({ enum: HrEmployeeActionRecommendationSubject })
  recommendation_subject: HrEmployeeActionRecommendationSubject;

  @IsEnum(HrEmployeeActionReviewPath)
  @ApiProperty({ enum: HrEmployeeActionReviewPath })
  review_path: HrEmployeeActionReviewPath;

  @IsString()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'Employee recommendation..',
  })
  recommendation: string;

  @IsString()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'Other things e.g recommendation, interest or status',
  })
  others: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => CreateEmployeeActionRecommendationDetailsDto)
  @ApiPropertyOptional({
    type: () => CreateEmployeeActionRecommendationDetailsDto,
    description: 'Additional recommendation details',
  })
  recommendation_details?: CreateEmployeeActionRecommendationDetailsDto;
}

export class UpdateEmployeeActionRecommendationDetailsDto {
  @IsDateString()
  @IsOptional()
  @ApiPropertyOptional({
    example: '2026-10-11',
  })
  effectivity_date: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    example: 'regularization',
  })
  value_changed?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    example: 'others',
  })
  other?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    example: 'previous uuid',
  })
  previous_id?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    example: 'current uuid',
  })
  current_id?: string;

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({
    example: '2026-12-10',
  })
  start_date?: string;

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({
    example: '2026-12-10',
  })
  end_date?: string;
}

export class UpdateEmployeeActionsDto {
  @IsUUID()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'Company UUID',
  })
  company_id?: string;

  @IsUUID()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'Employee UUID',
  })
  employee_id?: string;

  @IsUUID()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'Employee UUID(Recommendation Initiator)',
  })
  initiator_id?: string;

  @IsUUID()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'Evaluation UUID',
  })
  evaluation_id?: string;

  @IsEnum(HrEmployeeActionRecommendationSubject)
  @IsOptional()
  @ApiPropertyOptional({ enum: HrEmployeeActionRecommendationSubject })
  recommendation_subject?: HrEmployeeActionRecommendationSubject;

  @IsEnum(HrEmployeeActionReviewPath)
  @IsOptional()
  @ApiPropertyOptional({ enum: HrEmployeeActionReviewPath })
  review_path?: HrEmployeeActionReviewPath;

  @IsString()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'Employee recommendation..',
  })
  recommendation?: string;

  @IsString()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'Other things e.g recommendation, interest or status',
  })
  others?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => CreateEmployeeActionRecommendationDetailsDto)
  @ApiPropertyOptional({
    type: () => CreateEmployeeActionRecommendationDetailsDto,
    description: 'Additional recommendation details',
  })
  recommendation_details?: CreateEmployeeActionRecommendationDetailsDto;
}
