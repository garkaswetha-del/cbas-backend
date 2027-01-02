import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UniformStudent } from './entities/uniform-student.entity';

function normaliseKey(k: string) { return k.toLowerCase().replace(/[^a-z0-9]/g, ''); }
function pick(row: any, ...candidates: string[]) {
  for (const c of candidates) {
    const hit = Object.keys(row).find(k => normaliseKey(k) === normaliseKey(c));
    if (hit && row[hit] !== undefined && row[hit] !== null && String(row[hit]).trim() !== '') return String(row[hit]).trim();
  }
  return '';
}
function pickBool(row: any, ...candidates: string[]) {
  const v = pick(row, ...candidates).toLowerCase();
  return v === 'yes' || v === 'y' || v === 'true' || v === 'paid' || v === '1';
}

@Injectable()
export class UniformStudentsService {
  constructor(
    @InjectRepository(UniformStudent)
    private repo: Repository<UniformStudent>,
  ) {}

  async findOne(id: string) {
    const row = await this.repo.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Student not found');
    return row;
  }

  // Primary search — phone number, digits-only comparison so formatting
  // differences (spaces, +91, dashes) don't cause false misses.
  async searchByPhone(phone: string) {
    const digits = (phone || '').replace(/\D/g, '');
    if (!digits) return [];
    return this.repo.createQueryBuilder('s')
      .where(`regexp_replace(s.phone_no, '[^0-9]', '', 'g') LIKE :p`, { p: `%${digits}%` })
      .getMany();
  }

  // Fallback when phone search finds nobody — previous grade/section, as entered
  // in the imported roster (not Student Management's current grade/section).
  async searchByPreviousGradeSection(grade: string, section?: string) {
    const qb = this.repo.createQueryBuilder('s').where('s.previous_grade = :grade', { grade });
    if (section) qb.andWhere('s.previous_section = :section', { section });
    return qb.getMany();
  }

  // Re-importable any time (every few minutes as parents pay) — upserts by
  // admission number, never deletes anything already stored.
  async bulkImport(rows: any[]) {
    let created = 0, updated = 0, skipped = 0;
    for (const row of rows) {
      const admission_number = pick(row, 'admission number', 'admission no', 'admissionnumber', 'admno');
      if (!admission_number) { skipped++; continue; }
      const data: Partial<UniformStudent> = {
        admission_number,
        phone_no: pick(row, 'phone', 'phone no', 'phone number', 'mobile', 'contact', 'contact no'),
        name: pick(row, 'name', 'student name', 'name of the student'),
        grade: pick(row, 'grade', 'class'),
        section: pick(row, 'section'),
        previous_grade: pick(row, 'previous grade', 'previous class', 'prev grade'),
        previous_section: pick(row, 'previous section', 'prev section'),
        study_fees_paid: pickBool(row, 'study fees paid', 'study fee paid', 'fees paid'),
        books_uniforms_paid: pickBool(row, 'books and uniforms paid', 'books uniforms paid', 'books and uniforms payment', 'uniform fees paid'),
      };
      const existing = await this.repo.findOne({ where: { admission_number } });
      if (existing) {
        await this.repo.update(existing.id, data);
        updated++;
      } else {
        await this.repo.save(this.repo.create(data));
        created++;
      }
    }
    return { total: rows.length, created, updated, skipped };
  }
}
