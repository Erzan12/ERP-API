import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LeaveCompensation } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';

export class CreateMyLeaveRequestDto {
  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: 'Leave Category UUID',
    description: 'The Leave Category uuid PK',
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

  @IsDateString()
  @IsOptional()
  @ApiPropertyOptional({
    example: '2026-04-11',
    description: 'Date return of the employee after extended leave request',
  })
  return_date?: string;

  @IsBoolean()
  @IsOptional()
  @ApiPropertyOptional({
    example: true,
  })
  is_with_pay?: boolean;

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

  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    example: 'Hotel California',
    description: 'The employee address while on leave',
  })
  address_on_leave: string;

  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: 'User UUID for reliver while on leave',
    description: 'The uuid of reliever user while employee is on leave',
  })
  reliever_id: string;

  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: 'User UUID for verifier of this leave request',
    description: 'The uuid of verifier user for this leave request',
  })
  verifier_id: string;

  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: 'User UUID for leave request approver',
    description: 'The uuid of approver user for this user leave request',
  })
  approver_id: string;
}

export class RecordLeaveDatesDto {
  @IsDateString()
  @IsNotEmpty()
  @ApiProperty({
    example: '2026-04-10',
  })
  leave_date: string;

  // @IsUUID()
  // @IsNotEmpty()
  // @ApiProperty({
  //     example: 'Leave type/category UUID PK'
  // })
  // leave_type: string;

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

export class CreateMyLeaveRequestWithDetailsDto {
  @ApiProperty({ type: () => CreateMyLeaveRequestDto })
  @ValidateNested()
  @Type(() => CreateMyLeaveRequestDto)
  leave_request: CreateMyLeaveRequestDto;

  @ApiProperty({ type: () => [RecordLeaveDatesDto] })
  @ValidateNested({ each: true })
  @Type(() => RecordLeaveDatesDto)
  leave_dates: RecordLeaveDatesDto[];
}

export class UpdateMyLeaveRequestDto {
  @IsUUID()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'Leave Category UUID',
    description: 'The Leave Category uuid PK',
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

  @IsDateString()
  @IsOptional()
  @ApiPropertyOptional({
    example: '2026-04-11',
    description: 'Date return of the employee after extended leave request',
  })
  return_date?: string;

  @IsBoolean()
  @IsOptional()
  @ApiPropertyOptional({
    example: true,
  })
  is_with_pay?: boolean;

  @IsString()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'I will go for vacation',
    description: 'The reason of employee leave request',
  })
  reason?: string;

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
    description: 'The employee address while on leave.',
  })
  address_on_leave?: string;

  @IsUUID()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'User UUID for reliver while on leave',
    description: 'The uuid of reliever user while employee is on leave',
  })
  reliever_id?: string;

  @IsUUID()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'User UUID for verifier of this leave request',
    description: 'The uuid of verifier user for this leave request',
  })
  verifier_id?: string;

  @IsUUID()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'User UUID for leave request approver',
    description: 'The uuid of approver user for this user leave request',
  })
  approver_id?: string;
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
  @IsOptional()
  @ApiPropertyOptional({
    example: '2026-04-10',
  })
  leave_date?: string;

  // @IsUUID()
  // @IsNotEmpty()
  // @ApiProperty({
  //     example: 'Leave type/category UUID PK'
  // })
  // leave_type: string;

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

export class UpdateMyLeaveRequestWithDetailsDto {
  @ApiProperty({ type: () => UpdateMyLeaveRequestDto })
  @ValidateNested()
  @Type(() => UpdateMyLeaveRequestDto)
  update_leave_request: UpdateMyLeaveRequestDto;

  @ApiProperty({ type: () => [UpdateRecordLeaveDatesDto] })
  @ValidateNested({ each: true })
  @Type(() => UpdateRecordLeaveDatesDto)
  update_leave_dates: UpdateRecordLeaveDatesDto[];
}
