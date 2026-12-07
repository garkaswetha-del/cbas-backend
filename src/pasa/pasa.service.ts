import { Injectable, BadRequestException } from '@nestjs/common';
import { normalizeSubject } from '../common/utils';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { ExamConfig } from './entities/exam-config.entity/exam-config.entity';
import { ExamMarks } from './entities/exam-marks.entity/exam-marks.entity';
import { Student } from '../students/entities/student.entity/student.entity';
import { SectionsService } from '../sections/sections.service';
import { GradeSubjectsService } from '../grade-subjects/grade-subjects.service';
import { GradePriorMarks } from '../grade-prior-marks/entities/grade-prior-marks.entity';

const safeNum = (v: any) => (v === null || v === undefined || v === '' ? null : +v);
const avg = (arr: number[]) => arr.length ? +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2) : 0;

const EXAM_ORDER = ['FA1', 'FA2', 'SA1', 'FA3', 'FA4', 'SA2', 'Custom'];
const PASS_THRESHOLD = 33;
const FA_TYPES = ['FA1', 'FA2', 'FA3', 'FA4'];
const SA_TYPES = ['SA1', 'SA2'];

function pearsonCorrelation(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 2) return null;
  const mx = avg(xs), my = avg(ys);
  let num = 0, dx2 = 0, dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx, dy = ys[i] - my;
    num += dx * dy; dx2 += dx * dx; dy2 += dy * dy;
  }
  if (dx2 === 0 || dy2 === 0) return null;
  return +(num / Math.sqrt(dx2 * dy2)).toFixed(3);
}

function previousAcademicYear(year: string): string {
  const startYr = parseInt((year || '').split('-')[0], 10);
  if (!startYr) return year;
  const prevStart = startYr - 1;
  return `${prevStart}-${String(prevStart + 1).slice(2)}`;
}

// A/M/E report bands: A <33, M2 33-<60, M1 60-<80 (Total M = M1+M2), E2 80-<90, E1 90-100 (Total E = E1+E2).
function getAMEBands(percentages: number[]) {
  const total = percentages.length;
  const pct = (n: number) => (total ? +((n / total) * 100).toFixed(2) : 0);
  const countIn = (lo: number, hi: number, inclusiveHi = false) =>
    percentages.filter(p => p >= lo && (inclusiveHi ? p <= hi : p < hi)).length;

  const aCount = countIn(0, PASS_THRESHOLD);
  const m2Count = countIn(PASS_THRESHOLD, 60);
  const m1Count = countIn(60, 80);
  const e2Count = countIn(80, 90);
  const e1Count = countIn(90, 100, true);
  const mCount = m1Count + m2Count;
  const eCount = e1Count + e2Count;

  return {
    total,
    A: { label: `A (<${PASS_THRESHOLD}%)`, count: aCount, percentage: pct(aCount) },
    M2: { label: 'M2 (33-<60%)', count: m2Count, percentage: pct(m2Count) },
    M1: { label: 'M1 (60-<80%)', count: m1Count, percentage: pct(m1Count) },
    totalM: { label: 'Total M', count: mCount, percentage: pct(mCount) },
    E2: { label: 'E2 (80-<90%)', count: e2Count, percentage: pct(e2Count) },
    E1: { label: 'E1 (90-100%)', count: e1Count, percentage: pct(e1Count) },
    totalE: { label: 'Total E', count: eCount, percentage: pct(eCount) },
  };
}

// Placeholder/seed data left in the system under grades like "DEMO-G3" with fake
// "X Demo" students — must never be mixed into real aggregate analytics.
const isRealGrade = (grade: string) => !grade?.startsWith('DEMO');

// Per-subject A/M/E (each subject's own band breakdown — the standard school-report form).
function getAMEBandsPerSubject(marks: { subject: string; percentage: any }[]) {
  const subjects = [...new Set(marks.map(m => m.subject))].sort();
  return subjects.map(subject => ({
    subject,
    ...getAMEBands(marks.filter(m => m.subject === subject).map(m => +(m.percentage ?? 0))),
  }));
}

// Per-student overall A/M/E (each student counted once, banded by their average % across all their subjects).
function getAMEBandsPerStudent(marks: { student_id: string; percentage: any }[]) {
  const byStudent: Record<string, number[]> = {};
  marks.forEach(m => { (byStudent[m.student_id] ||= []).push(+(m.percentage ?? 0)); });
  const studentAverages = Object.values(byStudent).map(scores => avg(scores));
  return getAMEBands(studentAverages);
}

// Per-student average across whatever marks are passed in (already scoped to
// school/grade/section by the caller) — used for toppers / needs-attention lists.
function getStudentRankings(marks: ExamMarks[], topN = 10) {
  const byStudent: Record<string, { student_id: string; student_name: string; grade: string; section: string; scores: number[] }> = {};
  marks.forEach(m => {
    if (!byStudent[m.student_id]) {
      byStudent[m.student_id] = { student_id: m.student_id, student_name: m.student_name, grade: m.grade, section: m.section, scores: [] };
    }
    byStudent[m.student_id].scores.push(+(m.percentage ?? 0));
  });
  const ranked = Object.values(byStudent)
    .map(s => ({
      student_id: s.student_id, student_name: s.student_name, grade: s.grade, section: s.section,
      avg: avg(s.scores), subjects_count: s.scores.length,
    }))
    .sort((a, b) => b.avg - a.avg);
  return {
    total_students: ranked.length,
    toppers: ranked.slice(0, topN),
    needsAttention: ranked.filter(r => r.avg < PASS_THRESHOLD).sort((a, b) => a.avg - b.avg).slice(0, topN),
  };
}

@Injectable()
export class PasaService {
  constructor(
    @InjectRepository(ExamConfig) private configRepo: Repository<ExamConfig>,
    @InjectRepository(ExamMarks) private marksRepo: Repository<ExamMarks>,
    @InjectRepository(Student) private studentRepo: Repository<Student>,
    @InjectRepository(GradePriorMarks) private priorMarksRepo: Repository<GradePriorMarks>,
    private sectionsService: SectionsService,
    private gradeSubjectsService: GradeSubjectsService,
  ) {}

