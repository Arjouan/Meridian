import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsDateString, IsOptional, IsString, ValidateNested } from 'class-validator';
import { CreatePortCallDto, CreateVoyageDto } from './create-voyage.dto';

export class UpdatePortCallDto extends CreatePortCallDto {
  @ApiPropertyOptional({ description: 'Id of the port call to change. Leave out to add a new one.' })
  @IsOptional()
  @IsString()
  id?: string;
}

// PartialType makes every field of CreateVoyageDto optional — exactly what a PATCH update needs.
export class UpdateVoyageDto extends PartialType(OmitType(CreateVoyageDto, ['portCalls'] as const)) {
  @ApiPropertyOptional({
    type: [UpdatePortCallDto],
    description:
      'The whole list of port calls. Calls sent with their id are changed and keep their recorded ' +
      'times; calls left out are removed, which is refused if they have recorded times.',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UpdatePortCallDto)
  portCalls?: UpdatePortCallDto[];

  @ApiPropertyOptional({
    description: 'The updatedAt you last read. The change is refused (409) if the voyage changed since.',
  })
  @IsOptional()
  @IsDateString()
  updatedAt?: string;
}
