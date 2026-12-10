import { ItemCondition } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class DonationItemDto {
  @IsUUID('4', { message: 'Valid category ID is required.' })
  categoryId!: string;

  @IsString()
  @MinLength(2, { message: 'Item name must be at least 2 characters.' })
  @MaxLength(120)
  itemName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  description?: string;

  @IsInt({ message: 'Quantity must be a whole number.' })
  @Min(1, { message: 'Quantity must be at least 1.' })
  @Max(10000)
  quantity!: number;

  @IsString()
  @MinLength(1)
  @MaxLength(30)
  unit!: string;

  @IsEnum(ItemCondition, { message: 'Condition must be NEW, GOOD, or USABLE.' })
  condition!: ItemCondition;
}
