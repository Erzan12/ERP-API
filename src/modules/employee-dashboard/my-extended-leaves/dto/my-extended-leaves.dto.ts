import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LeaveCompensation } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';

export class CreateMyExtendedLeaveRequestDto {
  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: 'Leave Request UUID',
    description: 'The leave request uuid PK',
  })
  leave_request_id: string;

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

  @IsDateString()
  @IsOptional()
  @ApiProperty({
    example: '2026-04-11',
    description: 'Date return of the employee after extended leave request',
  })
  return_date?: string;

  // @IsNotEmpty()
  // @IsNotEmpty()
  // @IsEnum(LeaveRequestStatus, {
  //   each: true,
  //   message:
  //     'Extended Leave Request status must be draft, for_verification, for_approval, for_processing, processed, cancelled, rejected',
  // })
  // @ApiProperty({
  //   enum: LeaveRequestStatus,
  //   example: LeaveRequestStatus,
  //   description: 'The status of Extended Leave Request',
  // })
  // extended_leave_request_status: LeaveRequestStatus;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    example: 'I will go for vacation',
    description: 'The reason of employee leave request',
  })
  reason_for_extension: string;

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
  @IsOptional()
  @ApiPropertyOptional({
    example: 'User UUID for verifier of this extended leave request',
    description: 'The uuid of verifier user for this extended leave request',
  })
  verifier_id?: string;

  @IsUUID()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'User UUID for extended leave request approver',
    description: 'The uuid of approver user for this extended leave request',
  })
  approver_id?: string;
}

export class RecordMyExtendedLeaveDatesDto {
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

export class CreateMyExtendedLeaveRequestWithDetailsDto {
  @ApiProperty({ type: () => CreateMyExtendedLeaveRequestDto })
  @ValidateNested()
  @Type(() => CreateMyExtendedLeaveRequestDto)
  extended_leave_request: CreateMyExtendedLeaveRequestDto;

  @ApiProperty({ type: () => [RecordMyExtendedLeaveDatesDto] })
  @ValidateNested({ each: true })
  @Type(() => RecordMyExtendedLeaveDatesDto)
  extended_leave_dates: RecordMyExtendedLeaveDatesDto[];
}

export class UpdateMyExtendedLeaveRequestDto {
  // @IsUUID()
  // @IsNotEmpty()
  // @ApiProperty({
  //   example: 'Leave Request UUID',
  //   description: 'The leave request uuid PK',
  // })
  // leave_request_id: string;

  @IsDateString()
  @IsOptional()
  @ApiProperty({
    example: '2026-04-10',
    description: 'Date start of employee extended leave request',
  })
  extension_date_from?: string;

  @IsDateString()
  @IsOptional()
  @ApiProperty({
    example: '2026-04-10',
    description: 'Date end of the employee extended leave request',
  })
  extension_date_to?: string;

  @IsDateString()
  @IsOptional()
  @ApiProperty({
    example: '2026-04-11',
    description: 'Date return of the employee after extended leave request',
  })
  return_date?: string;

  // @IsNotEmpty()
  // @IsNotEmpty()
  // @IsEnum(LeaveRequestStatus, {
  //   each: true,
  //   message:
  //     'Extended Leave Request status must be draft, for_verification, for_approval, for_processing, processed, cancelled, rejected',
  // })
  // @ApiProperty({
  //   enum: LeaveRequestStatus,
  //   example: LeaveRequestStatus,
  //   description: 'The status of Extended Leave Request',
  // })
  // extended_leave_request_status: LeaveRequestStatus;

  @IsString()
  @IsOptional()
  @ApiProperty({
    example: 'I will go for vacation',
    description: 'The reason of employee leave request',
  })
  reason_for_extension?: string;

  @IsString()
  @IsOptional()
  @ApiProperty({
    example: '09633263341',
    description: 'Telephone or cellphone number of employee',
  })
  contact_number?: string;

  @IsString()
  @IsOptional()
  @ApiProperty({
    example: 'Hotel California',
    description: 'The employee address while on leave',
  })
  address_on_leave?: string;

  @IsUUID()
  @IsOptional()
  @ApiProperty({
    example: 'User UUID for reliver while on leave',
    description: 'The uuid of reliever user while employee is on leave',
  })
  reliever_id?: string;

  @IsUUID()
  @IsOptional()
  @ApiProperty({
    example: 'User UUID for verifier of this extended leave request',
    description: 'The uuid of verifier user for this extended leave request',
  })
  verifier_id?: string;

  @IsUUID()
  @IsOptional()
  @ApiProperty({
    example: 'User UUID for extended leave request approver',
    description: 'The uuid of approver user for this extended leave request',
  })
  approver_id?: string;
}

export class UpdateRecordMyExtendedLeaveDatesDto {
  @IsOptional()
  @IsUUID()
  @ApiProperty({
    example: 'PK UUID of existing Extended Leave Request Date Record',
    description:
      'The unique primary key ID of the specific leave date record (leave empty for new dates)',
  })
  id?: string;

  @IsDateString()
  @IsOptional()
  @ApiProperty({
    example: '2026-04-10',
  })
  extended_leave_date?: string;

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
  @ApiProperty({
    example: 'with_pay or without_pay',
    description: 'The Leave Compensation for this leave date',
  })
  extended_leave_compensation?: LeaveCompensation;

  @IsNumber()
  @IsOptional()
  @ApiProperty({
    example: 1.0,
  })
  fraction?: number;
}

export class UpdateMyExtendedLeaveRequestWithDetailsDto {
  @ApiProperty({ type: () => UpdateMyExtendedLeaveRequestDto })
  @ValidateNested()
  @Type(() => UpdateMyExtendedLeaveRequestDto)
  update_extended_leave_request: UpdateMyExtendedLeaveRequestDto;

  @ApiProperty({ type: () => [UpdateRecordMyExtendedLeaveDatesDto] })
  @ValidateNested({ each: true })
  @Type(() => UpdateRecordMyExtendedLeaveDatesDto)
  update_extended_leave_dates: UpdateRecordMyExtendedLeaveDatesDto[];
}
