import { Entity, PrimaryGeneratedColumn, Column, UpdateDateColumn } from 'typeorm';

// One row per grade — entered manually by the Stock Manager login, shown on the
// Dashboard next to the live Distributed count.
@Entity('uniform_stock')
export class UniformStock {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  grade: string;

  @Column({ default: 0 })
  bookset_packed: number;

  @UpdateDateColumn() updated_at: Date;
}
