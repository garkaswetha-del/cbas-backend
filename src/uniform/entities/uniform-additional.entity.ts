import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

// One row per "extra uniform beyond the original set" purchase, logged at the
// Additional Uniform counter. Doesn't feed the Dashboard's Distributed count —
// that only tracks the original Distribution + Exchange counters.
@Entity('uniform_additionals')
export class UniformAdditional {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column() student_id: string;
  @Column() admission_number: string;
  @Column({ nullable: true }) student_name: string;
  @Column({ nullable: true }) grade: string;

  @Column() entered_by_user_id: string;
  @Column({ nullable: true }) entered_by_name: string;

  @Column({ type: 'date' }) date: string;

  // Original uniform collected (restated, same as the Distribution counter)
  @Column({ nullable: true }) original_grey_tshirt_size: string;
  @Column({ nullable: true }) original_grey_bottom_size: string;
  @Column({ nullable: true }) original_house_tshirt_size: string;
  @Column({ nullable: true }) original_house_bottom_size: string;

  // Additional uniforms collected (the actual new purchase this counter logs)
  @Column({ nullable: true }) additional_grey_tshirt_size: string;
  @Column({ nullable: true }) additional_grey_bottom_size: string;
  @Column({ nullable: true }) additional_house_tshirt_size: string;
  @Column({ nullable: true }) additional_house_bottom_size: string;

  @CreateDateColumn() created_at: Date;
}
