import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { HrInterview } from './entities/hr-interview.entity';
import { HrApplicant } from './entities/hr-applicant.entity';
import { HrInductionVideo } from './entities/hr-induction-video.entity';
import { HrInductionProgress } from './entities/hr-induction-progress.entity';
import { UsersService } from '../users/users.service';
import axios from 'axios';

function autoPassword(name: string): string {
  const first = (name || 'candidate').trim().split(/\s+/)[0] || 'candidate';
  return first + Math.floor(1000 + Math.random() * 9000);
}

// This backend is the shared HR home for both campuses. A candidate whose
// `branch` is Nanjangudu (or unset) onboards locally, same as always. A
// candidate whose branch is a different campus onboards over HTTP against
// that campus's own backend instead, so their login/induction lives there.
const REMOTE_BRANCH_API: Record<string, string> = {
  'KR Nagar': process.env.KR_NAGAR_API_URL || 'https://heartfelt-friendship-production.up.railway.app',
};

@Injectable()
export class HrInterviewsService {
  constructor(
    @InjectRepository(HrInterview)
    private repo: Repository<HrInterview>,
    @InjectRepository(HrApplicant)
    private applicantRepo: Repository<HrApplicant>,
    @InjectRepository(HrInductionVideo)
    private videoRepo: Repository<HrInductionVideo>,
    @InjectRepository(HrInductionProgress)
    private progressRepo: Repository<HrInductionProgress>,
    private usersService: UsersService,
  ) {}

  private async getApplicant(applicant_id: string) {
    const a = await this.applicantRepo.findOne({ where: { id: applicant_id } });
    if (!a) throw new NotFoundException('Applicant not found');
    return a;
  }

  async findByDate(date?: string) {
    const qb = this.repo.createQueryBuilder('i').leftJoinAndMapOne('i.applicant', HrApplicant, 'a', 'a.id = i.applicant_id');
    if (date) qb.andWhere('i.interview_date = :date', { date });
    qb.orderBy('i.interview_date', 'ASC').addOrderBy('i.slot_time', 'ASC');
    return qb.getMany();
  }

  // Counts per date, for the "how many interviews on this date" filter view
  async countsByDate() {
    return this.repo
      .createQueryBuilder('i')
      .select('i.interview_date', 'interview_date')
      .addSelect('COUNT(*)', 'count')
      .where('i.interview_date IS NOT NULL')
      .groupBy('i.interview_date')
      .orderBy('i.interview_date', 'ASC')
      .getRawMany();
  }

  async findByApplicant(applicant_id: string) {
    return this.repo.find({ where: { applicant_id }, order: { created_at: 'DESC' } });
  }

  // Candidate demo(s) assigned to this teacher that they haven't submitted yet — drives
  // the restricted "Demo Evaluation" tab that appears/disappears on their own login.
  async findDemoAssignedPending(user_id: string) {
    return this.repo
      .createQueryBuilder('i')
      .leftJoinAndMapOne('i.applicant', HrApplicant, 'a', 'a.id = i.applicant_id')
      .where('i.demo_evaluator_user_id = :user_id', { user_id })
      .andWhere('i.demo_criteria_results IS NULL')
      .getMany();
  }

  // Written/Oral/Demo are each scheduled, notified, and marked attended independently —
  // they're often conducted on different days, and the next round only opens up in
  // the UI once the previous one's attendance has been recorded.
  async schedule(data: { applicant_id: string; round: 'written' | 'oral' | 'demo'; interview_date: string; slot_time?: string; interviewer_name?: string; scheduled_by?: string; demo_evaluator_user_id?: string }) {
    const applicant = await this.getApplicant(data.applicant_id);
    const existing = await this.repo.findOne({ where: { applicant_id: data.applicant_id } });
    const patch: Partial<HrInterview> = {
      [`${data.round}_date`]: data.interview_date,
      [`${data.round}_time`]: data.slot_time,
      [`${data.round}_interviewer`]: data.interviewer_name,
    } as any;
    // Demo round: the "interviewer" IS the assigned evaluator teacher — set both
    // together at scheduling time instead of assigning the evaluator separately later.
    if (data.round === 'demo' && data.demo_evaluator_user_id !== undefined) {
      (patch as any).demo_evaluator_user_id = data.demo_evaluator_user_id;
    }
    let interview: HrInterview;
    if (existing) {
      await this.repo.update(existing.id, patch);
      interview = (await this.repo.findOne({ where: { id: existing.id } }))!;
    } else {
      interview = await this.repo.save(this.repo.create({
        applicant_id: data.applicant_id,
        scheduled_by: data.scheduled_by,
        scheduled_at: new Date(),
        ...patch,
      }));
    }
    await this.applicantRepo.update(applicant.id, { stage: 'interview_scheduled' });
    return interview;
  }

