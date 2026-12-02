import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LeaveCompensation } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class CreateLeaveRequestDto {
  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: 'Employee UUID',
    description: 'The employee uuid PK',
  })
  employee_id: string;

  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: 'Leave Category UUID',
    description: 'The employee uuid PK',
  })
  leave_category_id: string;

  @IsDateString()
  @IsNotEmpty()
  @ApiProperty({
    example: '2026-04-10',
    description: 'Date start of employee leave request',
  })
  date_from: string;

  @IsDateString()
  @IsNotEmpty()
  @ApiProperty({
    example: '2026-04-10',
    description: 'Date end of the employee leave request',
  })
  date_to: string;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    example: 'I will go for vacation',
    description: 'The reason of employee leave request',
  })
  reason: string;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    example: '09633263341',
    description: 'Telephone or cellphone number of employee',
  })
  contact_number: string;
}

export class RecordLeaveDatesDto {
  @IsDateString()
  @ApiPropertyOptional({
    example: '2026-04-10',
  })
  leave_date: string;

  @IsOptional()
  @IsEnum(LeaveCompensation, {
    each: true,
    message: 'Leave Compensation must be with_pay or without_pay',
  })
  @ApiPropertyOptional({
    example: 'with_pay or without_pay',
    description: 'The Leave Compensation for this leave date',
  })
  leave_compensation?: LeaveCompensation;

  @IsNumber()
  @IsOptional()
  @ApiPropertyOptional({
    example: 1.0,
  })
  fraction?: number;
}

export class CreateLeaveRequestWithDetailsDto {
  @ApiProperty({ type: () => CreateLeaveRequestDto })
  @ValidateNested()
  @Type(() => CreateLeaveRequestDto)
  leave_request: CreateLeaveRequestDto;

  // @ApiPropertyOptional({ type: () => [RecordLeaveDatesDto] })
  // @ValidateNested({ each: true })
  // @Type(() => RecordLeaveDatesDto)
  // @IsArray()
  // @IsOptional()
  // leave_dates?: RecordLeaveDatesDto[];
}

export class UpdateLeaveRequestDto {
  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({
    example: 'Leave Category UUID',
    description: 'The employee uuid PK',
  })
  leave_category_id?: string;

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({
    example: '2026-04-10',
    description: 'Date start of employee leave request',
  })
  date_from?: string;

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({
    example: '2026-04-10',
    description: 'Date end of the employee leave request',
  })
  date_to?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    example: 'I will go for vacation',
    description: 'The reason of employee leave request',
  })
  reason?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    example: '09633263341',
    description: 'Telephone or cellphone number of employee',
  })
  contact_number?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    example: 'Hotel California',
    description: 'The employee address while on leave',
  })
  address_on_leave?: string;

  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({
    example: 'User UUID for reliver while on leave',
    description: 'The uuid of reliever user while employee is on leave',
  })
  reliever_id?: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsOptional()
  @IsUUID(undefined, { each: true })
  @ApiPropertyOptional({
    type: [String],
    description:
      'User IDs of approvers who must review and approve this request first for Leave Request',
  })
  approver_ids?: string[];
}

export class UpdateRecordLeaveDatesDto {
  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({
    example: 'PK UUID of existing Leave Request Date record',
    description:
      'The unique primary key ID of the specific leave date record (leave empty for new dates)',
  })
  id?: string;

  @IsDateString()
  @ApiProperty({
    example: '2026-04-10',
  })
  leave_date: string;

  @IsOptional()
  @IsEnum(LeaveCompensation, {
    each: true,
    message: 'Leave Compensation must be with_pay or without_pay',
  })
  @ApiPropertyOptional({
    example: 'with_pay or without_pay',
    description: 'The Leave Compensation for this leave date',
  })
  leave_compensation?: LeaveCompensation;

  @IsOptional()
  @IsNumber()
  @ApiPropertyOptional({
    example: 1.0,
  })
  fraction?: number;
}

export class UpdateLeaveRequestWithDetailsDto {
  @ApiProperty({ type: () => UpdateLeaveRequestDto })
  @ValidateNested()
  @Type(() => UpdateLeaveRequestDto)
  update_leave_request: UpdateLeaveRequestDto;

  @ApiPropertyOptional({ type: () => [UpdateRecordLeaveDatesDto] })
  @ValidateNested({ each: true })
  @IsOptional()
  @Type(() => UpdateRecordLeaveDatesDto)
  update_leave_dates?: UpdateRecordLeaveDatesDto[];
}

export class UpdateBasicLeaveRequestDetailsDto {
  @IsUUID()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'Leave Category UUID',
    description: 'The employee uuid PK',
  })
  leave_category_id?: string;

  @IsDateString()
  @IsOptional()
  @ApiPropertyOptional({
    example: '2026-04-10',
    description: 'Date start of employee leave request',
  })
  date_from?: string;

  @IsDateString()
  @IsOptional()
  @ApiPropertyOptional({
    example: '2026-04-10',
    description: 'Date end of the employee leave request',
  })
  date_to?: string;

  @IsString()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'I will go for vacation',
    description: 'The reason of employee leave request',
  })
  reason?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    example: 'Hotel California',
    description: 'The employee address while on leave',
  })
  address_on_leave?: string;

  @IsString()
  @IsOptional()
  @ApiPropertyOptional({
    example: '09633263341',
    description: 'Telephone or cellphone number of employee',
  })
  contact_number?: string;
}

export class CloseLeaveCaseDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  closing_remarks?: string;
}
