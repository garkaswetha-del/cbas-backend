import { Controller, Get, Query } from '@nestjs/common';
import { HrDashboardService } from './hr-dashboard.service';

@Controller('hr/dashboard')
export class HrDashboardController {
  constructor(private readonly service: HrDashboardService) {}

  @Get('summary')
  getSummary(@Query('batch_id') batch_id?: string) {
    return this.service.getSummary(batch_id);
  }
}
