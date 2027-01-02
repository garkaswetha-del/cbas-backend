import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

// The roster this module searches against — populated purely via repeated Excel
// re-import (every few minutes, as parents pay at school), never from the Student
// entity, since that has no fee-payment info. admission_number is the upsert key;
// phone_no is the primary search field at the distribution counters.
@Entity('uniform_students')
export class UniformStudent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  admission_number: string;

  @Column({ nullable: true })
  phone_no: string;

  @Column({ nullable: true })
  name: string;

  @Column({ nullable: true })
  grade: string;

  @Column({ nullable: true })
  section: string;

  // Fallback search criteria when a student can't be found by phone number.
  @Column({ nullable: true })
  previous_grade: string;

  @Column({ nullable: true })
  previous_section: string;

  @Column({ default: false })
  study_fees_paid: boolean;

  @Column({ default: false })
  books_uniforms_paid: boolean;

  @CreateDateColumn() created_at: Date;
  @UpdateDateColumn() updated_at: Date;
}
