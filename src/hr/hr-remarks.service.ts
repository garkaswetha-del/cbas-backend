import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { HrRemark } from './entities/hr-remark.entity';

@Injectable()
export class HrRemarksService {
  constructor(@InjectRepository(HrRemark) private repo: Repository<HrRemark>) {}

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
