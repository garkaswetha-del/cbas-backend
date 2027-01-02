import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UniformStock } from './entities/uniform-stock.entity';
import { UniformDistribution } from './entities/uniform-distribution.entity';
import { GRADES, normalizeGrade } from './uniform-grades';

@Injectable()
export class UniformDashboardService {
  constructor(
    @InjectRepository(UniformStock)
    private stockRepo: Repository<UniformStock>,
    @InjectRepository(UniformDistribution)
    private distributionRepo: Repository<UniformDistribution>,
  ) {}

  // Per-grade Stock vs Distributed — "sold" and "distributed" are the same thing
  // here, since a bookset/uniform only counts once a counter actually hands it
  // over and ticks the collected box (not just once fees are paid).
  async summary() {
    const stock = await this.stockRepo.find();
    const distributions = await this.distributionRepo.find();

    const stockByGrade = new Map(stock.map(s => [s.grade, s.bookset_packed]));
    const rows = GRADES.map(grade => ({
      grade,
      bookset_packed: stockByGrade.get(grade) || 0,
      bookset_distributed: 0,
      uniforms_distributed: 0,
    }));
    const rowByGrade = new Map(rows.map(r => [r.grade, r]));

    for (const d of distributions) {
      const grade = normalizeGrade(d.grade);
      const row = rowByGrade.get(grade);
      if (!row) continue;
      if (d.bookset_collected) row.bookset_distributed++;
      if (d.grey_tshirt_size || d.grey_bottom_size || d.house_tshirt_size || d.house_bottom_size) row.uniforms_distributed++;
    }

    return { rows, lastUpdated: new Date().toISOString() };
  }
}
