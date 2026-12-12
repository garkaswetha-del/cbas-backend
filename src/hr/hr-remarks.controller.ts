import { Controller, Get, Post, Delete, Body, Param } from '@nestjs/common';
import { HrRemarksService } from './hr-remarks.service';

@Controller('hr/remarks')
export class HrRemarksController {
  constructor(private readonly service: HrRemarksService) {}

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
