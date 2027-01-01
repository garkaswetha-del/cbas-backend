import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

@Entity('hr_interviews')
export class HrInterview {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column() applicant_id: string;

  // Legacy single-round fields — kept for historical rows (backfilled into the
  // written_* fields below) but no longer written to by new code. Written/Oral/Demo
  // are often conducted on different days, so each now gets its own schedule.
  @Column({ type: 'date', nullable: true }) interview_date: string;
  @Column({ nullable: true }) slot_time: string;
  @Column({ nullable: true }) interviewer_name: string;
  @Column({ nullable: true }) scheduled_by: string;
  @Column({ nullable: true, type: 'timestamp' }) scheduled_at: Date | null;
  @Column({ default: false }) candidate_notified: boolean;
  @Column({ nullable: true, type: 'timestamp' }) notified_at: Date | null;
  @Column({ type: 'boolean', nullable: true }) attended: boolean | null;
  @Column({ nullable: true, type: 'text' }) notes: string;

  // ── Written round ──
  @Column({ type: 'date', nullable: true }) written_date: string;
  @Column({ nullable: true }) written_time: string;
  @Column({ nullable: true }) written_interviewer: string;
  @Column({ default: false }) written_notified: boolean;
  @Column({ nullable: true, type: 'timestamp' }) written_notified_at: Date | null;
  @Column({ type: 'boolean', nullable: true }) written_attended: boolean | null;
  @Column({ nullable: true, type: 'text' }) written_notes: string;
  // HR override to unlock Oral even though Written was marked absent
  @Column({ default: false }) written_proceed_anyway: boolean;
  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true }) written_marks: number;
  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true }) written_max: number;
  // data URI — softcopy of the candidate's written-test answer sheet, same pattern as HrApplicant.resume_file
  @Column({ nullable: true, type: 'text' }) written_test_file: string;

  // ── Oral round ──
  @Column({ type: 'date', nullable: true }) oral_date: string;
  @Column({ nullable: true }) oral_time: string;
  @Column({ nullable: true }) oral_interviewer: string;
  @Column({ default: false }) oral_notified: boolean;
  @Column({ nullable: true, type: 'timestamp' }) oral_notified_at: Date | null;
  @Column({ type: 'boolean', nullable: true }) oral_attended: boolean | null;
  @Column({ nullable: true, type: 'text' }) oral_notes: string;
  // Tags picked from the shared HrRemark list (e.g. "Good communication", "Pending") —
  // separate from oral_notes free text; admin can attach more than one over time.
  @Column({ type: 'simple-array', nullable: true }) oral_remarks: string[];
  // HR override to unlock Demo even though Oral was marked absent
  @Column({ default: false }) oral_proceed_anyway: boolean;
  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true }) oral_marks: number;
  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true }) oral_max: number;

  // ── Demo round ──
  @Column({ type: 'date', nullable: true }) demo_date: string;
  @Column({ nullable: true }) demo_time: string;
  @Column({ nullable: true }) demo_interviewer: string;
  @Column({ default: false }) demo_notified: boolean;
  @Column({ nullable: true, type: 'timestamp' }) demo_notified_at: Date | null;
  @Column({ type: 'boolean', nullable: true }) demo_attended: boolean | null;
  @Column({ nullable: true, type: 'text' }) demo_notes: string;
  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true }) demo_marks: number;
  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true }) demo_max: number;
  // Which teacher login (an existing TEACHER account) is assigned to evaluate THIS
  // candidate's demo — distinct from demo_interviewer (free-text display name/batch
  // default). Set, that teacher's login shows a restricted "Demo Evaluation" tab for
  // just this candidate until they submit, via demo_criteria_results below.
  @Column({ nullable: true }) demo_evaluator_user_id: string;
  // {criterionText: boolean} against the shared, HR-editable HrDemoCriterion list —
  // null/unset means not yet submitted by the assigned evaluator.
  @Column({ type: 'jsonb', nullable: true }) demo_criteria_results: Record<string, boolean> | null;

  // pending -> selected | rejected | hold
  @Column({ default: 'pending' }) result: string;

  @CreateDateColumn() created_at: Date;
  @UpdateDateColumn() updated_at: Date;
}
