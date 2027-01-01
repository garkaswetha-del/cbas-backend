import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

// Every field but the stage/shortlist bookkeeping is nullable — if a resume
// doesn't have it, we just leave it blank rather than blocking the row.
@Entity('hr_applicants')
export class HrApplicant {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ nullable: true }) name: string;
  @Column({ nullable: true }) email: string;
  @Column({ nullable: true }) contact_no: string;
  @Column({ nullable: true, type: 'text' }) address: string;
  @Column({ nullable: true }) locality: string;

  @Column({ nullable: true }) qualification: string;
  @Column({ type: 'decimal', precision: 4, scale: 1, nullable: true }) experience_years: number;
  @Column({ nullable: true, type: 'text' }) experience_detail: string;
  @Column({ nullable: true, type: 'text' }) skills: string;

  @Column({ nullable: true }) guardian_name: string;
  @Column({ nullable: true }) religion: string;
  @Column({ nullable: true }) caste: string;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true }) previous_salary: number;
  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true }) expected_salary: number;
  @Column({ nullable: true }) subject_applied_for: string;
  // One or more of Foundation / Preparatory / Middle / Secondary — a teacher covering grades 8
  // and 9, for instance, spans both Middle and Secondary. Scopes AI-generated NCF interview
  // questions. simple-array stores this as comma-separated text — a single value round-trips
  // identically to the old plain-string column, so no migration was needed for existing rows.
  @Column({ type: 'simple-array', nullable: true }) school_stage: string[];
  // Finer-grained than school_stage (e.g. "Grade 3" within Preparatory) — same
  // canonical grade sequence used by grade-prior-marks/grade-subjects elsewhere.
  @Column({ type: 'simple-array', nullable: true }) grade: string[];
  // Which campus this candidate applied to — "Nanjangudu" or "KR Nagar". This backend is the
  // shared HR home for both; on selection, Nanjangudu candidates onboard locally, KR Nagar
  // candidates onboard via a cross-branch API call to that campus's own backend.
  @Column({ nullable: true }) branch: string;

  // Groups candidates interviewed together so interviewers don't need to be re-typed per
  // candidate — see HrBatch for the default interviewer roster this pulls from.
  // Superseded by batch_date below (kept, unused, so existing assignments aren't lost).
  @Column({ nullable: true }) batch_id: string;
  // Replaces batch_id/HrBatch — grouping candidates interviewed together is now just a
  // plain date HR assigns directly, no separate named-batch entity needed.
  @Column({ nullable: true, type: 'date' }) batch_date: string;

  @Column({ nullable: true }) source_portal: string;
  // data URI (same pattern the app already uses for photos) — survives redeploys, no object storage needed
  @Column({ nullable: true, type: 'text' }) resume_file: string;
  // data URI, uploaded once at application stage — shown everywhere the candidate appears
  // through the rest of the hiring process (interviews, induction, joining).
  @Column({ nullable: true, type: 'text' }) photo: string;
  // data URI — softcopy of the candidate's filled paper application form, same pattern as resume_file
  @Column({ nullable: true, type: 'text' }) application_form_file: string;
  // base64 PDF, same data-URI pattern — auto-generated the moment a candidate is selected
  @Column({ nullable: true, type: 'text' }) appointment_letter: string;
  @Column({ type: 'jsonb', default: {} }) extra_json: Record<string, any>;

  @Column({ default: false }) is_shortlisted: boolean;
  @Column({ nullable: true }) shortlisted_by: string;
  @Column({ nullable: true, type: 'timestamp' }) shortlisted_at: Date | null;
  @Column({ nullable: true, type: 'text' }) shortlist_notes: string;

  // Application-stage verification checks — each manually ticked by admin, with
  // its own free-text comment.
  @Column({ default: false }) background_verified: boolean;
  @Column({ nullable: true, type: 'text' }) background_verified_notes: string;
  @Column({ default: false }) salary_slip_verified: boolean;
  @Column({ nullable: true, type: 'text' }) salary_slip_verified_notes: string;
  @Column({ default: false }) previous_employer_verified: boolean;
  @Column({ nullable: true, type: 'text' }) previous_employer_verified_notes: string;

  // applied -> shortlisted -> interview_scheduled -> interviewed -> selected|rejected -> hired
  @Column({ default: 'applied' }) stage: string;
  // set once "Select" creates their induction/teacher login
  @Column({ nullable: true }) user_id: string;

  // Manual admin override of induction completion — null means "go by video
  // completion" (the default); true/false means the admin has overridden it and
  // that decides the final status regardless of video progress.
  @Column({ type: 'boolean', nullable: true }) induction_override: boolean | null;

  // Set manually by HR once the candidate has actually reported for duty — separate
  // from "selected" (the interview decision) since there's often a gap between the
  // two. The appointment letter is only generated once this is ticked.
  @Column({ default: false }) joined: boolean;
  @Column({ type: 'date', nullable: true }) joining_date: string;

  @CreateDateColumn() created_at: Date;
  @UpdateDateColumn() updated_at: Date;
}
