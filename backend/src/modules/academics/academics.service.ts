import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Class } from './class.entity.js';
import { Enrollment } from './enrollment.entity.js';
import { Section } from './section.entity.js';

/**
 * Manages classes, sections, and student enrollments (US-03).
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
  ) {}

  findAllClasses(): Promise<Class[]> {
    return this.classRepo.find({ relations: { sections: true } });
  }

  findSectionsByClass(classId: string): Promise<Section[]> {
    return this.sectionRepo.find({ where: { classId } });
  }

  findEnrollmentsByClass(classId: string): Promise<Enrollment[]> {
    return this.enrollmentRepo.find({
      where: { classId },
      relations: { student: true, section: true },
    });
  }
}
