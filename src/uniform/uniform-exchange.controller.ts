import { Controller, Get, Post, Body } from '@nestjs/common';
import { UniformExchangeService } from './uniform-exchange.service';

@Controller('uniform/exchanges')
export class UniformExchangeController {
  constructor(private readonly service: UniformExchangeService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Post()
  create(@Body() body: any) {
    return this.service.create(body);
  }
}
