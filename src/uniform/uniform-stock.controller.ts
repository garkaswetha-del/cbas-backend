import { Controller, Get, Patch, Body } from '@nestjs/common';
import { UniformStockService } from './uniform-stock.service';

@Controller('uniform/stock')
export class UniformStockController {
  constructor(private readonly service: UniformStockService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Patch()
  setPacked(@Body() body: { grade: string; bookset_packed: number }) {
    return this.service.setPacked(body.grade, body.bookset_packed);
  }
}