  // ── EXAM CONFIG ──────────────────────────────────────────────

  async saveExamConfig(data: {
    academic_year: string;
    exam_type: string;
    grade: string;
    section: string;
    subject: string;
    teacher_id: string;
    teacher_name: string;
    competencies: { competency_id: string; competency_code: string; competency_name: string; max_marks: number }[];
    exam_date?: string;
    description?: string;
  }) {
    const sectionValid = await this.sectionsService.validate(data.grade, data.section, data.academic_year);
    if (!sectionValid) throw new BadRequestException(`Section '${data.section}' does not exist for ${data.grade} in ${data.academic_year}`);

    const gradeSubjects = await this.gradeSubjectsService.getAll();
    const allowedSubjects = gradeSubjects[data.grade] || [];
    if (!allowedSubjects.includes(data.subject)) {
      throw new BadRequestException(`Subject '${data.subject}' is not configured for ${data.grade} in the Subjects module`);
    }

    const total_marks = data.competencies.reduce((sum, c) => sum + (+c.max_marks || 0), 0);

    // Check if config already exists for this exam
    const existing = await this.configRepo.findOne({
      where: {
        academic_year: data.academic_year,
        exam_type: data.exam_type,
        grade: data.grade,
        section: data.section,
        subject: data.subject,
        teacher_id: data.teacher_id,
      }
    });

    if (existing) {
      await this.configRepo.update(existing.id, {
        competencies: data.competencies as any,
        total_marks,
        exam_date: data.exam_date,
        description: data.description,
      });
      return { success: true, config_id: existing.id, message: 'Config updated' };
    }

    const config = this.configRepo.create({ ...data, total_marks, competencies: data.competencies as any });
    const saved = await this.configRepo.save(config);
    return { success: true, config_id: saved.id, message: 'Config created' };
  }

  async getExamConfigs(teacher_id: string, academic_year: string) {
    const configs = await this.configRepo.find({
      where: { teacher_id, academic_year, is_active: true },
      order: { created_at: 'DESC' },
    });
    return { configs };
  }

  async getExamConfigById(id: string) {
    return this.configRepo.findOne({ where: { id } });
  }

  async getExamConfigForEntry(grade: string, section: string, subject: string, exam_type: string, academic_year: string) {
    return this.configRepo.createQueryBuilder('c')
      .where('LOWER(c.grade) = LOWER(:grade)', { grade })
      .andWhere('LOWER(c.section) = LOWER(:section)', { section })
      .andWhere('c.subject = :subject', { subject: normalizeSubject(subject) })
      .andWhere('c.exam_type = :exam_type', { exam_type })
      .andWhere('c.academic_year = :academic_year', { academic_year })
      .andWhere('c.is_active = true')
      .getOne();
  }

  async getAllConfigsForGradeSection(grade: string, section: string, academic_year: string) {
    const query = this.configRepo.createQueryBuilder('c')
      .where('c.academic_year = :academic_year', { academic_year })
      .andWhere('c.is_active = :active', { active: true });
    if (grade) query.andWhere('LOWER(c.grade) = LOWER(:grade)', { grade });
    if (section) query.andWhere('LOWER(c.section) = LOWER(:section)', { section });
    query.orderBy('c.grade', 'ASC').addOrderBy('c.subject', 'ASC').addOrderBy('c.exam_type', 'ASC');
    const configs = await query.getMany();
    return { configs };
  }

  async deleteExamConfig(id: string) {
    await this.configRepo.update(id, { is_active: false });
    return { success: true };
  }

  // ── MARKS ENTRY ──────────────────────────────────────────────

  async saveMarks(data: {
    exam_config_id: string;
    grade: string;
    section: string;
    subject: string;
    exam_type: string;
    academic_year: string;
    teacher_id: string;
    entries: {
      student_id: string;
      student_name: string;
      roll_number?: string;
      is_absent?: boolean;
      competency_scores: {
        competency_id: string;
        competency_code: string;
        competency_name: string;
        marks_obtained: number | null;
        max_marks: number;
      }[];
    }[];
  }) {
    const sectionValid = await this.sectionsService.validate(data.grade, data.section, data.academic_year);
    if (!sectionValid) throw new BadRequestException(`Section '${data.section}' does not exist for ${data.grade} in ${data.academic_year}`);

    let saved = 0;
    for (const entry of data.entries) {
      // Calculate totals
      let total_obtained = 0;
      let total_max = 0;
      const scores = entry.competency_scores.map(cs => {
        const mo = entry.is_absent ? null : safeNum(cs.marks_obtained);
        const mm = +cs.max_marks;
        const pct = mo !== null && mm > 0 ? +((mo / mm) * 100).toFixed(2) : null;
        if (mo !== null) total_obtained += mo;
        total_max += mm;
        return { ...cs, marks_obtained: mo, percentage: pct };
      });
      const percentage = !entry.is_absent && total_max > 0
        ? +((total_obtained / total_max) * 100).toFixed(2) : null;

      // Find existing record
      const existing = await this.marksRepo.findOne({
        where: {
          student_id: entry.student_id,
          exam_config_id: data.exam_config_id,
          academic_year: data.academic_year,
          is_active: true,
        }
      });

      if (existing) {
        await this.marksRepo.update(existing.id, {
          competency_scores: scores as any,
          total_obtained: entry.is_absent ? null : total_obtained,
          total_max,
          percentage,
          is_absent: entry.is_absent || false,
          roll_number: entry.roll_number,
        });
      } else {
        await this.marksRepo.save(this.marksRepo.create({
          student_id: entry.student_id,
          student_name: entry.student_name,
          roll_number: entry.roll_number,
          grade: data.grade,
          section: data.section,
          subject: data.subject,
          exam_type: data.exam_type,
          academic_year: data.academic_year,
          exam_config_id: data.exam_config_id,
          teacher_id: data.teacher_id,
          competency_scores: scores as any,
          total_obtained: entry.is_absent ? null : total_obtained,
          total_max,
          percentage,
          is_absent: entry.is_absent || false,
        }));
      }
      saved++;
    }
    return { success: true, saved };
  }

