import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser, type SignedInUser } from '../auth/access';
import { HistoryService } from '../history/history.service';
import { CreatePortDto } from './dto/create-port.dto';
import { UpdatePortDto } from './dto/update-port.dto';
import { PortsService } from './ports.service';

// The CONTROLLER maps HTTP routes to service methods. It does no business logic itself.
@ApiTags('ports')
@Controller('ports')
export class PortsController {
  constructor(
    private readonly ports: PortsService,
    private readonly history: HistoryService,
  ) {}

  @Get()
  findAll() {
    return this.ports.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ports.findOne(id);
  }

  /** Who changed what, latest first. Still answers after the record is deleted. */
  @Get(':id/history')
  findHistory(@Param('id') id: string) {
    return this.history.find('PORT', id);
  }

  @Post()
  create(@Body() dto: CreatePortDto, @CurrentUser() user: SignedInUser) {
    return this.ports.create(dto, user);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdatePortDto, @CurrentUser() user: SignedInUser) {
    return this.ports.update(id, dto, user);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: SignedInUser) {
    return this.ports.remove(id, user);
  }
}
