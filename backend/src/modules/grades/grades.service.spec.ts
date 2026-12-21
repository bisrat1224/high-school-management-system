import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { DataSource, Repository } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EnrollmentStatus } from '../../config/enrollment-status.enum.js';
import { Role } from '../../config/roles.enum.js';
import type { Class } from '../academics/class.entity.js';
import type { Enrollment } from '../academics/enrollment.entity.js';
import type { Guardian } from '../guardians/guardian.entity.js';
import type { StudentGuardian } from '../guardians/student-guardian.entity.js';
import type { Student } from '../students/student.entity.js';
import type { Subject } from '../subjects/subject.entity.js';
import type { TeacherSubject } from '../subjects/teacher-subject.entity.js';
import type { Teacher } from '../teachers/teacher.entity.js';
import type { Assessment } from './assessment.entity.js';
import type { GradePublication } from './grade-publication.entity.js';
import { GradesService } from './grades.service.js';
import { MarkAuditAction, MarkAuditLog } from './mark-audit-log.entity.js';
import { Mark } from './mark.entity.js';

describe('GradesService', () => {
  let txManager: {
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
  };
  let dataSource: { transaction: ReturnType<typeof vi.fn> };
  let assessmentRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
  };
  let markRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
  };
  let markAuditRepo: { find: ReturnType<typeof vi.fn> };
  let publicationRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let classRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
  };
  let subjectRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
  };
  let enrollmentRepo: {
    find: ReturnType<typeof vi.fn>;
  };
  let studentRepo: { findOne: ReturnType<typeof vi.fn> };
  let teacherRepo: { findOne: ReturnType<typeof vi.fn> };
  let teacherSubjectRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
  };
  let guardianRepo: { findOne: ReturnType<typeof vi.fn> };
  let sgRepo: { findOne: ReturnType<typeof vi.fn> };
  let service: GradesService;

  const teacherUser = { id: 'tu1', isActive: true, role: Role.TEACHER };
  const adminUser = { id: 'au1', isActive: true, role: Role.SCHOOL_ADMINISTRATOR };
  const studentUser = { id: 'su1', isActive: true, role: Role.STUDENT };

  beforeEach(() => {
    txManager = {
      findOne: vi.fn(() => Promise.resolve(null)),
      create: vi.fn((entity: unknown, data: Record<string, unknown>) => ({
        __entity: entity,
        id: 'new-id',
        ...data,
      })),
      save: vi.fn((entity: Record<string, unknown>) => Promise.resolve(entity)),
      remove: vi.fn((entity: Record<string, unknown>) => Promise.resolve(entity)),
    };
    dataSource = {
      transaction: vi.fn((cb: (m: typeof txManager) => Promise<unknown>) =>
        cb(txManager),
      ),
    };
    assessmentRepo = {
      find: vi.fn(() => Promise.resolve([])),
      findOne: vi.fn(() =>
        Promise.resolve({
          id: 'a1',
          classId: 'c1',
          subjectId: 'sub1',
          academicYear: '2026/2027',
          semester: 1,
          title: 'Midterm',
          type: 'midterm',
          maxMark: '30.00',
          weight: '30.00',
        }),
      ),
      create: vi.fn((d: Record<string, unknown>) => ({ id: 'a1', ...d })),
      save: vi.fn((d: Record<string, unknown>) => Promise.resolve(d)),
      remove: vi.fn(() => Promise.resolve(null)),
    };
    markRepo = {
      find: vi.fn(() => Promise.resolve([])),
      findOne: vi.fn(() =>
        Promise.resolve({
          id: 'm1',
          assessmentId: 'a1',
          studentId: 'st1',
          score: '24.00',
        }),
      ),
    };
    markAuditRepo = { find: vi.fn(() => Promise.resolve([])) };
    publicationRepo = {
      find: vi.fn(() => Promise.resolve([])),
      findOne: vi.fn(() => Promise.resolve(null)),
      create: vi.fn((d: Record<string, unknown>) => ({ id: 'p1', ...d })),
      save: vi.fn((d: Record<string, unknown>) => Promise.resolve(d)),
    };
    classRepo = {
      find: vi.fn(() =>
        Promise.resolve([{ id: 'c1', name: 'Grade 9', gradeLevel: 9, academicYear: '2026/2027' }]),
      ),
      findOne: vi.fn(() =>
        Promise.resolve({ id: 'c1', name: 'Grade 9', gradeLevel: 9, academicYear: '2026/2027' }),
      ),
    };
    subjectRepo = {
      find: vi.fn(() =>
        Promise.resolve([
          { id: 'sub1', code: 'MATH9', name: 'Mathematics', gradeLevel: 9, isActive: true },
          { id: 'sub2', code: 'ENG9', name: 'English', gradeLevel: 9, isActive: true },
        ]),
      ),
      findOne: vi.fn(() =>
        Promise.resolve({ id: 'sub1', code: 'MATH9', name: 'Mathematics', gradeLevel: 9, isActive: true }),
      ),
    };
    enrollmentRepo = {
      find: vi.fn(() =>
        Promise.resolve([
          {
            studentId: 'st1',
            classId: 'c1',
            academicYear: '2026/2027',
            status: EnrollmentStatus.ACTIVE,
            class: { id: 'c1', name: 'Grade 9', gradeLevel: 9, academicYear: '2026/2027' },
            section: { id: 'sec1', name: 'A' },
          },
        ]),
      ),
    };
    studentRepo = {
      findOne: vi.fn(() =>
        Promise.resolve({
          id: 'st1',
          userId: 'su1',
          studentId: 'HS/2019/0101',
          gradeLevel: 9,
          section: 'A',
          academicYear: '2026/2027',
          user: { firstName: 'Selam', fathersName: 'Tadesse', grandFathersname: 'Alemayehu' },
        }),
      ),
    };
    teacherRepo = { findOne: vi.fn(() => Promise.resolve({ id: 't1', userId: 'tu1' })) };
    teacherSubjectRepo = {
      find: vi.fn(() => Promise.resolve([])),
      findOne: vi.fn(() =>
        Promise.resolve({ id: 'ts1', teacherId: 't1', subjectId: 'sub1', gradeLevel: 9, academicYear: '2026/2027' }),
      ),
    };
    guardianRepo = { findOne: vi.fn(() => Promise.resolve(null)) };
    sgRepo = { findOne: vi.fn(() => Promise.resolve(null)) };

    service = new GradesService(
      dataSource as unknown as DataSource,
      assessmentRepo as unknown as Repository<Assessment>,
      markRepo as unknown as Repository<Mark>,
      markAuditRepo as unknown as Repository<MarkAuditLog>,
      publicationRepo as unknown as Repository<GradePublication>,
      classRepo as unknown as Repository<Class>,
      subjectRepo as unknown as Repository<Subject>,
      enrollmentRepo as unknown as Repository<Enrollment>,
      studentRepo as unknown as Repository<Student>,
      teacherRepo as unknown as Repository<Teacher>,
      teacherSubjectRepo as unknown as Repository<TeacherSubject>,
      guardianRepo as unknown as Repository<Guardian>,
      sgRepo as unknown as Repository<StudentGuardian>,
    );
  });

  it('blocks an unassigned teacher from creating assessments (BR12)', async () => {
    teacherSubjectRepo.findOne.mockResolvedValue(null);

    await expect(
      service.createAssessment(
        {
          classId: 'c1',
          subjectId: 'sub1',
          academicYear: '2026/2027',
          semester: 1,
          title: 'Quiz 1',
          maxMark: 10,
          weight: 10,
        },
        teacherUser,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects marks outside 0..maxMark and students not enrolled in class', async () => {
    await expect(
      service.upsertMarks(
        'a1',
        { marks: [{ studentId: 'st1', score: 31 }] },
        teacherUser,
      ),
    ).rejects.toThrow(BadRequestException);

    enrollmentRepo.find.mockResolvedValue([]);
    await expect(
      service.upsertMarks(
        'a1',
        { marks: [{ studentId: 'st-outside', score: 20 }] },
        teacherUser,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('writes immutable audit logs on mark create, update, and delete (NFR-9.7)', async () => {
    await service.upsertMarks(
      'a1',
      { marks: [{ studentId: 'st1', score: 25 }] },
      teacherUser,
    );
    expect(txManager.create).toHaveBeenCalledWith(MarkAuditLog, {
      markId: 'new-id',
      assessmentId: 'a1',
      studentId: 'st1',
      action: MarkAuditAction.CREATE,
      oldScore: null,
      newScore: '25.00',
      changedById: 'tu1',
    });

    txManager.findOne.mockResolvedValueOnce({
      id: 'm1',
      assessmentId: 'a1',
      studentId: 'st1',
      score: '25.00',
    });
    await service.upsertMarks(
      'a1',
      { marks: [{ studentId: 'st1', score: 27.5 }] },
      teacherUser,
    );
    expect(txManager.create).toHaveBeenCalledWith(MarkAuditLog, {
      markId: 'm1',
      assessmentId: 'a1',
      studentId: 'st1',
      action: MarkAuditAction.UPDATE,
      oldScore: '25.00',
      newScore: '27.50',
      changedById: 'tu1',
    });

    await service.deleteMark('m1', adminUser);
    expect(txManager.create).toHaveBeenCalledWith(MarkAuditLog, {
      markId: null,
      assessmentId: 'a1',
      studentId: 'st1',
      action: MarkAuditAction.DELETE,
      oldScore: '24.00',
      newScore: null,
      changedById: 'au1',
    });
    expect(txManager.remove).toHaveBeenCalled();
  });

  it('masks unpublished subjects strictly from student grade reports (BR11)', async () => {
    assessmentRepo.find.mockResolvedValue([
      {
        id: 'a-math',
        classId: 'c1',
        subjectId: 'sub1',
        title: 'Final',
        type: 'final',
        maxMark: '100.00',
        weight: '100.00',
      },
      {
        id: 'a-eng',
        classId: 'c1',
        subjectId: 'sub2',
        title: 'Final',
        type: 'final',
        maxMark: '100.00',
        weight: '100.00',
      },
    ]);
    publicationRepo.find.mockResolvedValue([
      { subjectId: 'sub1', isPublished: true },
      { subjectId: 'sub2', isPublished: false },
    ]);
    markRepo.find.mockResolvedValue([
      { assessmentId: 'a-math', studentId: 'st1', score: '88.00' },
    ]);

    const report = await service.getMyGrades(studentUser, '2026/2027', 1);
    const math = report.subjects.find((s) => s.subjectId === 'sub1');
    const eng = report.subjects.find((s) => s.subjectId === 'sub2');

    expect(math?.isPublished).toBe(true);
    expect(math?.total).toBe(88);
    expect(math?.letterGrade).toBe('A-');
    expect(eng?.isPublished).toBe(false);
    expect(eng?.status).toBe('Not yet published');
    expect(eng?.components).toBeNull();
    expect(eng?.total).toBeNull();
    expect(eng?.letterGrade).toBeNull();
    expect(report.summary.rank).toBeNull();
    expect(report.summary.rankLabel).toBe('Pending final results');
    // Ensure unpublished assessment IDs were never queried from marks table
    expect(markRepo.find).toHaveBeenCalledWith({
      where: {
        assessmentId: expect.objectContaining({ _value: ['a-math'] }),
        studentId: 'st1',
      },
    });
  });

  it('prevents a student from reading another student grades (BR02)', async () => {
    await expect(
      service.getStudentGrades('st1', {
        id: 'other-student-user',
        isActive: true,
        role: Role.STUDENT,
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});
