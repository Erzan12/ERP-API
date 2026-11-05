import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { HrEmployeeActionRecommendationSubject, HrEmployeeActionReviewPath } from "@prisma/client";
import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID } from "class-validator";

export class CreateEmployeeActionsDto {
    @IsUUID()
    @IsNotEmpty()
    @ApiPropertyOptional({
        example: 'Company UUID'
    })
    company_id: string;

    @IsUUID()
    @IsNotEmpty()
    @ApiPropertyOptional({
        example: 'Employee UUID'
    })
    employee_id: string;

    @IsUUID()
    @IsNotEmpty()
    @ApiPropertyOptional({
        example: 'Employee UUID(Recommendation Initiator)'
    })
    initiator_id: string;

    @IsUUID()
    @IsNotEmpty()
    @ApiPropertyOptional({
        example: 'Evaluation UUID'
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
        example: 'Employee recommendation..'
    })
    recommendation: string;

    @IsString()
    @IsOptional()
    @ApiPropertyOptional({
        example: 'Other things e.g recommendation, interest or status'
    })
    others: string;
}