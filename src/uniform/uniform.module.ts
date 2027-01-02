import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UniformStudent } from './entities/uniform-student.entity';
import { UniformStock } from './entities/uniform-stock.entity';
import { UniformDistribution } from './entities/uniform-distribution.entity';
import { UniformAdditional } from './entities/uniform-additional.entity';
import { UniformExchange } from './entities/uniform-exchange.entity';
import { UniformStudentsService } from './uniform-students.service';
import { UniformStudentsController } from './uniform-students.controller';
import { UniformStockService } from './uniform-stock.service';
import { UniformStockController } from './uniform-stock.controller';
import { UniformDistributionService } from './uniform-distribution.service';
import { UniformDistributionController } from './uniform-distribution.controller';
import { UniformAdditionalService } from './uniform-additional.service';
import { UniformAdditionalController } from './uniform-additional.controller';
import { UniformExchangeService } from './uniform-exchange.service';
import { UniformExchangeController } from './uniform-exchange.controller';
import { UniformDashboardService } from './uniform-dashboard.service';
import { UniformDashboardController } from './uniform-dashboard.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([UniformStudent, UniformStock, UniformDistribution, UniformAdditional, UniformExchange]),
  ],
  controllers: [
    UniformStudentsController, UniformStockController, UniformDistributionController,
    UniformAdditionalController, UniformExchangeController, UniformDashboardController,
  ],
  providers: [
    UniformStudentsService, UniformStockService, UniformDistributionService,
    UniformAdditionalService, UniformExchangeService, UniformDashboardService,
  ],
})
export class UniformModule {}
