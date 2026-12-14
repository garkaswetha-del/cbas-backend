import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

// Shared, HR-editable checklist shown to whichever teacher is assigned to evaluate a
// candidate's demo lesson — see HrInterview.demo_criteria_results.
@Entity('hr_demo_criteria')
export class HrDemoCriterion {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() text: string;
  @CreateDateColumn() created_at: Date;
}
