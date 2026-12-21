import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { type DataSource, QueryFailedError, type Repository } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EnrollmentStatus } from '../../config/enrollment-status.enum.js';
import { Role } from '../../config/roles.enum.js';
import type { Guardian } from '../guardians/guardian.entity.js';
import type { StudentGuardian } from '../guardians/student-guardian.entity.js';
import type { Student } from '../students/student.entity.js';
import type { TeacherSubject } from '../subjects/teacher-subject.entity.js';
import type { Teacher } from '../teachers/teacher.entity.js';
import { AcademicsService } from './academics.service.js';
import type { Class } from './class.entity.js';
import {
  EnrollmentTransfer,
  EnrollmentTransferType,
} from './enrollment-transfer.entity.js';
import type { Enrollment } from './enrollment.entity.js';
import type { Section } from './section.entity.js';

describe('AcademicsService', () => {
  let classRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    manager: { query: ReturnType<typeof vi.fn> };
  };
  let sectionRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let enrollmentRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let studentRepo: { findOne: ReturnType<typeof vi.fn> };
  let teacherRepo: { findOne: ReturnType<typeof vi.fn> };
  let teacherSubjectRepo: { find: ReturnType<typeof vi.fn> };
  let txManager: {
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let dataSource: { transaction: ReturnType<typeof vi.fn> };
  let transferRepo: { find: ReturnType<typeof vi.fn> };
  let guardianRepo: { findOne: ReturnType<typeof vi.fn> };
  let sgRepo: { findOne: ReturnType<typeof vi.fn> };
  let service: AcademicsService;

  beforeEach(() => {
    classRepo = {
      find: vi.fn(),
      findOne: vi.fn(() => Promise.resolve({ id: 'c1', name: 'Grade 9', gradeLevel: 9 })),
      create: vi.fn((d: Partial<Class>) => ({ id: 'c1', ...d })),
      save: vi.fn((e: Class) => Promise.resolve(e)),
      manager: { query: vi.fn(() => Promise.resolve([])) },
    };
    sectionRepo = {
      find: vi.fn(),
      findOne: vi.fn(() => Promise.resolve({ id: 's1', name: 'A', classId: 'c1' })),
      create: vi.fn((d: Partial<Section>) => ({ id: 's1', ...d })),
      save: vi.fn((e: Section) => Promise.resolve(e)),
    };
    enrollmentRepo = {
      find: vi.fn(() => Promise.resolve([])),
      findOne: vi.fn(() => Promise.resolve(null)),
      create: vi.fn((d: Partial<Enrollment>) => ({ id: 'e1', ...d })),
      save: vi.fn((e: Enrollment) => Promise.resolve(e)),
    };
    studentRepo = { findOne: vi.fn(() => Promise.resolve({ id: 'st1', userId: 'su1' })) };
    teacherRepo = { findOne: vi.fn(() => Promise.resolve(null)) };
    teacherSubjectRepo = { find: vi.fn(() => Promise.resolve([])) };
    txManager = {
      create: vi.fn((entity: unknown, d: Record<string, unknown>) => ({
        __entity: entity,
        id: 'tx-row',
        ...d,
      })),
      save: vi.fn((e: Record<string, unknown>) => Promise.resolve(e)),
    };
    dataSource = {
      transaction: vi.fn((cb: (m: typeof txManager) => Promise<unknown>) =>
        cb(txManager),
      ),
    };
    transferRepo = { find: vi.fn(() => Promise.resolve([])) };
    guardianRepo = { findOne: vi.fn(() => Promise.resolve(null)) };
    sgRepo = { findOne: vi.fn(() => Promise.resolve(null)) };

    service = new AcademicsService(
      classRepo as unknown as Repository<Class>,
      sectionRepo as unknown as Repository<Section>,
      enrollmentRepo as unknown as Repository<Enrollment>,
      studentRepo as unknown as Repository<Student>,
      teacherRepo as unknown as Repository<Teacher>,
      teacherSubjectRepo as unknown as Repository<TeacherSubject>,
      dataSource as unknown as DataSource,
      transferRepo as unknown as Repository<EnrollmentTransfer>,
      guardianRepo as unknown as Repository<Guardian>,
      sgRepo as unknown as Repository<StudentGuardian>,
    );
  });

  it('maps duplicate class creation to ConflictException', async () => {
    const err = Object.assign(new Error('duplicate'), { code: '23505' });
    classRepo.save.mockRejectedValue(
      new QueryFailedError('INSERT INTO classes', [], err),
    );

    await expect(
      service.createClass({
        name: 'Grade 9',
        gradeLevel: 9,
        academicYear: '2026/2027',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects enrollment when student is missing', async () => {
    studentRepo.findOne.mockResolvedValue(null);

    await expect(
      service.createEnrollment({
        studentId: 'missing',
        classId: 'c1',
        sectionId: 's1',
        academicYear: '2026/2027',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects enrollment when section belongs to another class', async () => {
    sectionRepo.findOne.mockResolvedValue({ id: 's1', classId: 'other' });

    await expect(
      service.createEnrollment({
        studentId: 'st1',
        classId: 'c1',
        sectionId: 's1',
        academicYear: '2026/2027',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('queries active class roster sorted by section and studentId', async () => {
    await service.getClassRoster('c1', 's1');

    expect(enrollmentRepo.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { classId: 'c1', sectionId: 's1', status: 'active' },
      }),
    );
  });

  it('scopes findAllClasses to assigned classes via EXISTS SQL for teachers and returns all for staff', async () => {
    const teacherRows = [{ id: 'c9', name: 'Grade 9', gradeLevel: 9, academicYear: '2026/2027', sections: [] }];
    const allRows = [...teacherRows, { id: 'c10', name: 'Grade 10', gradeLevel: 10, academicYear: '2026/2027', sections: [] }];
    classRepo.manager.query
      .mockResolvedValueOnce(teacherRows)
      .mockResolvedValueOnce(allRows);

    await expect(
      service.findAllClasses({ id: 'tu1', isActive: true, role: Role.TEACHER }),
    ).resolves.toEqual(teacherRows);
    expect(classRepo.manager.query.mock.calls[0][0]).toContain('EXISTS');
    expect(classRepo.manager.query.mock.calls[0][1]).toEqual(['tu1']);

    await expect(
      service.findAllClasses({
        id: 'au1',
        isActive: true,
        role: Role.SCHOOL_ADMINISTRATOR,
      }),
    ).resolves.toEqual(allRows);
    expect(classRepo.manager.query.mock.calls[1][1]).toEqual([]);
  });

  it('promotes a student while keeping prior enrollment row and writing an audit log (BR19)', async () => {
    const oldEnrollment = {
      id: 'enr-old',
      studentId: 'st1',
      classId: 'c9',
      sectionId: 's9',
      academicYear: '2025/2026',
      status: EnrollmentStatus.ACTIVE,
    };
    enrollmentRepo.findOne
      .mockResolvedValueOnce(null) // no existing enrollment for 2026/2027
      .mockResolvedValueOnce(oldEnrollment);
    classRepo.findOne.mockResolvedValueOnce({ id: 'c10', name: 'Grade 10', gradeLevel: 10 });
    sectionRepo.findOne.mockResolvedValueOnce({ id: 's10', name: 'B', classId: 'c10' });

    const res = await service.promoteStudent(
      'st1',
      {
        classId: 'c10',
        sectionId: 's10',
        effectiveAcademicYear: '2026/2027',
        reason: 'Passed Grade 9',
      },
      { id: 'clerk-1', isActive: true, role: Role.OFFICE_CLERK },
    );

    expect(oldEnrollment.status).toBe(EnrollmentStatus.GRADUATED);
    expect(res.enrollment.academicYear).toBe('2026/2027');
    expect(txManager.create).toHaveBeenCalledWith(
      EnrollmentTransfer,
      expect.objectContaining({
        type: EnrollmentTransferType.PROMOTION,
        fromEnrollmentId: 'enr-old',
        fromClassId: 'c9',
        toClassId: 'c10',
      }),
    );
  });

  it('handles external transfer and blocks unauthorized enrollment history reads', async () => {
    const activeEnrollment = {
      id: 'enr-1',
      studentId: 'st1',
      classId: 'c1',
      academicYear: '2026/2027',
      status: EnrollmentStatus.ACTIVE,
    };
    enrollmentRepo.findOne.mockResolvedValueOnce(activeEnrollment);

    await service.transferStudent(
      'st1',
      {
        type: EnrollmentTransferType.TRANSFER_EXTERNAL,
        effectiveAcademicYear: '2026/2027',
        destinationSchool: 'Bole High School',
      },
      { id: 'clerk-1', isActive: true, role: Role.OFFICE_CLERK },
    );
    expect(activeEnrollment.status).toBe(EnrollmentStatus.TRANSFERRED);
    expect(txManager.create).toHaveBeenCalledWith(
      EnrollmentTransfer,
      expect.objectContaining({
        type: EnrollmentTransferType.TRANSFER_EXTERNAL,
        destinationSchool: 'Bole High School',
      }),
    );

    await expect(
      service.getStudentEnrollments('st1', {
        id: 'other-student',
        isActive: true,
        role: Role.STUDENT,
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});
