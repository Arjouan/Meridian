import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser, type SignedInUser } from '../auth/access';
import { HistoryService } from '../history/history.service';
import { VoyagesService } from './voyages.service';
import { CreateVoyageDto } from './dto/create-voyage.dto';
import { UpdateVoyageDto } from './dto/update-voyage.dto';
import { RecordPortCallDto } from './dto/record-port-call.dto';

// The CONTROLLER maps HTTP routes to service methods. It does no business logic itself.
@ApiTags('voyages')
@Controller('voyages')
export class VoyagesController {
  constructor(
    private readonly voyages: VoyagesService,
    private readonly history: HistoryService,
  ) {}

  @Get()
  findAll() {
    return this.voyages.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.voyages.findOne(id);
  }

  /** Who changed what, latest first. Still answers after the record is deleted. */
  @Get(':id/history')
  findHistory(@Param('id') id: string) {
    return this.history.find('VOYAGE', id);
  }

  @Post()
  create(@Body() dto: CreateVoyageDto, @CurrentUser() user: SignedInUser) {
    return this.voyages.create(dto, user);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateVoyageDto, @CurrentUser() user: SignedInUser) {
    return this.voyages.update(id, dto, user);
  }

  // Records, corrects or removes the actual times of one port call, and changes nothing else.
  @Patch(':id/port-calls/:callId')
  recordPortCall(
    @Param('id') id: string,
    @Param('callId') callId: string,
    @Body() dto: RecordPortCallDto,
    @CurrentUser() user: SignedInUser,
  ) {
    return this.voyages.recordPortCall(id, callId, dto, user);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: SignedInUser) {
    return this.voyages.remove(id, user);
  }
}
