import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { HrErRehabFinalDecisionType } from "@prisma/client";
import { IsDateString, IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, ValidateIf } from "class-validator";

const DECISION_TYPES: HrErRehabFinalDecisionType[] = [
    HrErRehabFinalDecisionType.for_dismissal,
    HrErRehabFinalDecisionType.return_to_work,
];

export class CreateRehabDecisionDto {
    // @IsUUID()
    // @IsNotEmpty()
    // @ApiProperty({
    //     example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    //     description: 'Disciplinary Case UUID',
    // })
    // disciplinary_case_id: string;

    @IsUUID()
    @IsNotEmpty()
    @ApiProperty({
        example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        description: 'Party UUID',
    })
    party_id: string;

    @IsEnum(HrErRehabFinalDecisionType)
    @IsNotEmpty()
    @ApiProperty({ 
        enum: HrErRehabFinalDecisionType 
    })
    final_decision: HrErRehabFinalDecisionType;

    @ValidateIf((o: CreateRehabDecisionDto) =>
        DECISION_TYPES.includes(o.final_decision),
    )
    @IsDateString()
    @IsOptional()
    @ApiProperty({
        required: false,
        example: '2026-09-01T09:00:00.000Z',
        description: 'Required for return_to_work/rehabilitation decisions',
    })
    effectivity_start?: string;

    @ValidateIf((o: CreateRehabDecisionDto) =>
        DECISION_TYPES.includes(o.final_decision),
    )
    @IsDateString()
    @IsOptional()
    @ApiProperty({
        required: false,
        example: '2026-09-05T09:00:00.000Z',
        description: 'Required for return_to_work/rehabilitation decisions',
    })
    effectivity_end?: string;

    @IsOptional()
    @IsString()
    @ApiPropertyOptional({ 
        required: false,
        example: 'Decision Remarks'
    })
    remarks?: string;
}

export class UpdateRehabDecisionDto {
    // @IsUUID()
    // @IsNotEmpty()
    // @ApiProperty({
    //     example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    //     description: 'Disciplinary Case UUID',
    // })
    // disciplinary_case_id: string;

    @IsUUID()
    @IsOptional()
    @ApiPropertyOptional({
        example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        description: 'Party UUID',
    })
    party_id?: string;

    @IsEnum(HrErRehabFinalDecisionType)
    @IsOptional()
    @ApiPropertyOptional({ 
        enum: HrErRehabFinalDecisionType 
    })
    final_decision?: HrErRehabFinalDecisionType;

    @ValidateIf((o: CreateRehabDecisionDto) =>
        DECISION_TYPES.includes(o.final_decision),
    )
    @IsDateString()
    @IsOptional()
    @ApiProperty({
        required: false,
        example: '2026-09-01T09:00:00.000Z',
        description: 'Required for return_to_work/rehabilitation decisions',
    })
    effectivity_start?: string;

    @ValidateIf((o: CreateRehabDecisionDto) =>
        DECISION_TYPES.includes(o.final_decision),
    )
    @IsDateString()
    @IsOptional()
    @ApiProperty({
        required: false,
        example: '2026-09-05T09:00:00.000Z',
        description: 'Required for return_to_work/rehabilitation decisions',
    })
    effectivity_end?: string;

    @IsOptional()
    @IsString()
    @ApiPropertyOptional({ 
        required: false,
        example: 'Decision Remarks'
    })
    remarks?: string;
}