import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { HrBatch } from './entities/hr-batch.entity';
import { HrApplicant } from './entities/hr-applicant.entity';

@Injectable()
export class HrBatchesService {
  constructor(
    @InjectRepository(HrBatch) private repo: Repository<HrBatch>,
    @InjectRepository(HrApplicant) private applicantRepo: Repository<HrApplicant>,
  ) {}

  async findAll() {
    const batches = await this.repo.find({ order: { start_date: 'DESC', created_at: 'DESC' } });
    const counts = await this.applicantRepo
      .createQueryBuilder('a')
      .select('a.batch_id', 'batch_id')
      .addSelect('COUNT(*)', 'count')
      .where('a.batch_id IS NOT NULL')
      .groupBy('a.batch_id')
      .getRawMany();
    const countMap: Record<string, number> = {};
    counts.forEach(c => { countMap[c.batch_id] = +c.count; });
    return batches.map(b => ({ ...b, candidate_count: countMap[b.id] || 0 }));
  }

  async findOne(id: string) {
    const batch = await this.repo.findOne({ where: { id } });
    if (!batch) throw new NotFoundException('Batch not found');
    return batch;
  }

  create(data: Partial<HrBatch>) {
    return this.repo.save(this.repo.create(data));
  }

  async update(id: string, data: Partial<HrBatch>) {
    await this.findOne(id);
    await this.repo.update(id, data);
    return this.findOne(id);
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.applicantRepo.update({ batch_id: id }, { batch_id: null as any });
    await this.repo.delete(id);
    return { success: true };
  }
}
