import { ApiPropertyOptional } from '@nestjs/swagger';
import { EmployeeType } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString } from 'class-validator';

export class ManagerOvertimeRequestsPaginationDto {
  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ default: '' })
  search?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ default: '' })
  status?: string;

  // @IsOptional()
  // @IsString()
  // @ApiPropertyOptional({ default: '' })
  // groups?: EmployeeType;

  // @IsOptional()
  // @IsBoolean()
  // @Transform(({ value }) => value === 'true')
  // @ApiPropertyOptional({ default: '' })
  // is_active?: boolean;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ example: 'created_at', default: 'created_at' })
  sortBy: string = 'created_at';

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ example: 'desc', default: 'desc' })
  order: 'asc' | 'desc' = 'asc';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @ApiPropertyOptional({ example: 1, default: 1 })
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @ApiPropertyOptional({ example: 10, default: 10 })
  perPage: number = 10;
}

export class ManagerOfficialBusinessRequestsPaginationDto {
  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ default: '' })
  search?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ default: '' })
  status?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ default: '' })
  groups?: EmployeeType;

  // @IsOptional()
  // @IsBoolean()
  // @Transform(({ value }) => value === 'true')
  // @ApiPropertyOptional({ default: '' })
  // is_active?: boolean;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ example: 'created_at', default: 'created_at' })
  sortBy: string = 'created_at';

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ example: 'desc', default: 'desc' })
  order: 'asc' | 'desc' = 'asc';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @ApiPropertyOptional({ example: 1, default: 1 })
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @ApiPropertyOptional({ example: 10, default: 10 })
  perPage: number = 10;
}

export class ManagerUndertimeRequestsPaginationDto {
  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ default: '' })
  search?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ default: '' })
  status?: string;

  // @IsOptional()
  // @IsString()
  // @ApiPropertyOptional({ default: '' })
  // groups?: EmployeeType;

  // @IsOptional()
  // @IsBoolean()
  // @Transform(({ value }) => value === 'true')
  // @ApiPropertyOptional({ default: '' })
  // is_active?: boolean;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ example: 'created_at', default: 'created_at' })
  sortBy: string = 'created_at';

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ example: 'desc', default: 'desc' })
  order: 'asc' | 'desc' = 'asc';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @ApiPropertyOptional({ example: 1, default: 1 })
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @ApiPropertyOptional({ example: 10, default: 10 })
  perPage: number = 10;
}

export class ManagerLeaveRequestPaginationDto {
  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ default: '' })
  search?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ default: '' })
  status?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ default: '' })
  groups?: EmployeeType;

  // @IsOptional()
  // @IsBoolean()
  // @Transform(({ value }) => value === 'true')
  // @ApiPropertyOptional({ default: '' })
  // is_active?: boolean;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ example: 'created_at', default: 'created_at' })
  sortBy: string = 'created_at';

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ example: 'desc', default: 'desc' })
  order: 'asc' | 'desc' = 'asc';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @ApiPropertyOptional({ example: 1, default: 1 })
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @ApiPropertyOptional({ example: 10, default: 10 })
  perPage: number = 10;
}
