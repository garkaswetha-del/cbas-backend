import { Controller, Get, Post, Param, Query, Body } from '@nestjs/common';
import { UniformStudentsService } from './uniform-students.service';

@Controller('uniform/students')
export class UniformStudentsController {
  constructor(private readonly service: UniformStudentsService) {}

  @Get('search')
  search(@Query('phone') phone?: string, @Query('previous_grade') previousGrade?: string, @Query('previous_section') previousSection?: string) {
    if (previousGrade) return this.service.searchByPreviousGradeSection(previousGrade, previousSection);
    return this.service.searchByPhone(phone || '');
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post('bulk-import')
  bulkImport(@Body() body: { rows: any[] }) {
    return this.service.bulkImport(body.rows || []);
  }
}
