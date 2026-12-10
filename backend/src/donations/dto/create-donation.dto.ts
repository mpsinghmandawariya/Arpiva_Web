import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { DonationItemDto } from './donation-item.dto';

export class CreateDonationDto {
  @IsUUID('4', { message: 'Please select a valid verified NGO.' })
  ngoId!: string;

  @IsUUID('4', { message: 'Please select a valid pickup address.' })
  addressId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsDateString({}, { message: 'Please select a valid preferred pickup date.' })
  pickupDate!: string;

  @IsString()
  @MinLength(3, { message: 'Please select a preferred pickup time slot.' })
  @MaxLength(60)
  pickupTimeSlot!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  idempotencyKey?: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Add at least one item to your donation.' })
  @ValidateNested({ each: true })
  @Type(() => DonationItemDto)
  items!: DonationItemDto[];

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  evidenceFileIds?: string[];
}
