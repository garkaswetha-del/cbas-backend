import { Controller, Get, Post, Body } from '@nestjs/common';
import { UniformAdditionalService } from './uniform-additional.service';

@Controller('uniform/additionals')
export class UniformAdditionalController {
  constructor(private readonly service: UniformAdditionalService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Post()
  create(@Body() body: any) {
    return this.service.create(body);
  }
}
