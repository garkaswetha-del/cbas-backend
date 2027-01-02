import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

// One row per counter transaction at the main Distribution counter — feeds the
// live Dashboard's Distributed count. student fields are denormalized from
// UniformStudent at submit time so the Dashboard never needs a join.
@Entity('uniform_distributions')
export class UniformDistribution {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column() student_id: string;
  @Column() admission_number: string;
  @Column({ nullable: true }) student_name: string;
  @Column({ nullable: true }) grade: string;

  @Column() entered_by_user_id: string;
  @Column({ nullable: true }) entered_by_name: string;

  @Column({ type: 'date' }) date: string;

  @Column({ default: false }) bookset_collected: boolean;

  // Grey/Nursery uniform
  @Column({ nullable: true }) grey_tshirt_size: string;
  @Column({ nullable: true }) grey_bottom_size: string;
  // House uniform
  @Column({ nullable: true }) house_tshirt_size: string;
  @Column({ nullable: true }) house_bottom_size: string;

  @CreateDateColumn() created_at: Date;
}
