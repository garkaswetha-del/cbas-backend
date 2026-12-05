import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MulterModule } from '@nestjs/platform-express';
import { PasaService } from './pasa.service';
import { PasaController } from './pasa.controller';
import { ExamConfig } from './entities/exam-config.entity/exam-config.entity';
import { ExamMarks } from './entities/exam-marks.entity/exam-marks.entity';
import { Student } from '../students/entities/student.entity/student.entity';
import { SectionsModule } from '../sections/sections.module';
import { GradeSubjectsModule } from '../grade-subjects/grade-subjects.module';
import { GradePriorMarks } from '../grade-prior-marks/entities/grade-prior-marks.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([ExamConfig, ExamMarks, Student, GradePriorMarks]),
    MulterModule.register(),
    SectionsModule,
    GradeSubjectsModule,
  ],
  providers: [PasaService],
  controllers: [PasaController],
  exports: [PasaService],
})
export class PasaModule {}