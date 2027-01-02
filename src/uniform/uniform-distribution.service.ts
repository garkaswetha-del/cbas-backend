import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UniformDistribution } from './entities/uniform-distribution.entity';
import { UniformStudent } from './entities/uniform-student.entity';

@Injectable()
export class UniformDistributionService {
  constructor(
    @InjectRepository(UniformDistribution)
    private repo: Repository<UniformDistribution>,
    @InjectRepository(UniformStudent)
    private studentRepo: Repository<UniformStudent>,
  ) {}

  findAll() {
    return this.repo.find({ order: { created_at: 'DESC' } });
  }

  async create(data: {
    student_id: string; entered_by_user_id: string; entered_by_name?: string; date: string;
    bookset_collected?: boolean;
    grey_tshirt_size?: string; grey_bottom_size?: string; house_tshirt_size?: string; house_bottom_size?: string;
  }) {
    const student = await this.studentRepo.findOne({ where: { id: data.student_id } });
    if (!student) throw new NotFoundException('Student not found');
    // Server-side safety net — the UI already blocks this, but don't trust the client alone.
    if (!student.study_fees_paid || !student.books_uniforms_paid) {
      throw new BadRequestException('Both study fees and books/uniforms fees must be paid before distribution');
    }
    return this.repo.save(this.repo.create({
      ...data,
      student_id: student.id,
      admission_number: student.admission_number,
      student_name: student.name,
      grade: student.grade,
    }));
  }
}
