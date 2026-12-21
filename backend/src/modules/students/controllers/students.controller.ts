import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Permission } from '../../auth/config/permissions.js';
import { RequirePermissions } from '../../auth/decorators/rbac.decorators.js';
import type { AuthenticatedUserDTO } from '../../auth/dto/authenticated-user.dto.js';
import { RbacGuard } from '../../auth/guards/rbac.guard.js';
import { CreateStudentDTO } from '../dto/create-student.dto.js';
import { SearchStudentsQueryDTO } from '../dto/search-students-query.dto.js';
import { UpdateStudentDTO } from '../dto/update-student.dto.js';
import { StudentsService } from '../services/students.service.js';

/**
 * Pure routing layer for student registration, editing, search, and scoped lookup (US-03).
 */
@Controller('students')
@UseGuards(RbacGuard)
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions(Permission.STUDENTS_CREATE)
  create(@Body() dto: CreateStudentDTO) {
    return this.studentsService.createStudent(dto);
  }

  @Patch(':id')
  @RequirePermissions(Permission.STUDENTS_UPDATE)
  update(@Param('id') id: string, @Body() dto: UpdateStudentDTO) {
    return this.studentsService.updateStudent(id, dto);
  }

  @Get()
  @RequirePermissions(Permission.STUDENTS_SEARCH)
  search(
    @Query() query: SearchStudentsQueryDTO,
    @CurrentUser() user: AuthenticatedUserDTO,
  ) {
    return this.studentsService.searchStudents(query, user);
  }

  // Ownership and verified-guardian scoping are enforced inside StudentsService.findStudentById
  @Get(':id')
  findOne(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUserDTO,
  ) {
    return this.studentsService.findStudentById(id, user);
  }
}