  async getMarksForEntry(exam_config_id: string, grade: string, section: string) {
    // Derive academic_year from the exam config so we can join enrollments
    const config = await this.configRepo.findOne({ where: { id: exam_config_id } });
    const academic_year = (config as any)?.academic_year;
    let students: any[];
    if (academic_year) {
      students = await this.studentRepo.manager.query(`
        SELECT s.* FROM students s
        INNER JOIN student_enrollments e ON e.student_id = s.id
        WHERE LOWER(e.class) = LOWER($1) AND LOWER(e.section) = LOWER($2) AND e.academic_year = $3
        ORDER BY s.name ASC
      `, [grade, section, academic_year]);
    } else {
      students = await this.studentRepo
        .createQueryBuilder('s')
        .where('LOWER(s.current_class) = LOWER(:grade)', { grade })
        .andWhere('LOWER(s.section) = LOWER(:section)', { section })
        .andWhere('s.is_active = true')
        .orderBy('s.name', 'ASC')
        .getMany();
    }

    // Get existing marks — use case-insensitive lookup to match student query
    const marks = await this.marksRepo.createQueryBuilder('m')
      .where('m.exam_config_id = :exam_config_id', { exam_config_id })
      .andWhere('LOWER(m.grade) = LOWER(:grade)', { grade })
      .andWhere('LOWER(m.section) = LOWER(:section)', { section })
      .andWhere('m.is_active = true')
      .getMany();

    const marksMap: Record<string, any> = {};
    marks.forEach(m => { marksMap[m.student_id] = m; });

    return {
      students: students.map(s => ({
        student_id: s.id,
        student_name: s.name,
        admission_no: s.admission_no,
        existing_marks: marksMap[s.id] || null,
      }))
    };
  }

  async getMarksTable(grade: string, section: string, exam_type: string, academic_year: string, subject?: string) {
    const where: any = { grade, section, exam_type, academic_year, is_active: true };
    if (subject) where.subject = subject;
    const marks = await this.marksRepo.find({ where, order: { student_name: 'ASC' } });
    return { marks };
  }

  // ── STUDENT FULL REPORT (all subjects for one exam) ──────────

  async getStudentExamReport(student_id: string, academic_year: string, exam_type?: string) {
    const where: any = { student_id, academic_year, is_active: true };
    if (exam_type) where.exam_type = exam_type;
    const marks = await this.marksRepo.find({ where, order: { subject: 'ASC' } });
    return { marks };
  }

  // ── DASHBOARD: SECTION ───────────────────────────────────────

  async getSectionDashboard(grade: string, section: string, academic_year: string, exam_type?: string) {
    const where: any = { grade, section, academic_year, is_active: true };
    if (exam_type) where.exam_type = exam_type;
    const allMarks = await this.marksRepo.find({ where });

    const subjects = [...new Set(allMarks.map(m => m.subject))].sort();
    const students = [...new Set(allMarks.map(m => m.student_id))];

    // Per subject summary
    const subjectSummary = subjects.map(sub => {
      const allSubjectMarks = allMarks.filter(m => m.subject === sub);
      const subMarks = allSubjectMarks.filter(m => !m.is_absent && m.percentage !== null);
      const pcts = subMarks.map(m => +(m.percentage ?? 0));
      const compMap: Record<string, number[]> = {};
      // Initialize all competencies from any record (including absent) so none are silently omitted
      allSubjectMarks.forEach(m => {
        (m.competency_scores as any[]).forEach((cs: any) => {
          if (!compMap[cs.competency_code]) compMap[cs.competency_code] = [];
        });
      });
      subMarks.forEach(m => {
        (m.competency_scores as any[]).forEach((cs: any) => {
          if (cs.marks_obtained !== null && cs.max_marks > 0) {
            compMap[cs.competency_code].push((cs.marks_obtained / cs.max_marks) * 100);
          }
        });
      });
      const competencyAvgs = Object.entries(compMap).map(([code, vals]) => ({
        code, avg: vals.length > 0 ? avg(vals) : 0,
      }));
      return {
        subject: sub,
        avg_percentage: avg(pcts),
        assessed: subMarks.length,
        total_students: students.length,
        competency_avgs: competencyAvgs,
      };
    });

    const assessedAll = allMarks.filter(m => !m.is_absent && m.percentage !== null);
    const overall_avg = avg(assessedAll.map(m => +(m.percentage ?? 0)));
    const pass_rate = assessedAll.length
      ? +((assessedAll.filter(m => +(m.percentage ?? 0) >= PASS_THRESHOLD).length / assessedAll.length) * 100).toFixed(2)
      : 0;

    const allExamTypesForSection = exam_type
      ? await this.marksRepo.find({ where: { grade, section, academic_year, is_active: true } })
      : allMarks;
    const examTypeTrend = EXAM_ORDER
      .map(et => {
        const em = allExamTypesForSection.filter(m => m.exam_type === et && !m.is_absent && m.percentage !== null);
        return em.length ? { exam_type: et, avg: avg(em.map(m => +(m.percentage ?? 0))), count: em.length } : null;
      })
      .filter((x): x is { exam_type: string; avg: number; count: number } => x !== null);

    const rankedSubjects = [...subjectSummary].sort((a, b) => b.avg_percentage - a.avg_percentage);
    const amePerStudent = getAMEBandsPerStudent(assessedAll);
    const amePerSubject = getAMEBandsPerSubject(assessedAll);
    const { total_students: uniqueStudents, toppers, needsAttention } = getStudentRankings(assessedAll, 10);

    // Full per-student ranking with a per-subject breakdown — what the class teacher's
    // own "Student Rankings" table renders (one row per student, not just top/bottom N).
    const studentSubjectMap: Record<string, { student_id: string; student_name: string; subjects: Record<string, { percentage: number | null; is_absent: boolean }> }> = {};
    allMarks.forEach(m => {
      if (!studentSubjectMap[m.student_id]) {
        studentSubjectMap[m.student_id] = { student_id: m.student_id, student_name: m.student_name, subjects: {} };
      }
      studentSubjectMap[m.student_id].subjects[m.subject] = {
        percentage: m.is_absent || m.percentage === null ? null : +m.percentage,
        is_absent: m.is_absent,
      };
    });
    const students_ranked = Object.values(studentSubjectMap)
      .map(s => {
        const vals = Object.values(s.subjects).filter(v => !v.is_absent && v.percentage !== null).map(v => v.percentage as number);
        return { ...s, grand_percentage: avg(vals) };
      })
      .sort((a, b) => b.grand_percentage - a.grand_percentage)
      .map((s, i) => ({ ...s, rank: i + 1 }));

    // Advancing/retracting vs the immediately preceding exam type (only meaningful for a single selected exam)
    let advancing: { student_name: string; change: number }[] = [];
    let retracting: { student_name: string; change: number }[] = [];
    if (exam_type) {
      const idx = EXAM_ORDER.indexOf(exam_type);
      if (idx > 0) {
        const prevExamType = EXAM_ORDER[idx - 1];
        const prevMarks = await this.marksRepo.find({ where: { grade, section, academic_year, exam_type: prevExamType, is_active: true } });
        const prevByStudent: Record<string, number[]> = {};
        prevMarks.filter(m => !m.is_absent && m.percentage !== null).forEach(m => { (prevByStudent[m.student_id] ||= []).push(+(m.percentage ?? 0)); });
        students_ranked.forEach(s => {
          const prevVals = prevByStudent[s.student_id];
          if (!prevVals?.length) return;
          const change = +(s.grand_percentage - avg(prevVals)).toFixed(2);
          if (change > 0) advancing.push({ student_name: s.student_name, change });
          else if (change < 0) retracting.push({ student_name: s.student_name, change });
        });
        advancing.sort((a, b) => b.change - a.change);
        retracting.sort((a, b) => a.change - b.change);
      }
    }

    return {
      grade, section, academic_year, exam_type, subjects, subjectSummary,
      unique_students_assessed: uniqueStudents,
      total_students: students.length,
      section_avg: overall_avg,
      students_ranked, advancing, retracting,
      overall_avg, pass_rate, amePerStudent, amePerSubject, examTypeTrend,
      strongest_subject: rankedSubjects[0] ? { subject: rankedSubjects[0].subject, avg: rankedSubjects[0].avg_percentage } : null,
      weakest_subject: rankedSubjects[rankedSubjects.length - 1] ? { subject: rankedSubjects[rankedSubjects.length - 1].subject, avg: rankedSubjects[rankedSubjects.length - 1].avg_percentage } : null,
      toppers, needsAttention,
    };
  }

