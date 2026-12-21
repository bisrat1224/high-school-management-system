import { ConflictException, ForbiddenException } from '@nestjs/common';
import { QueryFailedError, type Repository } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Role } from '../../config/roles.enum.js';
import type { Subject } from '../subjects/subject.entity.js';
import type { TeacherSubject } from '../subjects/teacher-subject.entity.js';
import type { Teacher } from '../teachers/teacher.entity.js';
import type { User } from '../user.entity.js';
import type { StaffProfile } from './staff-profile.entity.js';
import { StaffService } from './staff.service.js';

describe('StaffService', () => {
  let staffRepo: {
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    manager: { query: ReturnType<typeof vi.fn> };
  };
  let userRepo: { findOne: ReturnType<typeof vi.fn> };
  let teacherRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
  };
  let subjectRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
    manager: { query: ReturnType<typeof vi.fn> };
  };
  let assignmentRepo: {
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
    manager: { query: ReturnType<typeof vi.fn> };
  };
  let service: StaffService;

  beforeEach(() => {
    staffRepo = {
      findOne: vi.fn(() => Promise.resolve(null)),
      create: vi.fn((d: Record<string, unknown>) => ({ id: 'sp1', ...d })),
      save: vi.fn((d: Record<string, unknown>) => Promise.resolve(d)),
      manager: {
        query: vi.fn(() =>
          Promise.resolve([
            {
              id: 'sp1',
              userId: 'u1',
              staffCode: 'STF-1',
              department: 'Science',
              position: 'Teacher',
              employmentStatus: 'active',
              leaveBalanceDays: 10,
              salaryGradeRef: 'SG-6',
              monthlySalaryRef: '12500.00',
              hireDate: '2024-09-01',
              username: 'abebe.worku',
              firstName: 'Abebe',
              fathersName: 'Worku',
              grandFathersname: 'Kebede',
              role: Role.TEACHER,
              email: 'abebe@hsms.local',
              phoneNumber: '+251911000000',
              isActive: true,
              teacherId: 't1',
              teacherCode: 'TCH-1',
            },
          ]),
        ),
      },
    };
    userRepo = { findOne: vi.fn(() => Promise.resolve({ id: 'u1' })) };
    teacherRepo = {
      find: vi.fn(() => Promise.resolve([])),
      findOne: vi.fn(() => Promise.resolve({ id: 't1', userId: 'u1' })),
    };
    subjectRepo = {
      find: vi.fn(() => Promise.resolve([])),
      findOne: vi.fn(() => Promise.resolve({ id: 'sub1', code: 'MATH9', isActive: true })),
      create: vi.fn((d: Record<string, unknown>) => ({ id: 'sub1', ...d })),
      save: vi.fn((d: Record<string, unknown>) => Promise.resolve(d)),
      remove: vi.fn(() => Promise.resolve(null)),
      manager: { query: vi.fn(() => Promise.resolve([{ refCount: '0' }])) },
    };
    assignmentRepo = {
      findOne: vi.fn(() => Promise.resolve(null)),
      create: vi.fn((d: Record<string, unknown>) => ({ id: 'ts1', ...d })),
      save: vi.fn((d: Record<string, unknown>) => Promise.resolve(d)),
      remove: vi.fn(() => Promise.resolve(null)),
      manager: { query: vi.fn(() => Promise.resolve([])) },
    };

    service = new StaffService(
      staffRepo as unknown as Repository<StaffProfile>,
      userRepo as unknown as Repository<User>,
      teacherRepo as unknown as Repository<Teacher>,
      subjectRepo as unknown as Repository<Subject>,
      assignmentRepo as unknown as Repository<TeacherSubject>,
    );
  });

  it('masks salary reference fields from non-administrators (BR18)', async () => {
    const adminRows = await service.findStaff({
      id: 'au1',
      isActive: true,
      role: Role.SCHOOL_ADMINISTRATOR,
    });
    expect(adminRows[0].salaryGradeRef).toBe('SG-6');
    expect(adminRows[0].monthlySalaryRef).toBe('12500.00');

    const clerkRows = await service.findStaff({
      id: 'cu1',
      isActive: true,
      role: Role.OFFICE_CLERK,
    });
    expect(clerkRows[0].salaryGradeRef).toBeUndefined();
    expect(clerkRows[0].monthlySalaryRef).toBeUndefined();
  });

  it('deactivates referenced subjects instead of deleting them', async () => {
    subjectRepo.manager.query.mockResolvedValueOnce([{ refCount: '2' }]);

    const res = await service.removeSubject('sub1');
    expect(res.deleted).toBe(false);
    expect(res.subject.isActive).toBe(false);
    expect(subjectRepo.remove).not.toHaveBeenCalled();
  });

  it('maps duplicate teaching assignments to ConflictException', async () => {
    const err = Object.assign(new Error('dup'), { code: '23505' });
    assignmentRepo.save.mockRejectedValueOnce(
      new QueryFailedError('INSERT INTO teacher_subjects', [], err),
    );

    await expect(
      service.createAssignment({
        teacherId: 't1',
        subjectId: 'sub1',
        gradeLevel: 9,
        section: 'A',
        academicYear: '2026/2027',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('blocks students from listing teaching assignments', async () => {
    await expect(
      service.findAssignments({
        id: 'su1',
        isActive: true,
        role: Role.STUDENT,
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});
