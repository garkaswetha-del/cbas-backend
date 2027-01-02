import { Controller, Get } from '@nestjs/common';
import { UniformDashboardService } from './uniform-dashboard.service';

@Controller('uniform/dashboard')
export class UniformDashboardController {
  constructor(private readonly service: UniformDashboardService) {}

  @Get('summary')
  summary() {
    return this.service.summary();
  }
}
