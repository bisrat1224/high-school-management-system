import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, QueryFailedError, type Repository } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EnrollmentStatus } from '../../../config/enrollment-status.enum.js';
import { Role } from '../../../config/roles.enum.js';
import type { Class } from '../../academics/class.entity.js';
import type { Enrollment } from '../../academics/enrollment.entity.js';
import type { Section } from '../../academics/section.entity.js';
import type { Guardian } from '../../guardians/guardian.entity.js';
import type { StudentGuardian } from '../../guardians/student-guardian.entity.js';
import type { TeacherSubject } from '../../subjects/teacher-subject.entity.js';
import type { Teacher } from '../../teachers/teacher.entity.js';
import type { User } from '../../user.entity.js';
import type { Student } from '../student.entity.js';
import { StudentsService } from './students.service.js';

describe('StudentsService', () => {
  let txManager: {
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let dataSource: {
    transaction: ReturnType<typeof vi.fn>;
  };
  let studentRepo: {
    findOne: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    createQueryBuilder: ReturnType<typeof vi.fn>;
    manager: { query: ReturnType<typeof vi.fn> };
  };
  let userRepo: { findOne: ReturnType<typeof vi.fn> };
  let classRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
  };
  let sectionRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
  };
  let guardianRepo: { findOne: ReturnType<typeof vi.fn> };
  let sgRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
  };
  let enrollmentRepo: { findOne: ReturnType<typeof vi.fn> };
  let teacherRepo: { findOne: ReturnType<typeof vi.fn> };
  let teacherSubjectRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
  };
  let service: StudentsService;

  beforeEach(() => {
    txManager = {
      create: vi.fn((_entity: unknown, data: Record<string, unknown>) => ({
        id: 'created-id',
        ...data,
      })),
      save: vi.fn((entity: Record<string, unknown>) => Promise.resolve(entity)),
    };
    dataSource = {
      transaction: vi.fn((cb: (m: typeof txManager) => Promise<unknown>) =>
        cb(txManager),
      ),
    };
    studentRepo = {
      findOne: vi.fn(),
      save: vi.fn((s: Student) => Promise.resolve(s)),
      createQueryBuilder: vi.fn(),
      manager: { query: vi.fn(() => Promise.resolve([])) },
    };
    userRepo = { findOne: vi.fn(() => Promise.resolve({ id: 'u1' })) };
    classRepo = {
      find: vi.fn(() => Promise.resolve([])),
      findOne: vi.fn(() => Promise.resolve({ id: 'c1' })),
    };
    sectionRepo = {
      find: vi.fn(() => Promise.resolve([])),
      findOne: vi.fn(() => Promise.resolve({ id: 's1', classId: 'c1' })),
    };
    guardianRepo = { findOne: vi.fn(() => Promise.resolve(null)) };
    sgRepo = {
      find: vi.fn(() => Promise.resolve([])),
      findOne: vi.fn(() => Promise.resolve(null)),
    };
    enrollmentRepo = { findOne: vi.fn(() => Promise.resolve(null)) };
    teacherRepo = { findOne: vi.fn(() => Promise.resolve(null)) };
    teacherSubjectRepo = {
      find: vi.fn(() => Promise.resolve([])),
      findOne: vi.fn(() => Promise.resolve(null)),
    };

    service = new StudentsService(
      dataSource as unknown as DataSource,
      studentRepo as unknown as Repository<Student>,
      userRepo as unknown as Repository<User>,
      classRepo as unknown as Repository<Class>,
      sectionRepo as unknown as Repository<Section>,
      guardianRepo as unknown as Repository<Guardian>,
      sgRepo as unknown as Repository<StudentGuardian>,
      enrollmentRepo as unknown as Repository<Enrollment>,
      teacherRepo as unknown as Repository<Teacher>,
      teacherSubjectRepo as unknown as Repository<TeacherSubject>,
    );
  });

  const baseDto = {
    userId: 'u1',
    studentId: 'HS/2019/0200',
    gradeLevel: 10,
    section: 'A',
    academicYear: '2026/2027',
    classId: 'c1',
    sectionId: 's1',
  };

  it('creates both Student and initial Enrollment inside a transaction', async () => {
    const result = await service.createStudent(baseDto);

    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(txManager.save).toHaveBeenCalledTimes(2);
    expect(result.studentId).toBe('HS/2019/0200');
    expect(result.enrollmentStatus).toBe(EnrollmentStatus.ACTIVE);
  });

  it('rejects when section does not belong to the specified class', async () => {
    sectionRepo.findOne.mockResolvedValue({ id: 's1', classId: 'other-class' });

    await expect(service.createStudent(baseDto)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('maps duplicate student unique violation to ConflictException', async () => {
    const err = Object.assign(new Error('duplicate'), { code: '23505' });
    dataSource.transaction.mockRejectedValue(
      new QueryFailedError('INSERT', [], err),
    );

    await expect(service.createStudent(baseDto)).rejects.toThrow(
      ConflictException,
    );
  });

  it('throws NotFoundException when updating a missing student', async () => {
    studentRepo.findOne.mockResolvedValue(null);

    await expect(
      service.updateStudent('missing', { section: 'B' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('allows a student to view their own record and blocks another student', async () => {
    studentRepo.findOne.mockResolvedValue({
      id: 'st-1',
      userId: 'u1',
    } as Student);

    await expect(
      service.findStudentById('st-1', {
        id: 'u1',
        isActive: true,
        role: Role.STUDENT,
      }),
    ).resolves.toMatchObject({ id: 'st-1' });

    await expect(
      service.findStudentById('st-1', {
        id: 'other-user',
        isActive: true,
        role: Role.STUDENT,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows only a verified guardian to view a linked child', async () => {
    studentRepo.findOne.mockResolvedValue({
      id: 'st-1',
      userId: 'u1',
    } as Student);
    guardianRepo.findOne.mockResolvedValue({ id: 'g1', userId: 'gu1' });
    sgRepo.findOne.mockResolvedValueOnce({ id: 'link-1', isVerified: true });

    await expect(
      service.findStudentById('st-1', {
        id: 'gu1',
        isActive: true,
        role: Role.GUARDIAN,
      }),
    ).resolves.toMatchObject({ id: 'st-1' });

    sgRepo.findOne.mockResolvedValueOnce(null);
    await expect(
      service.findStudentById('st-1', {
        id: 'gu1',
        isActive: true,
        role: Role.GUARDIAN,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('restricts teacher reads to students in assigned classes', async () => {
    studentRepo.findOne.mockResolvedValue({
      id: 'st-1',
      userId: 'u1',
    } as Student);
    teacherRepo.findOne.mockResolvedValue({ id: 't1', userId: 'tu1' });
    enrollmentRepo.findOne.mockResolvedValue({
      studentId: 'st-1',
      classId: 'c1',
    });

    sectionRepo.findOne.mockResolvedValueOnce(null);
    classRepo.findOne.mockResolvedValueOnce({
      id: 'c1',
      gradeLevel: 9,
      academicYear: '2026/2027',
    });
    teacherSubjectRepo.findOne.mockResolvedValueOnce(null);

    await expect(
      service.findStudentById('st-1', {
        id: 'tu1',
        isActive: true,
        role: Role.TEACHER,
      }),
    ).rejects.toThrow(ForbiddenException);

    sectionRepo.findOne.mockResolvedValueOnce({
      id: 's1',
      classId: 'c1',
      homeroomTeacherId: 't1',
    });
    await expect(
      service.findStudentById('st-1', {
        id: 'tu1',
        isActive: true,
        role: Role.TEACHER,
      }),
    ).resolves.toMatchObject({ id: 'st-1' });
  });

  it('scopes searchStudents to assigned classes via SQL EXISTS for teachers and omits guardian fields', async () => {
    studentRepo.manager.query.mockResolvedValueOnce([
      {
        id: 'st-1',
        userId: 'u1',
        studentId: 'HS/1',
        gradeLevel: 9,
        section: 'A',
        academicYear: '2026/2027',
        enrollmentStatus: EnrollmentStatus.ACTIVE,
        isClassRepresentative: false,
        firstName: 'Selam',
        fathersName: 'Tadesse',
        grandFathersname: 'Bekele',
        totalCount: 1,
      },
    ]);

    const teacherResult = await service.searchStudents(
      { page: 1, limit: 10 },
      { id: 'tu1', isActive: true, role: Role.TEACHER },
    );

    const [sql, params] = studentRepo.manager.query.mock.calls[0];
    expect(sql).toContain('EXISTS');
    expect(sql).not.toContain('LEFT JOIN LATERAL');
    expect(params).toEqual(['tu1', EnrollmentStatus.ACTIVE, 10, 0]);
    expect(teacherResult.total).toBe(1);
    expect(teacherResult.items[0].guardianName).toBeUndefined();
  });

  it('attaches verified primary guardian details in one SQL query for staff searches', async () => {
    studentRepo.manager.query.mockResolvedValueOnce([
      {
        id: 'st-1',
        userId: 'u1',
        studentId: 'HS/1',
        gradeLevel: 9,
        section: 'A',
        academicYear: '2026/2027',
        enrollmentStatus: EnrollmentStatus.ACTIVE,
        isClassRepresentative: false,
        firstName: 'Selam',
        fathersName: 'Tadesse',
        grandFathersname: 'Bekele',
        guardianName: 'Abel Bekele',
        guardianPhone: '+251911000001',
        totalCount: 1,
      },
    ]);

    const result = await service.searchStudents(
      { page: 1, limit: 10 },
      { id: 'clerk-1', isActive: true, role: Role.OFFICE_CLERK },
    );

    expect(studentRepo.manager.query).toHaveBeenCalledTimes(1);
    expect(studentRepo.manager.query.mock.calls[0][0]).toContain(
      'LEFT JOIN LATERAL',
    );
    expect(result.items[0]).toMatchObject({
      guardianName: 'Abel Bekele',
      guardianPhone: '+251911000001',
    });
  });
});
