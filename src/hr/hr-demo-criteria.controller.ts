import { Controller, Get, Post, Delete, Body, Param } from '@nestjs/common';
import { HrDemoCriteriaService } from './hr-demo-criteria.service';

@Controller('hr/demo-criteria')
export class HrDemoCriteriaController {
  constructor(private readonly service: HrDemoCriteriaService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Post()
  create(@Body() body: { text: string }) {
    return this.service.create(body.text);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
