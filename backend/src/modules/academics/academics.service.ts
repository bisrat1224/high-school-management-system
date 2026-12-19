import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EnrollmentStatus } from '../../config/enrollment-status.enum.js';
import { isUniqueViolation } from '../../utils/postgres-error.util.js';
import { Student } from '../students/student.entity.js';
import { Class } from './class.entity.js';
import type { CreateClassDTO } from './dto/create-class.dto.js';
import type { CreateEnrollmentDTO } from './dto/create-enrollment.dto.js';
import type { CreateSectionDTO } from './dto/create-section.dto.js';
import { Enrollment } from './enrollment.entity.js';
import { Section } from './section.entity.js';

/**
 * Manages classes, sections, enrollments, and class rosters (US-03).
 */
@Injectable()
export class AcademicsService {
  constructor(
    @InjectRepository(Class)
    private readonly classRepo: Repository<Class>,
    @InjectRepository(Section)
    private readonly sectionRepo: Repository<Section>,
    @InjectRepository(Enrollment)
    private readonly enrollmentRepo: Repository<Enrollment>,
    @InjectRepository(Student)
    private readonly studentRepo: Repository<Student>,
  ) {}

  findAllClasses(): Promise<Class[]> {
    return this.classRepo.find({ relations: { sections: true } });
  }

  async createClass(dto: CreateClassDTO): Promise<Class> {
    try {
      const entity = this.classRepo.create({
        name: dto.name,
        gradeLevel: dto.gradeLevel,
        academicYear: dto.academicYear,
      });
      return await this.classRepo.save(entity);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'A class for this grade level and academic year already exists',
        );
      }
      throw error;
    }
  }

  findSectionsByClass(classId: string): Promise<Section[]> {
    return this.sectionRepo.find({ where: { classId } });
  }

  async createSection(dto: CreateSectionDTO): Promise<Section> {
    const cls = await this.classRepo.findOne({ where: { id: dto.classId } });
    if (!cls) {
      throw new NotFoundException(`Class ${dto.classId} not found`);
    }

    try {
      const entity = this.sectionRepo.create({
        name: dto.name,
        classId: dto.classId,
        homeroomTeacherId: dto.homeroomTeacherId ?? null,
      });
      return await this.sectionRepo.save(entity);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'A section with this name already exists in the specified class',
        );
      }
      throw error;
    }
  }

  findEnrollmentsByClass(classId: string): Promise<Enrollment[]> {
    return this.enrollmentRepo.find({
      where: { classId },
      relations: { student: true, section: true },
    });
  }

  /**
   * Returns active roster entries for a class, optionally filtered by section (US-03).
   */
  getClassRoster(classId: string, sectionId?: string): Promise<Enrollment[]> {
    return this.enrollmentRepo.find({
      where: {
        classId,
        ...(sectionId ? { sectionId } : {}),
        status: EnrollmentStatus.ACTIVE,
      },
      relations: {
        student: { user: true },
        section: true,
      },
      order: {
        section: { name: 'ASC' },
        student: { studentId: 'ASC' },
      },
    });
  }

  async createEnrollment(dto: CreateEnrollmentDTO): Promise<Enrollment> {
    const student = await this.studentRepo.findOne({
      where: { id: dto.studentId },
    });
    if (!student) {
      throw new NotFoundException(`Student ${dto.studentId} not found`);
    }

    const cls = await this.classRepo.findOne({ where: { id: dto.classId } });
    if (!cls) {
      throw new NotFoundException(`Class ${dto.classId} not found`);
    }

    const section = await this.sectionRepo.findOne({
      where: { id: dto.sectionId },
    });
    if (!section) {
      throw new NotFoundException(`Section ${dto.sectionId} not found`);
    }
    if (section.classId !== cls.id) {
      throw new BadRequestException(
        'Section does not belong to the specified class',
      );
    }

    try {
      const entity = this.enrollmentRepo.create({
        studentId: dto.studentId,
        classId: dto.classId,
        sectionId: dto.sectionId,
        academicYear: dto.academicYear,
        status: dto.status ?? EnrollmentStatus.ACTIVE,
      });
      return await this.enrollmentRepo.save(entity);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'Student is already enrolled for this academic year',
        );
      }
      throw error;
    }
  }
}
