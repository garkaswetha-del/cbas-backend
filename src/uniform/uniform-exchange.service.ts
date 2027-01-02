import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UniformExchange } from './entities/uniform-exchange.entity';
import { UniformStudent } from './entities/uniform-student.entity';

@Injectable()
export class UniformExchangeService {
  constructor(
    @InjectRepository(UniformExchange)
    private repo: Repository<UniformExchange>,
    @InjectRepository(UniformStudent)
    private studentRepo: Repository<UniformStudent>,
  ) {}

  findAll() {
    return this.repo.find({ order: { created_at: 'DESC' } });
  }

  // No fee-paid gate here — an exchange just swaps the size of something the
  // student already collected (and already paid for) at Distribution.
  async create(data: {
    student_id: string; entered_by_user_id: string; entered_by_name?: string; date: string;
    original_grey_tshirt_size?: string; original_grey_bottom_size?: string; original_house_tshirt_size?: string; original_house_bottom_size?: string;
    new_grey_tshirt_size?: string; new_grey_bottom_size?: string; new_house_tshirt_size?: string; new_house_bottom_size?: string;
    exchange_given?: boolean;
  }) {
    const student = await this.studentRepo.findOne({ where: { id: data.student_id } });
    if (!student) throw new NotFoundException('Student not found');
    return this.repo.save(this.repo.create({
      ...data,
      student_id: student.id,
      admission_number: student.admission_number,
      student_name: student.name,
      grade: student.grade,
    }));
  }
}
