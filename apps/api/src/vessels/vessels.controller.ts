import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser, type SignedInUser } from '../auth/access';
import { HistoryService } from '../history/history.service';
import { CreateVesselDto } from './dto/create-vessel.dto';
import { UpdateVesselDto } from './dto/update-vessel.dto';
import { VesselsService } from './vessels.service';

// The CONTROLLER maps HTTP routes to service methods. It does no business logic itself.
// These five methods are the standard REST "CRUD" set.
@ApiTags('vessels')
@Controller('vessels')
export class VesselsController {
  constructor(
    private readonly vessels: VesselsService,
    private readonly history: HistoryService,
  ) {}

  @Get()
  findAll() {
    return this.vessels.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.vessels.findOne(id);
  }

  /** Who changed what, latest first. Still answers after the record is deleted. */
  @Get(':id/history')
  findHistory(@Param('id') id: string) {
    return this.history.find('VESSEL', id);
  }

  @Post()
  create(@Body() dto: CreateVesselDto, @CurrentUser() user: SignedInUser) {
    return this.vessels.create(dto, user);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateVesselDto, @CurrentUser() user: SignedInUser) {
    return this.vessels.update(id, dto, user);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: SignedInUser) {
    return this.vessels.remove(id, user);
  }
}