  // ── DASHBOARD: SCHOOL ────────────────────────────────────────

  async getSchoolDashboard(academic_year: string, exam_type?: string, gradesFilter?: string[]) {
    const where: any = { academic_year, is_active: true };
    if (exam_type) where.exam_type = exam_type;
    if (gradesFilter?.length) where.grade = In(gradesFilter);
    const allMarks = (await this.marksRepo.find({ where })).filter(m => isRealGrade(m.grade));

    const grades = [...new Set(allMarks.map(m => m.grade))].sort();
    const subjects = [...new Set(allMarks.map(m => m.subject))].sort();
    const assessed = allMarks.filter(m => !m.is_absent && m.percentage !== null);

    const gradeSummary = grades
      .map(grade => {
        const gm = assessed.filter(m => m.grade === grade);
        return { grade, avg: avg(gm.map(m => +(m.percentage ?? 0))), count: gm.length };
      })
      .sort((a, b) => b.avg - a.avg);

    const subjectSummary = subjects
      .map(sub => {
        const sm = assessed.filter(m => m.subject === sub);
        return { subject: sub, avg: avg(sm.map(m => +(m.percentage ?? 0))), count: sm.length };
      })
      .sort((a, b) => b.avg - a.avg);

    // Is a subject weak school-wide, or only in specific grades?
    const subjectDifficultyByGrade = subjects.map(subject => {
      const gradeAvgs = grades
        .map(grade => {
          const vals = assessed.filter(m => m.subject === subject && m.grade === grade).map(m => +(m.percentage ?? 0));
          return { grade, avg: vals.length ? avg(vals) : null, count: vals.length };
        })
        .filter(g => g.count > 0);
      const avgs = gradeAvgs.map(g => g.avg as number);
      return {
        subject, gradeAvgs,
        overallAvg: avg(avgs),
        weakEverywhere: avgs.length > 0 && avgs.every(a => a < 60),
      };
    }).sort((a, b) => a.overallAvg - b.overallAvg);

    // Overall average and pass rate across every assessed entry
    const overall_avg = avg(assessed.map(m => +(m.percentage ?? 0)));
    const pass_rate = assessed.length
      ? +((assessed.filter(m => +(m.percentage ?? 0) >= PASS_THRESHOLD).length / assessed.length) * 100).toFixed(2)
      : 0;

    // Trend across exam types for the year (ignores the exam_type filter — this IS the exam-type breakdown)
    const examTypeWhere: any = { academic_year, is_active: true };
    if (gradesFilter?.length) examTypeWhere.grade = In(gradesFilter);
    const allMarksAllExamTypes = exam_type
      ? (await this.marksRepo.find({ where: examTypeWhere })).filter(m => isRealGrade(m.grade))
      : allMarks;
    const examTypeTrend = EXAM_ORDER
      .map(et => {
        const em = allMarksAllExamTypes.filter(m => m.exam_type === et && !m.is_absent && m.percentage !== null);
        return em.length ? { exam_type: et, avg: avg(em.map(m => +(m.percentage ?? 0))), count: em.length } : null;
      })
      .filter((x): x is { exam_type: string; avg: number; count: number } => x !== null);

    // Year-over-year: per subject, compare this year's avg (across grades that have both years) to last year's
    const priorYear = previousAcademicYear(academic_year);
    const priorWhere: any = { academic_year: priorYear };
    if (gradesFilter?.length) priorWhere.grade = In(gradesFilter);
    const priorRows = await this.priorMarksRepo.find({ where: priorWhere });
    const gradeSubjectAvgThisYear: Record<string, number[]> = {};
    assessed.forEach(m => {
      const key = `${m.grade}|${m.subject}`;
      (gradeSubjectAvgThisYear[key] ||= []).push(+(m.percentage ?? 0));
    });
    const yoySubjectMap: Record<string, { this_year: number[]; prior_year: number[] }> = {};
    priorRows.forEach(p => {
      const key = `${p.grade}|${p.subject}`;
      const thisYearVals = gradeSubjectAvgThisYear[key];
      if (!thisYearVals?.length) return; // only compare where we have both years for that grade+subject
      if (!yoySubjectMap[p.subject]) yoySubjectMap[p.subject] = { this_year: [], prior_year: [] };
      yoySubjectMap[p.subject].this_year.push(avg(thisYearVals));
      yoySubjectMap[p.subject].prior_year.push(+p.average_percentage);
    });
    const yearOverYear = Object.entries(yoySubjectMap).map(([subject, { this_year, prior_year }]) => {
      const thisYearAvg = avg(this_year);
      const priorYearAvg = avg(prior_year);
      return { subject, this_year: thisYearAvg, prior_year: priorYearAvg, delta: +(thisYearAvg - priorYearAvg).toFixed(2) };
    }).sort((a, b) => a.delta - b.delta);

    // School-wide weakest competencies
    const compMap: Record<string, { subject: string; avgs: number[] }> = {};
    allMarks.filter(m => !m.is_absent).forEach(m => {
      (m.competency_scores as any[]).forEach((cs: any) => {
        const key = cs.competency_code;
        if (!compMap[key]) compMap[key] = { subject: m.subject, avgs: [] };
        if (cs.marks_obtained !== null && cs.max_marks > 0) {
          compMap[key].avgs.push((cs.marks_obtained / cs.max_marks) * 100);
        }
      });
    });
    const weakCompetencies = Object.entries(compMap)
      .map(([code, { subject, avgs: vals }]) => ({ code, subject, avg: avg(vals) }))
      .filter(c => c.avg < 60)
      .sort((a, b) => a.avg - b.avg)
      .slice(0, 20);

    const amePerStudent = getAMEBandsPerStudent(assessed);
    const amePerSubject = getAMEBandsPerSubject(assessed);
    const { total_students, toppers, needsAttention } = getStudentRankings(assessed, 15);

    // FA-vs-SA correlation: does formative performance predict summative performance?
    // Needs every exam type regardless of the exam_type filter, so re-fetch if one was applied.
    const correlationWhere: any = { academic_year, is_active: true };
    if (gradesFilter?.length) correlationWhere.grade = In(gradesFilter);
    const allMarksForCorrelation = exam_type
      ? (await this.marksRepo.find({ where: correlationWhere })).filter(m => isRealGrade(m.grade))
      : allMarks;
    const byStudentFA: Record<string, number[]> = {};
    const byStudentSA: Record<string, number[]> = {};
    allMarksForCorrelation.filter(m => !m.is_absent && m.percentage !== null).forEach(m => {
      const p = +(m.percentage ?? 0);
      if (FA_TYPES.includes(m.exam_type)) (byStudentFA[m.student_id] ||= []).push(p);
      if (SA_TYPES.includes(m.exam_type)) (byStudentSA[m.student_id] ||= []).push(p);
    });
    const pairedStudentIds = Object.keys(byStudentFA).filter(id => byStudentSA[id]?.length);
    const faAvgs = pairedStudentIds.map(id => avg(byStudentFA[id]));
    const saAvgs = pairedStudentIds.map(id => avg(byStudentSA[id]));
    const faVsSaCorrelation = {
      students_with_both: pairedStudentIds.length,
      correlation: pairedStudentIds.length >= 2 ? pearsonCorrelation(faAvgs, saAvgs) : null,
      note: pairedStudentIds.length < 2 ? 'Not enough students have both FA and SA marks recorded yet to compute a correlation.' : null,
    };

    return {
      academic_year, exam_type,
      scoped_to_grades: gradesFilter?.length ? gradesFilter : null,
      total_entries: allMarks.length,
      unique_students_assessed: total_students,
      overall_avg, pass_rate, amePerStudent, amePerSubject,
      strongest_subject: subjectSummary[0] ?? null,
      weakest_subject: subjectSummary[subjectSummary.length - 1] ?? null,
      strongest_grade: gradeSummary[0] ?? null,
      weakest_grade: gradeSummary[gradeSummary.length - 1] ?? null,
      examTypeTrend, yearOverYear, priorYear,
      subjectDifficultyByGrade, faVsSaCorrelation,
      toppers, needsAttention,
      gradeSummary, subjectSummary, weakCompetencies,
    };
  }

