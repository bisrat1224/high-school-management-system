import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import type { DataSource, Repository } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Role } from '../../config/roles.enum.js';
import type { Class } from '../academics/class.entity.js';
import type { Enrollment } from '../academics/enrollment.entity.js';
import type { Section } from '../academics/section.entity.js';
import type { Guardian } from '../guardians/guardian.entity.js';
import type { StudentGuardian } from '../guardians/student-guardian.entity.js';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { Student } from '../students/student.entity.js';
import type { TeacherSubject } from '../subjects/teacher-subject.entity.js';
import type { Teacher } from '../teachers/teacher.entity.js';
import { AbsenceStatus } from '../../config/absence-status.enum.js';
import { AbsentDate } from './absent-date.entity.js';
import { AttendanceAuditLog } from './attendance-audit-log.entity.js';
import { Attendance, AttendanceStatus } from './attendance.entity.js';
import { AttendanceService } from './attendance.service.js';

describe('AttendanceService', () => {
  let txManager: {
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let dataSource: { transaction: ReturnType<typeof vi.fn> };
  let attendanceRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    manager: { query: ReturnType<typeof vi.fn> };
  };
  let auditRepo: { find: ReturnType<typeof vi.fn> };
  let classRepo: { findOne: ReturnType<typeof vi.fn> };
  let sectionRepo: { findOne: ReturnType<typeof vi.fn> };
  let enrollmentRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
  };
  let teacherRepo: { findOne: ReturnType<typeof vi.fn> };
  let teacherSubjectRepo: { findOne: ReturnType<typeof vi.fn> };
  let studentRepo: { findOne: ReturnType<typeof vi.fn> };
  let guardianRepo: { findOne: ReturnType<typeof vi.fn> };
  let sgRepo: { findOne: ReturnType<typeof vi.fn> };
  let notificationsService: { notifyStudentAbsence: ReturnType<typeof vi.fn> };
  let service: AttendanceService;

  beforeEach(() => {
    txManager = {
      findOne: vi.fn(() => Promise.resolve(null)),
      create: vi.fn((entity: unknown, data: Record<string, unknown>) => ({
        __entity: entity,
        id: 'row-1',
        ...data,
      })),
      save: vi.fn((entity: Record<string, unknown>) => Promise.resolve(entity)),
      delete: vi.fn(() => Promise.resolve({ affected: 1 })),
    };
    dataSource = {
      transaction: vi.fn((cb: (m: typeof txManager) => Promise<unknown>) =>
        cb(txManager),
      ),
    };
    attendanceRepo = {
      find: vi.fn(() => Promise.resolve([])),
      findOne: vi.fn(() =>
        Promise.resolve({
          id: 'att-1',
          studentId: 'st1',
          classId: 'c1',
          date: new Date('2026-12-18'),
          status: AttendanceStatus.ABSENT,
          recordedById: 'tu1',
        }),
      ),
      manager: { query: vi.fn(() => Promise.resolve([])) },
    };
    auditRepo = { find: vi.fn(() => Promise.resolve([])) };
    classRepo = {
      findOne: vi.fn(() =>
        Promise.resolve({ id: 'c1', gradeLevel: 9, academicYear: '2026/2027' }),
      ),
    };
    sectionRepo = {
      findOne: vi.fn(() => Promise.resolve({ id: 's1', homeroomTeacherId: 't1' })),
    };
    enrollmentRepo = {
      find: vi.fn(() =>
        Promise.resolve([
          { studentId: 'st1', classId: 'c1' },
          { studentId: 'st2', classId: 'c1' },
        ]),
      ),
      findOne: vi.fn(() => Promise.resolve({ studentId: 'st1', classId: 'c1' })),
    };
    teacherRepo = { findOne: vi.fn(() => Promise.resolve({ id: 't1', userId: 'tu1' })) };
    teacherSubjectRepo = { findOne: vi.fn(() => Promise.resolve(null)) };
    studentRepo = { findOne: vi.fn(() => Promise.resolve({ id: 'st1', userId: 'su1' })) };
    guardianRepo = { findOne: vi.fn(() => Promise.resolve(null)) };
    sgRepo = { findOne: vi.fn(() => Promise.resolve(null)) };
    notificationsService = {
      notifyStudentAbsence: vi.fn(() => Promise.resolve([])),
    };

    service = new AttendanceService(
      dataSource as unknown as DataSource,
      attendanceRepo as unknown as Repository<Attendance>,
      auditRepo as unknown as Repository<AttendanceAuditLog>,
      classRepo as unknown as Repository<Class>,
      sectionRepo as unknown as Repository<Section>,
      enrollmentRepo as unknown as Repository<Enrollment>,
      teacherRepo as unknown as Repository<Teacher>,
      teacherSubjectRepo as unknown as Repository<TeacherSubject>,
      studentRepo as unknown as Repository<Student>,
      guardianRepo as unknown as Repository<Guardian>,
      sgRepo as unknown as Repository<StudentGuardian>,
      notificationsService as unknown as NotificationsService,
    );
  });

  const teacherUser = { id: 'tu1', isActive: true, role: Role.TEACHER };

  it('rejects a teacher who is not assigned to the class', async () => {
    sectionRepo.findOne.mockResolvedValue(null);
    teacherSubjectRepo.findOne.mockResolvedValue(null);

    await expect(
      service.recordAttendance(
        {
          classId: 'c1',
          date: '2026-12-18',
          records: [{ studentId: 'st1', status: AttendanceStatus.PRESENT }],
        },
        teacherUser,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects marking students who are not enrolled in the class', async () => {
    enrollmentRepo.find.mockResolvedValue([{ studentId: 'st1', classId: 'c1' }]);

    await expect(
      service.recordAttendance(
        {
          classId: 'c1',
          date: '2026-12-18',
          records: [
            { studentId: 'st1', status: AttendanceStatus.PRESENT },
            { studentId: 'st-other', status: AttendanceStatus.ABSENT },
          ],
        },
        teacherUser,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks duplicate attendance when allowUpdate is false', async () => {
    txManager.findOne.mockResolvedValue({
      id: 'att-1',
      status: AttendanceStatus.PRESENT,
    });

    await expect(
      service.recordAttendance(
        {
          classId: 'c1',
          date: '2026-12-18',
          records: [{ studentId: 'st1', status: AttendanceStatus.ABSENT }],
        },
        teacherUser,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('updates attendance and writes an audit log preserving previous status when allowUpdate is true', async () => {
    txManager.findOne.mockResolvedValue({
      id: 'att-1',
      status: AttendanceStatus.ABSENT,
      recordedById: 'tu1',
    });

    const result = await service.recordAttendance(
      {
        classId: 'c1',
        date: '2026-12-18',
        allowUpdate: true,
        records: [
          {
            studentId: 'st1',
            status: AttendanceStatus.PRESENT,
            reason: 'Arrived late with slip',
          },
        ],
      },
      teacherUser,
    );

    expect(result.updated).toBe(1);
    expect(result.recorded).toBe(0);
    expect(txManager.create).toHaveBeenCalledWith(AttendanceAuditLog, {
      attendanceId: 'att-1',
      previousStatus: AttendanceStatus.ABSENT,
      newStatus: AttendanceStatus.PRESENT,
      reason: 'Arrived late with slip',
      changedById: 'tu1',
    });
  });

  it('records bulk attendance, creates audit entries, and notifies only for ABSENT students', async () => {
    const result = await service.recordAttendance(
      {
        classId: 'c1',
        date: '2026-12-18',
        records: [
          { studentId: 'st1', status: AttendanceStatus.PRESENT },
          { studentId: 'st2', status: AttendanceStatus.ABSENT },
        ],
      },
      teacherUser,
    );

    expect(result.recorded).toBe(2);
    expect(result.updated).toBe(0);
    expect(notificationsService.notifyStudentAbsence).toHaveBeenCalledTimes(1);
    expect(notificationsService.notifyStudentAbsence).toHaveBeenCalledWith(
      'st2',
      '2026-12-18',
    );
  });

  it('still succeeds when absence notification dispatch fails', async () => {
    notificationsService.notifyStudentAbsence.mockRejectedValue(
      new Error('email stub error'),
    );

    const result = await service.recordAttendance(
      {
        classId: 'c1',
        date: '2026-12-18',
        records: [{ studentId: 'st1', status: AttendanceStatus.ABSENT }],
      },
      teacherUser,
    );

    expect(result.recorded).toBe(1);
  });

  it('records LATE and EXCUSED into AbsentDate without dispatching absence notifications', async () => {
    const result = await service.recordAttendance(
      {
        classId: 'c1',
        date: '2026-12-18',
        records: [
          { studentId: 'st1', status: AttendanceStatus.LATE, reason: 'Bus delay' },
          { studentId: 'st2', status: AttendanceStatus.EXCUSED, reason: 'Clinic visit' },
        ],
      },
      teacherUser,
    );

    expect(result.recorded).toBe(2);
    expect(txManager.create).toHaveBeenCalledWith(
      AbsentDate,
      expect.objectContaining({
        studentId: 'st1',
        status: AbsenceStatus.LATE,
        reason: 'Bus delay',
      }),
    );
    expect(txManager.create).toHaveBeenCalledWith(
      AbsentDate,
      expect.objectContaining({
        studentId: 'st2',
        status: AbsenceStatus.EXCUSED,
        reason: 'Clinic visit',
      }),
    );
    expect(notificationsService.notifyStudentAbsence).not.toHaveBeenCalled();
  });

  it('computes daily attendance summary counts for all four statuses', async () => {
    attendanceRepo.find.mockResolvedValue([
      { status: AttendanceStatus.PRESENT },
      { status: AttendanceStatus.PRESENT },
      { status: AttendanceStatus.ABSENT },
      { status: AttendanceStatus.LATE },
      { status: AttendanceStatus.EXCUSED },
    ]);

    await expect(service.getDailySummary('2026-12-18')).resolves.toEqual({
      presentCount: 2,
      absentCount: 1,
      lateCount: 1,
      excusedCount: 1,
      total: 5,
    });
  });

  it('rejects invalid date ranges when querying attendance', async () => {
    await expect(
      service.findByClass(
        'c1',
        { fromDate: '2026-12-20', toDate: '2026-12-10' },
        teacherUser,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('checks authorization and returns slim attendance rows in one SQL query', async () => {
    attendanceRepo.manager.query.mockResolvedValueOnce([
      {
        classExists: true,
        isAuthorized: false,
        id: null,
      },
    ]);
    await expect(
      service.findByClass('c1', {}, teacherUser),
    ).rejects.toThrow(ForbiddenException);

    attendanceRepo.manager.query.mockResolvedValueOnce([
      {
        classExists: true,
        isAuthorized: true,
        id: 'att-1',
        studentId: 'st1',
        classId: 'c1',
        date: '2026-12-18',
        status: AttendanceStatus.LATE,
        studentCode: 'HS/2019/0101',
        firstName: 'Selam',
        fathersName: 'Tadesse',
        grandFathersname: 'Bekele',
      },
    ]);
    await expect(
      service.findByClass('c1', {}, teacherUser),
    ).resolves.toEqual([
      {
        id: 'att-1',
        studentId: 'st1',
        classId: 'c1',
        date: '2026-12-18',
        status: AttendanceStatus.LATE,
        student: {
          studentId: 'HS/2019/0101',
          user: {
            firstName: 'Selam',
            fathersName: 'Tadesse',
            grandFathersname: 'Bekele',
          },
        },
      },
    ]);
  });

  it('loads attendance for the authenticated student via findForCurrentStudent', async () => {
    attendanceRepo.find.mockResolvedValue([{ id: 'att-1' }]);

    await expect(
      service.findForCurrentStudent({
        id: 'su1',
        isActive: true,
        role: Role.STUDENT,
      }),
    ).resolves.toEqual([{ id: 'att-1' }]);
    expect(studentRepo.findOne).toHaveBeenCalledWith({
      where: { userId: 'su1' },
    });
  });

  it('blocks a student from viewing another student attendance', async () => {
    await expect(
      service.findByStudent('st1', {
        id: 'other-student-user',
        isActive: true,
        role: Role.STUDENT,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows a student to view their own attendance', async () => {
    await expect(
      service.findByStudent('st1', {
        id: 'su1',
        isActive: true,
        role: Role.STUDENT,
      }),
    ).resolves.toEqual([]);
  });

  it('rejects blank reason on correctAttendance and preserves audit log on valid correction (BR14)', async () => {
    await expect(
      service.correctAttendance(
        'att-1',
        { status: AttendanceStatus.PRESENT, reason: '   ' },
        teacherUser,
      ),
    ).rejects.toThrow(BadRequestException);

    txManager.findOne.mockResolvedValueOnce({
      id: 'abs-1',
      studentId: 'st1',
      absentDate: new Date('2026-12-18'),
      status: AbsenceStatus.ABSENT,
    });

    const corrected = await service.correctAttendance(
      'att-1',
      { status: AttendanceStatus.PRESENT, reason: 'Doctor note verified' },
      teacherUser,
    );

    expect(corrected.status).toBe(AttendanceStatus.PRESENT);
    expect(txManager.create).toHaveBeenCalledWith(AttendanceAuditLog, {
      attendanceId: 'att-1',
      previousStatus: AttendanceStatus.ABSENT,
      newStatus: AttendanceStatus.PRESENT,
      reason: 'Doctor note verified',
      changedById: 'tu1',
    });
    expect(txManager.delete).toHaveBeenCalledWith(AbsentDate, { id: 'abs-1' });
  });

  it('scopes attendance audit history to oversight roles and assigned teachers', async () => {
    await expect(
      service.findAuditHistory('att-1', {
        id: 'su1',
        isActive: true,
        role: Role.STUDENT,
      }),
    ).rejects.toThrow(ForbiddenException);

    sectionRepo.findOne.mockResolvedValueOnce(null);
    teacherSubjectRepo.findOne.mockResolvedValueOnce(null);
    await expect(
      service.findAuditHistory('att-1', teacherUser),
    ).rejects.toThrow(ForbiddenException);

    auditRepo.find.mockResolvedValueOnce([{ id: 'log-1' }]);
    await expect(
      service.findAuditHistory('att-1', {
        id: 'au1',
        isActive: true,
        role: Role.SCHOOL_ADMINISTRATOR,
      }),
    ).resolves.toEqual([{ id: 'log-1' }]);
  });
});
