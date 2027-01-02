import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

// One row per uniform size exchange, logged at the Exchange counter.
@Entity('uniform_exchanges')
export class UniformExchange {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column() student_id: string;
  @Column() admission_number: string;
  @Column({ nullable: true }) student_name: string;
  @Column({ nullable: true }) grade: string;

  @Column() entered_by_user_id: string;
  @Column({ nullable: true }) entered_by_name: string;

  @Column({ type: 'date' }) date: string;

  // What they originally collected
  @Column({ nullable: true }) original_grey_tshirt_size: string;
  @Column({ nullable: true }) original_grey_bottom_size: string;
  @Column({ nullable: true }) original_house_tshirt_size: string;
  @Column({ nullable: true }) original_house_bottom_size: string;

  // What they're exchanging it for
  @Column({ nullable: true }) new_grey_tshirt_size: string;
  @Column({ nullable: true }) new_grey_bottom_size: string;
  @Column({ nullable: true }) new_house_tshirt_size: string;
  @Column({ nullable: true }) new_house_bottom_size: string;

  @Column({ default: false }) exchange_given: boolean;

  @CreateDateColumn() created_at: Date;
}
