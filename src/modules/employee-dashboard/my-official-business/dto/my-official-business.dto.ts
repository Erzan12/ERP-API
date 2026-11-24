import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';

export class CreateMyOfficialBusinessDto {
  @IsDateString()
  @IsNotEmpty()
  @ApiPropertyOptional({
    example: '2026-04-10',
    description: 'Date start of employee leave request',
  })
  date_from: string;

  @IsDateString()
  @IsNotEmpty()
  @ApiPropertyOptional({
    example: '2026-04-10',
    description: 'Date end of the employee leave request',
  })
  date_to: string;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    example: 'Place or event to attend',
  })
  reason: string;

  @IsUUID()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'User UUID for verifier of this official business request',
    description: 'The uuid of verifier user for this official business request',
  })
  verifier_id?: string;

  @IsUUID()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'User UUID for official business request approver',
    description:
      'The uuid of approver user for this user official business request',
  })
  approver_id?: string;
}

export class RecordMyObDatesDto {
  @IsDateString()
  @IsNotEmpty()
  @ApiProperty({
    example: '2026-04-10',
  })
  official_business_date: string;

  @IsNumber()
  @IsNotEmpty()
  @ApiProperty({
    example: 1.0,
  })
  fraction: number;
}

export class CreateMyOfficialBusinessWithDetailsDto {
  @ApiProperty({ type: () => CreateMyOfficialBusinessDto })
  @ValidateNested()
  @Type(() => CreateMyOfficialBusinessDto)
  my_official_business_request: CreateMyOfficialBusinessDto;

  @ApiProperty({ type: () => [RecordMyObDatesDto] })
  @ValidateNested()
  @Type(() => RecordMyObDatesDto)
  my_official_business_dates: RecordMyObDatesDto[];
}
