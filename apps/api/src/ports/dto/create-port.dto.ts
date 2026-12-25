// apps/api/src/ports/dto/create-port.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsString, Matches, Max, Min } from 'class-validator';

// Validates the body of POST /ports. Every field is required.
export class CreatePortDto {
  @ApiProperty({ example: 'NLRTM', description: 'UN/LOCODE (5 characters)' })
  @Matches(/^[A-Z]{2}[A-Z2-9]{3}$/, {
    message: 'locode must be 2 letters for the country and 3 for the place, for example NLRTM',
  })
  locode!: string;

  @ApiProperty({ example: 'Port of Rotterdam' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: 'NL', description: 'ISO country code' })
  @Matches(/^[A-Z]{2}$/, { message: 'country must be a 2-letter country code, for example NL' })
  country!: string;

  @ApiProperty({ example: 51.95, description: 'Latitude in degrees' })
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @ApiProperty({ example: 4.14, description: 'Longitude in degrees' })
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;
}