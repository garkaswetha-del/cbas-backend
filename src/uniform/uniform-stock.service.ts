import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UniformStock } from './entities/uniform-stock.entity';
import { GRADES } from './uniform-grades';

@Injectable()
export class UniformStockService {
  constructor(
    @InjectRepository(UniformStock)
    private repo: Repository<UniformStock>,
  ) {}

  // Always returns one row per canonical grade, creating any missing ones as 0 —
  // so the Stock Manager screen always shows the full grade list to fill in.
  async findAll() {
    const existing = await this.repo.find();
    const byGrade = new Map(existing.map(r => [r.grade, r]));
    const missing = GRADES.filter(g => !byGrade.has(g));
    if (missing.length) {
      await this.repo.save(missing.map(g => this.repo.create({ grade: g, bookset_packed: 0 })));
    }
    return this.repo.find({ order: { grade: 'ASC' } });
  }

  async setPacked(grade: string, bookset_packed: number) {
    const existing = await this.repo.findOne({ where: { grade } });
    if (existing) {
      await this.repo.update(existing.id, { bookset_packed });
      return this.repo.findOne({ where: { id: existing.id } });
    }
    return this.repo.save(this.repo.create({ grade, bookset_packed }));
  }
}
