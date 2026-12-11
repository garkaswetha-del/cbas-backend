import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

// A group of candidates interviewed together, with a default interviewer per round so
// HR doesn't retype the same name for every candidate — still overridable per candidate
// in hr_interviews if a specific round needs a different interviewer.
@Entity('hr_batches')
export class HrBatch {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column() name: string;
  @Column({ nullable: true, type: 'date' }) start_date: string;
  @Column({ nullable: true, type: 'date' }) end_date: string;

  @Column({ nullable: true }) written_interviewer: string;
  @Column({ nullable: true }) oral_interviewer: string;
  @Column({ nullable: true }) demo_interviewer: string;

  @CreateDateColumn() created_at: Date;
}
