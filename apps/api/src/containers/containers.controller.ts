import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser, type SignedInUser } from '../auth/access';
import { HistoryService } from '../history/history.service';
import { ContainersService } from './containers.service';
import { CreateContainerDto } from './dto/create-container.dto';
import { UpdateContainerDto } from './dto/update-container.dto';

// The CONTROLLER maps HTTP routes to service methods. It does no business logic itself.
@ApiTags('containers')
@Controller('containers')
export class ContainersController {
  constructor(
    private readonly containers: ContainersService,
    private readonly history: HistoryService,
  ) {}

  @Get()
  findAll() {
    return this.containers.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.containers.findOne(id);
  }

  /** Who changed what, latest first. Still answers after the record is deleted. */
  @Get(':id/history')
  findHistory(@Param('id') id: string) {
    return this.history.find('CONTAINER', id);
  }

  @Post()
  create(@Body() dto: CreateContainerDto, @CurrentUser() user: SignedInUser) {
    return this.containers.create(dto, user);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateContainerDto,
    @CurrentUser() user: SignedInUser,
  ) {
    return this.containers.update(id, dto, user);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: SignedInUser) {
    return this.containers.remove(id, user);
  }
}
