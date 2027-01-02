import { Controller, Get, Post, Body } from '@nestjs/common';
import { UniformDistributionService } from './uniform-distribution.service';

@Controller('uniform/distributions')
export class UniformDistributionController {
  constructor(private readonly service: UniformDistributionService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Post()
  create(@Body() body: any) {
    return this.service.create(body);
  }
}
