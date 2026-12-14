import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { HrDemoCriterion } from './entities/hr-demo-criterion.entity';

@Injectable()
export class HrDemoCriteriaService {
  constructor(@InjectRepository(HrDemoCriterion) private repo: Repository<HrDemoCriterion>) {}

  findAll() {
    return this.repo.find({ order: { created_at: 'ASC' } });
  }

  create(text: string) {
    return this.repo.save(this.repo.create({ text }));
  }

  async remove(id: string) {
    await this.repo.delete(id);
    return { deleted: true };
  }
}
