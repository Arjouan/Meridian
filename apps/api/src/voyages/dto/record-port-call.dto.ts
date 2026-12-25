import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO8601, Matches, ValidateIf } from 'class-validator';

const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const message =
  '$property must be a date and time with a time zone, for example 2026-10-01T08:00:00Z';

// Validates the body of PATCH /voyages/:id/port-calls/:callId.
// A date records the event, null removes it, and a missing field leaves it as it is.
export class RecordPortCallDto {
  @ApiPropertyOptional({ example: '2026-10-01T08:00:00Z', nullable: true, type: String })
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsISO8601({ strict: true }, { message })
  @Matches(DATE_TIME, { message })
  actualArrival?: string | null;

  @ApiPropertyOptional({ example: '2026-10-01T18:00:00Z', nullable: true, type: String })
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsISO8601({ strict: true }, { message })
  @Matches(DATE_TIME, { message })
  actualDeparture?: string | null;
}
