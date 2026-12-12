import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

// Shared, editable pool of remark tags (e.g. "Good communication", "Pending") that admins
// pick from when tagging a candidate's oral round — see HrInterview.oral_remarks.
@Entity('hr_remarks')
export class HrRemark {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() text: string;
  @CreateDateColumn() created_at: Date;
}