  // ── CUSTOM MARK-RANGE QUERY (any level: school/grade/section/subject) ──

  async getMarkRangeCount(params: {
    academic_year: string;
    min: number;
    max: number;
    exam_type?: string;
    grade?: string;
    section?: string;
    subject?: string;
  }) {
    const { academic_year, min, max, exam_type, grade, section, subject } = params;
    const where: any = { academic_year, is_active: true };
    if (exam_type) where.exam_type = exam_type;
    if (grade) where.grade = grade;
    if (section) where.section = section;
    if (subject) where.subject = subject;
    const allMarks = (await this.marksRepo.find({ where })).filter(m => isRealGrade(m.grade));
    const assessed = allMarks.filter(m => !m.is_absent && m.percentage !== null);
    const inRange = assessed.filter(m => +(m.percentage ?? 0) >= min && +(m.percentage ?? 0) <= max);
    return {
      min, max,
      count_in_range: inRange.length,
      total_assessed: assessed.length,
      percentage: assessed.length ? +((inRange.length / assessed.length) * 100).toFixed(2) : 0,
      students: inRange.map(m => ({
        student_id: m.student_id, student_name: m.student_name,
        grade: m.grade, section: m.section, subject: m.subject,
        percentage: m.percentage,
      })),
    };
  }

  // ── DASHBOARD: GRADE ─────────────────────────────────────────

