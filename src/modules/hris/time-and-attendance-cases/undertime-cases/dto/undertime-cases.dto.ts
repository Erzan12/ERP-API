import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsDateString, IsNotEmpty, IsOptional, IsString, IsUUID, Matches } from "class-validator";

export class CreateUndertimeRequestDto {
    @IsUUID()
    @IsNotEmpty()
    @ApiProperty({
        example: 'Employee UUID',
    })
    employee_id: string;

    @IsUUID()
    @IsOptional()
    @ApiPropertyOptional({
        example: 'User Location UUID',
    })
    user_location_id: string;

    @IsDateString()
    @IsNotEmpty()
    @ApiProperty({
        example: '2026-05-08',
    })
    undertime_date: string;

    @IsOptional()
    @Matches(/^([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/)
    @ApiProperty({
        example: '18:00:00',
    })
    time_from?: string;

    @IsOptional()
    @Matches(/^([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/)
    @ApiProperty({
        example: '22:00:00',
    })
    time_to?: string;

    @IsString()
    @IsNotEmpty()
    @ApiProperty({
        example: 'Reason of undertime',
    })
    reason: string;

    @IsNotEmpty()
    @IsUUID()
    @ApiProperty({
        example: 'User UUID for undertime request verifier',
    })
    verifier_id: string;

    @IsNotEmpty()
    @IsUUID()
    @ApiProperty({
        example: 'User UUID for undertime request approver',
    })
    approver_id: string;
}

export class UpdateUndertimeRequestDto {
    @IsUUID()
    @IsOptional()
    @ApiPropertyOptional({
        example: 'Employee UUID',
    })
    employee_id?: string;

    @IsUUID()
    @IsOptional()
    @ApiPropertyOptional({
        example: 'User Location UUID',
    })
    user_location_id: string;

    @IsDateString()
    @IsOptional()
    @ApiPropertyOptional({
        example: '2026-05-08',
    })
    undertime_date?: string;

    @IsOptional()
    @Matches(/^([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/)
    @ApiPropertyOptional({
        example: '18:00:00',
    })
    time_from?: string;

    @IsOptional()
    @Matches(/^([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/)
    @ApiPropertyOptional({
        example: '22:00:00',
    })
    time_to?: string;

    @IsString()
    @IsOptional()
    @ApiPropertyOptional({
        example: 'Reason of undertime',
    })
    reason?: string;

    @IsOptional()
    @IsUUID()
    @ApiProperty({
        example: 'User UUID for undertime request verifier',
    })
    verifier_id?: string;

    @IsOptional()
    @IsUUID()
    @ApiPropertyOptional({
        example: 'User UUID for undertime request approver',
    })
    approver_id?: string;
}