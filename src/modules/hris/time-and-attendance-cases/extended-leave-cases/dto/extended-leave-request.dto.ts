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
  ValidateNested,
} from 'class-validator';

export class CreateExtendedLeaveRequestDto {
  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: 'Leave Request UUID',
    description: 'The leave request uuid PK',
  })
  leave_request_id: string;

  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: 'Leave Request Category UUID',
    description: 'The leave request category uuid PK',
  })
  leave_category_id: string;  

  @IsDateString()
  @IsNotEmpty()
  @ApiProperty({
    example: '2026-04-10',
    description: 'Date start of employee extended leave request',
  })
  extension_date_from: string;

  @IsDateString()
  @IsNotEmpty()
  @ApiProperty({
    example: '2026-04-10',
    description: 'Date end of the employee extended leave request',
  })
  extension_date_to: string;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    example: 'I will go for vacation',
    description: 'The reason of employee leave request',
  })
  reason_for_extension: string;

  @IsUUID()
  @IsOptional()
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

export class RecordExtendedLeaveDatesDto {
  @IsDateString()
  @IsNotEmpty()
  @ApiProperty({
    example: '2026-04-10',
  })
  leave_date: string;

  @IsNotEmpty()
  @IsEnum(LeaveCompensation, {
    each: true,
    message: 'Leave Compensation must be with_pay or without_pay',
  })
  @ApiProperty({
    example: 'with_pay or without_pay',
    description: 'The Leave Compensation for this leave date',
  })
  leave_compensation: LeaveCompensation;

  @IsNumber()
  @IsNotEmpty()
  @ApiProperty({
    example: 1.0,
  })
  fraction: number;
}

export class CreateExtendedLeaveRequestWithDetailsDto {
  @ApiProperty({ type: () => CreateExtendedLeaveRequestDto })
  @ValidateNested()
  @Type(() => CreateExtendedLeaveRequestDto)
  extended_leave_request: CreateExtendedLeaveRequestDto;

  @ApiProperty({ type: () => [RecordExtendedLeaveDatesDto] })
  @ValidateNested({ each: true })
  @Type(() => RecordExtendedLeaveDatesDto)
  extended_leave_dates: RecordExtendedLeaveDatesDto[];
}

export class UpdateExtendedLeaveRequestDto {
  @IsUUID()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'Leave Request Category UUID',
    description: 'The leave request category uuid PK',
  })
  leave_category_id?: string;  

  @IsDateString()
  @IsOptional()
  @ApiPropertyOptional({
    example: '2026-04-10',
    description: 'Date start of employee extended leave request',
  })
  extension_date_from?: string;

  @IsDateString()
  @IsOptional()
  @ApiPropertyOptional({
    example: '2026-04-10',
    description: 'Date end of the employee extended leave request',
  })
  extension_date_to?: string;

  @IsString()
  @IsOptional()
  @ApiProperty({
    example: 'I will go for vacation',
    description: 'The reason of employee leave request',
  })
  reason_for_extension?: string;

  @IsString()
  @IsOptional()
  @ApiPropertyOptional({
    example: '09633263341',
    description: 'Telephone or cellphone number of employee',
  })
  contact_number?: string;

  @IsString()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'Hotel California',
    description: 'The employee address while on leave',
  })
  address_on_leave?: string;

  @IsUUID()
  @IsOptional()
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
      'User IDs of approvers who must review and approve this request first for Extended Leave Request',
  })
  approver_ids?: string[];
}

export class UpdateRecordExtendedLeaveDatesDto {
  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({
    example: 'PK UUID of existing Extended Leave Request Date Record',
    description:
      'The unique primary key ID of the specific leave date record (leave empty for new dates)',
  })
  id?: string;

  @IsDateString()
  @IsOptional()
  @ApiPropertyOptional({
    example: '2026-04-10',
  })
  extended_leave_date?: string;

  @IsOptional()
  @IsEnum(LeaveCompensation, {
    each: true,
    message: 'Leave Compensation must be with_pay or without_pay',
  })
  @ApiPropertyOptional({
    example: 'with_pay or without_pay',
    description: 'The Leave Compensation for this leave date',
  })
  extended_leave_compensation?: LeaveCompensation;

  @IsNumber()
  @IsOptional()
  @ApiPropertyOptional({
    example: 1.0,
  })
  fraction?: number;
}

export class UpdateExtendedLeaveRequestWithDetailsDto {
  @ApiProperty({ type: () => UpdateExtendedLeaveRequestDto })
  @ValidateNested()
  @Type(() => UpdateExtendedLeaveRequestDto)
  update_extended_leave_request: UpdateExtendedLeaveRequestDto;

  @ApiProperty({ type: () => [UpdateRecordExtendedLeaveDatesDto] })
  @ValidateNested({ each: true })
  @Type(() => UpdateRecordExtendedLeaveDatesDto)
  update_extended_leave_dates: UpdateRecordExtendedLeaveDatesDto[];
}