  async getGradeDashboard(grade: string, academic_year: string, exam_type?: string) {
    const where: any = { grade, academic_year, is_active: true };
    if (exam_type) where.exam_type = exam_type;
    const allMarks = await this.marksRepo.find({ where });
    const assessed = allMarks.filter(m => !m.is_absent && m.percentage !== null);

    const sections = [...new Set(allMarks.map(m => m.section))].sort();
    const subjects = [...new Set(allMarks.map(m => m.subject))].sort();

    const sectionSummary = sections
      .map(sec => {
        const sm = assessed.filter(m => m.section === sec);
        return { section: sec, avg: avg(sm.map(m => +(m.percentage ?? 0))), count: sm.length };
      })
      .sort((a, b) => b.avg - a.avg);

    const subjectSummary = subjects
      .map(sub => {
        const sm = assessed.filter(m => m.subject === sub);
        return { subject: sub, avg: avg(sm.map(m => +(m.percentage ?? 0))), count: sm.length };
      })
      .sort((a, b) => b.avg - a.avg);

    const overall_avg = avg(assessed.map(m => +(m.percentage ?? 0)));
    const pass_rate = assessed.length
      ? +((assessed.filter(m => +(m.percentage ?? 0) >= PASS_THRESHOLD).length / assessed.length) * 100).toFixed(2)
      : 0;

    // Trend across exam types for this grade (ignores the exam_type filter)
    const allExamTypesForGrade = exam_type
      ? await this.marksRepo.find({ where: { grade, academic_year, is_active: true } })
      : allMarks;
    const examTypeTrend = EXAM_ORDER
      .map(et => {
        const em = allExamTypesForGrade.filter(m => m.exam_type === et && !m.is_absent && m.percentage !== null);
        return em.length ? { exam_type: et, avg: avg(em.map(m => +(m.percentage ?? 0))), count: em.length } : null;
      })
      .filter((x): x is { exam_type: string; avg: number; count: number } => x !== null);

    // Year-over-year vs this grade's prior-year average, per subject
    const priorYear = previousAcademicYear(academic_year);
    const priorRows = await this.priorMarksRepo.find({ where: { academic_year: priorYear, grade } });
    const thisYearBySubject: Record<string, number[]> = {};
    assessed.forEach(m => { (thisYearBySubject[m.subject] ||= []).push(+(m.percentage ?? 0)); });
    const yearOverYear = priorRows
      .filter(p => thisYearBySubject[p.subject]?.length)
      .map(p => {
        const thisYearAvg = avg(thisYearBySubject[p.subject]);
        return { subject: p.subject, this_year: thisYearAvg, prior_year: +p.average_percentage, delta: +(thisYearAvg - +p.average_percentage).toFixed(2) };
      })
      .sort((a, b) => a.delta - b.delta);

    // Most-improved section: current selected exam type vs the one immediately before it
    let mostImprovedSections: { section: string; previous_avg: number; current_avg: number; delta: number }[] | null = null;
    let mostImprovedNote: string | null = null;
    if (exam_type) {
      const idx = EXAM_ORDER.indexOf(exam_type);
      if (idx > 0) {
        const prevExamType = EXAM_ORDER[idx - 1];
        const currentBySection: Record<string, number[]> = {};
        const prevBySection: Record<string, number[]> = {};
        allExamTypesForGrade.filter(m => !m.is_absent && m.percentage !== null).forEach(m => {
          const p = +(m.percentage ?? 0);
          if (m.exam_type === exam_type) (currentBySection[m.section] ||= []).push(p);
          if (m.exam_type === prevExamType) (prevBySection[m.section] ||= []).push(p);
        });
        const sectionsWithBoth = Object.keys(currentBySection).filter(s => prevBySection[s]?.length);
        if (sectionsWithBoth.length) {
          mostImprovedSections = sectionsWithBoth
            .map(section => {
              const previous_avg = avg(prevBySection[section]);
              const current_avg = avg(currentBySection[section]);
              return { section, previous_avg, current_avg, delta: +(current_avg - previous_avg).toFixed(2) };
            })
            .sort((a, b) => b.delta - a.delta);
        } else {
          mostImprovedNote = `No section has marks recorded for both ${prevExamType} and ${exam_type} yet.`;
        }
      } else {
        mostImprovedNote = `${exam_type} is the first exam type of the year — nothing to compare it against.`;
      }
    } else {
      mostImprovedNote = 'Select a specific exam type (not "All") to see section improvement vs the previous exam.';
    }

    const amePerStudent = getAMEBandsPerStudent(assessed);
    const amePerSubject = getAMEBandsPerSubject(assessed);
    const { total_students, toppers, needsAttention } = getStudentRankings(assessed, 10);

    return {
      grade, academic_year, exam_type,
      total_entries: allMarks.length,
      unique_students_assessed: total_students,
      overall_avg, pass_rate, amePerStudent, amePerSubject,
      strongest_subject: subjectSummary[0] ?? null,
      weakest_subject: subjectSummary[subjectSummary.length - 1] ?? null,
      examTypeTrend, yearOverYear, priorYear,
      mostImprovedSections, mostImprovedNote,
      toppers, needsAttention,
      sectionSummary, subjectSummary,
    };
  }

  // ── ALERTS: CONSECUTIVE DECLINE ──────────────────────────────

