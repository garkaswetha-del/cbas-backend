import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HrApplicant } from './entities/hr-applicant.entity';
import { HrInterview } from './entities/hr-interview.entity';
import { HrInductionVideo } from './entities/hr-induction-video.entity';
import { HrInductionProgress } from './entities/hr-induction-progress.entity';
import { HrBatch } from './entities/hr-batch.entity';
import { HrBatchesService } from './hr-batches.service';
import { HrBatchesController } from './hr-batches.controller';
import { HrRemark } from './entities/hr-remark.entity';
import { HrRemarksService } from './hr-remarks.service';
import { HrRemarksController } from './hr-remarks.controller';
import { HrDemoCriterion } from './entities/hr-demo-criterion.entity';
import { HrDemoCriteriaService } from './hr-demo-criteria.service';
import { HrDemoCriteriaController } from './hr-demo-criteria.controller';
import { HrApplicantsService } from './hr-applicants.service';
import { HrApplicantsController } from './hr-applicants.controller';
import { HrInterviewsService } from './hr-interviews.service';
import { HrInterviewsController } from './hr-interviews.controller';
import { HrInductionService } from './hr-induction.service';
import { HrInductionController } from './hr-induction.controller';
import { HrResumeParserService } from './hr-resume-parser.service';
import { HrIntakeService } from './hr-intake.service';
import { HrIntakeController } from './hr-intake.controller';
import { HrAppointmentLetterService } from './hr-appointment-letter.service';
import { HrDashboardService } from './hr-dashboard.service';
import { HrDashboardController } from './hr-dashboard.controller';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([HrApplicant, HrInterview, HrInductionVideo, HrInductionProgress, HrBatch, HrRemark, HrDemoCriterion]),
    UsersModule,
  ],
  controllers: [HrApplicantsController, HrInterviewsController, HrInductionController, HrIntakeController, HrDashboardController, HrBatchesController, HrRemarksController, HrDemoCriteriaController],
  providers: [HrApplicantsService, HrInterviewsService, HrInductionService, HrResumeParserService, HrIntakeService, HrAppointmentLetterService, HrDashboardService, HrBatchesService, HrRemarksService, HrDemoCriteriaService],
})
export class HrModule {}
