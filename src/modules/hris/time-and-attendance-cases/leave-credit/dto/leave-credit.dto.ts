import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreateLeaveCreditDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    example:
      'Leave Category UUID',
  })
  leave_category_id: string;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    example: 'OLD-OFFICE',
  })
  code: string;

  // @IsString()
  // @IsOptional()
  // @ApiPropertyOptional({
  //   example:
  //     'OLD - old employees hired below 2018; NEW - new employees hired after 2018',
  // })
  // tenurity?: string;

  @IsNumber()
  @IsOptional()
  @ApiPropertyOptional({
    example: '10 - total numbers of available vl and sl added',
  })
  base_credit?: number;

  @IsNumber()
  @IsOptional()
  @ApiPropertyOptional({
    example:
      '2.5 - annual number of increase to vl at the start of new year January 1.',
  })
  increment?: number;

  @IsNumber()
  @IsOptional()
  @ApiPropertyOptional({
    example: '15 - max numbers of leave',
  })
  max_credit?: number;

  @IsBoolean()
  @IsOptional()
  @ApiPropertyOptional({
    example: true,
  })
  is_office_based?: boolean;

  @IsString()
  @IsOptional()
  @ApiPropertyOptional({
    example:
      'All office-based employees whose permanency is on or after May 1, 2018 shall entitled to 10 Days Leave',
  })
  description?: string;
}

export class UpdateLeaveCreditDto {
  @IsString()
  @IsOptional()
  @ApiPropertyOptional({
    example:
      'Leave Category UUID',
  })
  leave_category_id?: string;

  @IsString()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'OLD-OFFICE',
  })
  code?: string;

  // @IsString()
  // @IsOptional()
  // @ApiPropertyOptional({
  //   example:
  //     'OLD - old employees hired below 2018; NEW - new employees hired after 2018',
  // })
  // tenurity?: string;

  @IsNumber()
  @IsOptional()
  @ApiPropertyOptional({
    example: '10 - total numbers of available vl and sl added',
  })
  base_credit?: number;

  @IsNumber()
  @IsOptional()
  @ApiPropertyOptional({
    example:
      '2.5 - annual number of increase to vl at the start of new year January 1.',
  })
  increment?: number;

  @IsNumber()
  @IsOptional()
  @ApiPropertyOptional({
    example: '15 - max numbers of leave',
  })
  max_credit?: number;

  @IsBoolean()
  @IsOptional()
  @ApiPropertyOptional({
    example: true,
  })
  is_office_based?: boolean;

  @IsBoolean()
  @IsOptional()
  @ApiPropertyOptional({
    example: true,
  })
  is_active?: boolean;

  @IsString()
  @IsOptional()
  @ApiPropertyOptional({
    example:
      'All office-based employees whose permanency is on or after May 1, 2018 shall entitled to 10 Days Leave',
  })
  description?: string;
}