  async getConsecutiveDeclineAlerts(academic_year: string, grade?: string, section?: string) {
    const where: any = { academic_year, is_active: true };
    if (grade) where.grade = grade;
    if (section) where.section = section;
    const allMarks = (await this.marksRepo.find({ where })).filter(m => isRealGrade(m.grade));

    // Group by student + subject + competency_code
    const map: Record<string, { student_name: string; grade: string; section: string; subject: string; exams: { exam_type: string; pct: number }[] }> = {};

    allMarks.filter(m => !m.is_absent).forEach(m => {
      (m.competency_scores as any[]).forEach((cs: any) => {
        if (cs.marks_obtained === null || cs.max_marks === 0) return;
        const key = `${m.student_id}__${m.subject}__${cs.competency_code}`;
        if (!map[key]) map[key] = {
          student_name: m.student_name,
          grade: m.grade, section: m.section,
          subject: m.subject, exams: [],
        };
        map[key].exams.push({
          exam_type: m.exam_type,
          pct: +((cs.marks_obtained / cs.max_marks) * 100).toFixed(2),
        });
      });
    });

    const alerts: any[] = [];
    for (const [key, data] of Object.entries(map)) {
      const competency_code = key.split('__')[2];
      // Sort exams in order
      const sorted = data.exams.sort((a, b) => {
        const ai = EXAM_ORDER.indexOf(a.exam_type);
        const bi = EXAM_ORDER.indexOf(b.exam_type);
        return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
      });
      if (sorted.length < 2) continue;

      let alerted = false;
      // Check for 2 consecutive declines across 3 exams
      for (let i = 0; i <= sorted.length - 3; i++) {
        const p1 = sorted[i].pct, p2 = sorted[i + 1].pct, p3 = sorted[i + 2].pct;
        if (p1 > p2 && p2 > p3) {
          alerts.push({
            student_name: data.student_name,
            grade: data.grade, section: data.section,
            subject: data.subject, competency_code,
            exam_scores: sorted,
            decline_from: p1, decline_to: p3,
            drop: +(p1 - p3).toFixed(2),
          });
          alerted = true; break;
        }
      }
      // Also check single significant decline when only 2 exams available (>= 15% drop)
      if (!alerted && sorted.length === 2) {
        const p1 = sorted[0].pct, p2 = sorted[1].pct;
        const drop = +(p1 - p2).toFixed(2);
        if (p1 > p2 && drop >= 15) {
          alerts.push({
            student_name: data.student_name,
            grade: data.grade, section: data.section,
            subject: data.subject, competency_code,
            exam_scores: sorted,
            decline_from: p1, decline_to: p2, drop,
          });
        }
      }
    }

    return { alerts: alerts.sort((a, b) => b.drop - a.drop) };
  }

  // ── STUDENT PORTFOLIO (all years) ────────────────────────────

  async getStudentPortfolioPasa(student_id: string, subjects?: string[]) {
    let allMarks = await this.marksRepo.find({
      where: { student_id, is_active: true },
      order: { academic_year: 'ASC', created_at: 'ASC' },
    });

    if (subjects && subjects.length > 0) {
      allMarks = allMarks.filter(m => subjects.includes(m.subject));
    }

    if (!allMarks.length) return { years: [] };

    const byYear: Record<string, any[]> = {};
    allMarks.forEach(m => {
      if (!byYear[m.academic_year]) byYear[m.academic_year] = [];
      byYear[m.academic_year].push(m);
    });

    const years = Object.keys(byYear).sort().map(year => {
      const marks = byYear[year];
      const grade = marks[0]?.grade;
      const examTypes = [...new Set(marks.map(m => m.exam_type))].sort((a, b) => {
        return (EXAM_ORDER.indexOf(a) === -1 ? 99 : EXAM_ORDER.indexOf(a)) -
               (EXAM_ORDER.indexOf(b) === -1 ? 99 : EXAM_ORDER.indexOf(b));
      });
      const subjectsList = [...new Set(marks.map(m => m.subject))].sort();

      const examSummary = examTypes.map(exam => {
        const examMarks = marks.filter(m => m.exam_type === exam);
        let to = 0, tm = 0;
        const subjectData: Record<string, any> = {};
        subjectsList.forEach(sub => {
          const m = examMarks.find(x => x.subject === sub);
          subjectData[sub] = {
            percentage: m ? safeNum(m.percentage) : null,
            total_obtained: m ? safeNum(m.total_obtained) : null,
            total_max: m ? safeNum(m.total_max) : null,
            competency_scores: m ? m.competency_scores : [],
          };
          if (m && !m.is_absent && m.total_obtained !== null) {
            to += +m.total_obtained;
            tm += +m.total_max;
          }
        });
        const grand_pct = tm > 0 ? +((to / tm) * 100).toFixed(2) : null;
        return { exam, subjects: subjectData, grand_percentage: grand_pct };
      });

      return { academic_year: year, grade, subjects: subjectsList, exams: examSummary };
    });

    return { years };
  }

  // ── EXAM TYPES available ─────────────────────────────────────

  async getExamTypes(academic_year: string, grade?: string) {
    const where: any = { academic_year, is_active: true };
    if (grade) where.grade = grade;
    const configs = await this.configRepo.find({ where });
    const examTypes = [...new Set(configs.map(c => c.exam_type))].sort((a, b) => {
      return (EXAM_ORDER.indexOf(a) === -1 ? 99 : EXAM_ORDER.indexOf(a)) -
             (EXAM_ORDER.indexOf(b) === -1 ? 99 : EXAM_ORDER.indexOf(b));
    });
    return { examTypes };
  }

  // ── CLEAR OLD DATA ───────────────────────────────────────────

  async clearAllPasaData() {
    await this.marksRepo.manager.transaction(async manager => {
      await manager.query('DELETE FROM exam_marks');
      await manager.query('DELETE FROM exam_configs');
    });
    return { success: true, message: 'All PASA data cleared' };
  }

  async clearStudentMarks(student_id: string, academic_year: string) {
    await this.marksRepo.delete({ student_id, academic_year });
    return { success: true, message: `PASA marks cleared for student ${student_id}` };
  }

