import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class RequirementItemDto {
  @IsUUID('4')
  categoryId!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  itemName!: string;

  @IsInt()
  @Min(1)
  @Max(100000)
  requiredQuantity!: number;

  @IsString()
  @MinLength(1)
  @MaxLength(30)
  unit!: string;
}

export class CreateRequirementDto {
  @IsString()
  @MinLength(3)
  @MaxLength(150)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsDateString()
  requiredBy?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => RequirementItemDto)
  items!: RequirementItemDto[];
}

export class UpdateRequirementDto {
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(150)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsString()
  status?: 'ACTIVE' | 'CLOSED';
}