  async markNotified(id: string, round: 'written' | 'oral' | 'demo') {
    await this.repo.update(id, { [`${round}_notified`]: true, [`${round}_notified_at`]: new Date() } as any);
    return this.repo.findOne({ where: { id } });
  }

  async markAttendance(id: string, round: 'written' | 'oral' | 'demo', attended: boolean) {
    const interview = await this.repo.findOne({ where: { id } });
    if (!interview) throw new NotFoundException('Interview not found');
    await this.repo.update(id, { [`${round}_attended`]: attended } as any);
    await this.applicantRepo.update(interview.applicant_id, { stage: 'interviewed' });
    return this.repo.findOne({ where: { id } });
  }

  // HR override to unlock the next round even though this one was marked absent
  // (e.g. the candidate had a valid reason and is being allowed to reschedule).
  async setProceedAnyway(id: string, round: 'written' | 'oral', value: boolean) {
    await this.repo.update(id, { [`${round}_proceed_anyway`]: value } as any);
    return this.repo.findOne({ where: { id } });
  }

  async saveScores(id: string, scores: {
    written_marks?: number; written_max?: number; written_notes?: string;
    oral_marks?: number; oral_max?: number; oral_notes?: string; oral_remarks?: string[];
    demo_marks?: number; demo_max?: number; demo_notes?: string;
  }) {
    await this.repo.update(id, scores);
    return this.repo.findOne({ where: { id } });
  }

  // Marks the interview result. On "selected": creates a login for the candidate
  // (role: teacher, is_inducting: true) and assigns every active induction video.
  async decide(id: string, result: 'selected' | 'rejected' | 'hold', email?: string) {
    const interview = await this.repo.findOne({ where: { id } });
    if (!interview) throw new NotFoundException('Interview not found');
    const applicant = await this.getApplicant(interview.applicant_id);

    await this.repo.update(id, { result });

    if (result === 'rejected') {
      await this.applicantRepo.update(applicant.id, { stage: 'rejected' });
      return { result, applicant_id: applicant.id };
    }
    if (result === 'hold') {
      return { result, applicant_id: applicant.id };
    }

    // Selected — create their account if one doesn't already exist yet
    let userId = applicant.user_id;
    let tempPassword: string | undefined;
    if (!userId) {
      const loginEmail = email || applicant.email;
      if (!loginEmail) throw new NotFoundException('No email on file for this candidate — add one before selecting');

      const remoteUrl = applicant.branch ? REMOTE_BRANCH_API[applicant.branch] : undefined;
      if (remoteUrl) {
        // Cross-branch: the candidate applied to a different campus than the one
        // hosting shared HR — their login + induction must live on THAT campus's
        // own backend, not here.
        const res = await axios.post(`${remoteUrl}/hr/induction/onboard`, {
          name: applicant.name || 'New Teacher',
          email: loginEmail,
          qualification: applicant.qualification,
          phone: applicant.contact_no,
          subjects: applicant.subject_applied_for ? [applicant.subject_applied_for] : undefined,
        });
        userId = res.data?.user_id;
        tempPassword = res.data?.temp_password;
        await this.applicantRepo.update(applicant.id, { user_id: userId, stage: 'selected' });
      } else {
        // Local onboarding — this campus (or no branch set), unchanged behavior
        tempPassword = autoPassword(applicant.name || 'candidate');
        const created = await this.usersService.create({
          name: applicant.name || 'New Teacher',
          email: loginEmail,
          password: tempPassword,
          role: 'teacher',
          qualification: applicant.qualification,
          phone: applicant.contact_no,
          subjects: applicant.subject_applied_for ? [applicant.subject_applied_for] : undefined,
        } as any);
        userId = (created as any).id;
        await this.usersService.update(userId!, { is_inducting: true });
        await this.applicantRepo.update(applicant.id, { user_id: userId, stage: 'selected' });

        // Auto-assign every active induction video
        const videos = await this.videoRepo.find({ where: { is_active: true } });
        const now = new Date();
        for (const v of videos) {
          const dueAt = v.due_days ? new Date(now.getTime() + v.due_days * 86400000) : null;
          await this.progressRepo.save(this.progressRepo.create({
            user_id: userId!, video_id: v.id, assigned_at: now, due_at: dueAt,
          }));
        }
      }
    } else {
      await this.applicantRepo.update(applicant.id, { stage: 'selected' });
    }

    // Appointment letter is no longer auto-generated here — HR generates it
    // manually from the Joining step once the candidate has actually joined.
    return { result, applicant_id: applicant.id, user_id: userId, temp_password: tempPassword };
  }
}