  // ── STUDENT ANALYSIS (all exams, all subjects, competency detail) ────
  async getStudentAnalysis(student_id: string, academic_year: string) {
    const allMarks = await this.marksRepo.find({
      where: { student_id, academic_year, is_active: true },
      order: { exam_type: 'ASC', updated_at: 'DESC' },
    });
    if (!allMarks.length) return null;

    const grade = allMarks[0].grade;
    const section = allMarks[0].section;
    const examTypes = [...new Set(allMarks.map(m => m.exam_type))].sort((a, b) => {
      const ai = EXAM_ORDER.indexOf(a); const bi = EXAM_ORDER.indexOf(b);
      return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
    });
    const subjects = [...new Set(allMarks.map(m => m.subject))].sort();

    const examSummary = examTypes.map(exam => {
      // When multiple records exist for the same (exam_type, subject) keep only the most recent
      const examMarks = allMarks.filter(m => m.exam_type === exam);
      const latestBySubject: Map<string, typeof examMarks[0]> = new Map();
      examMarks.forEach(m => {
        const prev = latestBySubject.get(m.subject);
        if (!prev || m.updated_at > prev.updated_at) latestBySubject.set(m.subject, m);
      });
      const deduped = Array.from(latestBySubject.values());
      const subjectData: Record<string, any> = {};
      let to = 0, tm = 0;
      subjects.forEach(sub => {
        const m = deduped.find(x => x.subject === sub);
        subjectData[sub] = {
          total_obtained: m ? safeNum(m.total_obtained) : null,
          total_max: m ? safeNum(m.total_max) : null,
          percentage: m ? safeNum(m.percentage) : null,
          is_absent: m?.is_absent || false,
          competency_scores: m ? m.competency_scores : [],
        };
        if (m && !m.is_absent && m.total_obtained !== null) {
          to += safeNum(m.total_obtained) || 0;
          tm += safeNum(m.total_max) || 0;
        }
      });
      const grand_pct = tm > 0 ? +((to / tm) * 100).toFixed(2) : null;
      const band = grand_pct !== null
        ? grand_pct >= 90 ? 'A+' : grand_pct >= 75 ? 'A' : grand_pct >= 60 ? 'B' : grand_pct >= 40 ? 'C' : 'D'
        : null;
      return { exam, subjects: subjectData, total_obtained: to, total_max: tm, grand_percentage: grand_pct, band };
    });

    // Subject trend across exams — use latest record per (exam_type, subject)
    const subjectTrend = subjects.map(sub => {
      const points = examTypes.map(exam => {
        const candidates = allMarks.filter(x => x.exam_type === exam && x.subject === sub);
        const m = candidates.sort((a, b) => b.updated_at.getTime() - a.updated_at.getTime())[0];
        return { exam, percentage: m ? safeNum(m.percentage) : null, is_absent: m?.is_absent || false };
      });
      return { subject: sub, trend: points };
    });

    // Competency-level summary (best and worst per competency)
    const compMap: Record<string, { code: string; name: string; scores: number[] }> = {};
    allMarks.forEach(m => {
      (m.competency_scores as any[]).forEach((cs: any) => {
        if (!compMap[cs.competency_code]) {
          compMap[cs.competency_code] = { code: cs.competency_code, name: cs.competency_name, scores: [] };
        }
        if (cs.marks_obtained !== null && cs.max_marks > 0) {
          compMap[cs.competency_code].scores.push((cs.marks_obtained / cs.max_marks) * 100);
        }
      });
    });
    const competencyProfile = Object.values(compMap).map(c => ({
      code: c.code, name: c.name,
      avg: avg(c.scores), attempts: c.scores.length,
    })).sort((a, b) => a.avg - b.avg);

    return { student_id, grade, section, academic_year, subjects, examTypes, examSummary, subjectTrend, competencyProfile };
  }

  // ── LONGITUDINAL TREND (subject % across exams for a section) ─────────
  async getLongitudinalTrend(grade: string, section: string, academic_year: string) {
    const allMarks = await this.marksRepo.find({
      where: { grade, section, academic_year, is_active: true },
    });
    if (!allMarks.length) return { trends: [] };

    const subjects = [...new Set(allMarks.map(m => m.subject))].sort();
    const examTypes = [...new Set(allMarks.map(m => m.exam_type))].sort((a, b) => {
      const ai = EXAM_ORDER.indexOf(a); const bi = EXAM_ORDER.indexOf(b);
      return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
    });

    const trends = subjects.map(sub => {
      const points = examTypes.map(exam => {
        const examMarks = allMarks.filter(m => m.exam_type === exam && m.subject === sub && !m.is_absent && m.percentage !== null);
        const avgPct = examMarks.length ? avg(examMarks.map(m => +(m.percentage ?? 0))) : null;
        return { exam, avg_percentage: avgPct, student_count: examMarks.length };
      });
      return { subject: sub, points };
    });

    // Also overall trend (all subjects combined)
    const overallPoints = examTypes.map(exam => {
      const examMarks = allMarks.filter(m => m.exam_type === exam && !m.is_absent && m.percentage !== null);
      return { exam, avg_percentage: examMarks.length ? avg(examMarks.map(m => +(m.percentage ?? 0))) : null };
    });

    return { grade, section, academic_year, subjects, examTypes, trends, overallTrend: overallPoints };
  }

  // ── ADVANCING / RETRACTING (between two consecutive exams) ────────────
  async getAdvancingRetracting(grade: string, section: string, academic_year: string, exam1: string, exam2: string) {
    const [marks1, marks2] = await Promise.all([
      this.marksRepo.find({ where: { grade, section, academic_year, exam_type: exam1, is_active: true } }),
      this.marksRepo.find({ where: { grade, section, academic_year, exam_type: exam2, is_active: true } }),
    ]);

    const studentMap: Record<string, { name: string; pct1: number | null; pct2: number | null }> = {};

    marks1.filter(m => !m.is_absent && m.percentage !== null).forEach(m => {
      if (!studentMap[m.student_id]) studentMap[m.student_id] = { name: m.student_name, pct1: null, pct2: null };
      studentMap[m.student_id].pct1 = +(m.percentage ?? 0);
    });
    marks2.filter(m => !m.is_absent && m.percentage !== null).forEach(m => {
      if (!studentMap[m.student_id]) studentMap[m.student_id] = { name: m.student_name, pct1: null, pct2: null };
      studentMap[m.student_id].pct2 = +(m.percentage ?? 0);
    });

    const advancing: any[] = [];
    const retracting: any[] = [];
    const steady: any[] = [];

    Object.entries(studentMap).forEach(([id, d]) => {
      if (d.pct1 === null || d.pct2 === null) return;
      const diff = +(d.pct2 - d.pct1).toFixed(2);
      const entry = { student_id: id, student_name: d.name, pct1: d.pct1, pct2: d.pct2, diff };
      if (diff > 2) advancing.push(entry);
      else if (diff < -2) retracting.push(entry);
      else steady.push(entry);
    });

    advancing.sort((a, b) => b.diff - a.diff);
    retracting.sort((a, b) => a.diff - b.diff);

    return {
      grade, section, academic_year, exam1, exam2,
      advancing, retracting, steady,
      summary: { advancing: advancing.length, retracting: retracting.length, steady: steady.length },
    };
  }
}
