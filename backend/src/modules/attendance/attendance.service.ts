import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Between,
  DataSource,
  In,
  LessThanOrEqual,
  MoreThanOrEqual,
  Repository,
} from 'typeorm';
import { AbsenceStatus } from '../../config/absence-status.enum.js';
import { EnrollmentStatus } from '../../config/enrollment-status.enum.js';
import { Role } from '../../config/roles.enum.js';
import { Class } from '../academics/class.entity.js';
import { Enrollment } from '../academics/enrollment.entity.js';
import { Section } from '../academics/section.entity.js';
import type { AuthenticatedUserDTO } from '../auth/dto/authenticated-user.dto.js';
import { Guardian } from '../guardians/guardian.entity.js';
import { StudentGuardian } from '../guardians/student-guardian.entity.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { Student } from '../students/student.entity.js';
import { TeacherSubject } from '../subjects/teacher-subject.entity.js';
import { Teacher } from '../teachers/teacher.entity.js';
import { AbsentDate } from './absent-date.entity.js';
import { AttendanceAuditLog } from './attendance-audit-log.entity.js';
import { Attendance, AttendanceStatus } from './attendance.entity.js';
import type { CorrectAttendanceDTO } from './dto/correct-attendance.dto.js';
import type { RecordAttendanceDTO } from './dto/record-attendance.dto.js';

export interface AttendanceSummary {
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
  total: number;
}

export interface AttendanceDateFilters {
  date?: string | Date;
  fromDate?: string | Date;
  toDate?: string | Date;
}

export interface RecordAttendanceResult {
  recorded: number;
  updated: number;
  records: Attendance[];
}

function getRoles(user: AuthenticatedUserDTO): Set<Role> {
  return new Set<Role>([
    ...(user.role ? [user.role] : []),
    ...(user.roles ?? []),
  ]);
}

function toDateOnly(value: string | Date): Date {
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException('Invalid attendance date');
    }
    return parsed;
  }
  return value;
}

function buildDateWhere(filters: AttendanceDateFilters) {
  if (filters.date) {
    return toDateOnly(filters.date);
  }
  const from = filters.fromDate ? toDateOnly(filters.fromDate) : undefined;
  const to = filters.toDate ? toDateOnly(filters.toDate) : undefined;
  if (from && to) {
    if (from.getTime() > to.getTime()) {
      throw new BadRequestException('fromDate must be on or before toDate');
    }
    return Between(from, to);
  }
  if (from) {
    return MoreThanOrEqual(from);
  }
  if (to) {
    return LessThanOrEqual(to);
  }
  return undefined;
}

function mapAbsenceStatus(status: AttendanceStatus): AbsenceStatus | null {
  switch (status) {
    case AttendanceStatus.ABSENT:
      return AbsenceStatus.ABSENT;
    case AttendanceStatus.LATE:
      return AbsenceStatus.LATE;
    case AttendanceStatus.EXCUSED:
      return AbsenceStatus.EXCUSED;
    default:
      return null;
  }
}

/**
 * Manages attendance recording (single & bulk), duplicate/correction policies,
 * immutable audit trails (SRS BR14 / NFR-9.7), scoped history, and summaries (US-05).
 */
@Injectable()
export class AttendanceService {
  private readonly logger = new Logger(AttendanceService.name);

  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Attendance)
    private readonly attendanceRepo: Repository<Attendance>,
    @InjectRepository(AttendanceAuditLog)
    private readonly auditRepo: Repository<AttendanceAuditLog>,
    @InjectRepository(Class)
    private readonly classRepo: Repository<Class>,
    @InjectRepository(Section)
    private readonly sectionRepo: Repository<Section>,
    @InjectRepository(Enrollment)
    private readonly enrollmentRepo: Repository<Enrollment>,
    @InjectRepository(Teacher)
    private readonly teacherRepo: Repository<Teacher>,
    @InjectRepository(TeacherSubject)
    private readonly teacherSubjectRepo: Repository<TeacherSubject>,
    @InjectRepository(Student)
    private readonly studentRepo: Repository<Student>,
    @InjectRepository(Guardian)
    private readonly guardianRepo: Repository<Guardian>,
    @InjectRepository(StudentGuardian)
    private readonly studentGuardianRepo: Repository<StudentGuardian>,
    private readonly notificationsService: NotificationsService,
  ) {}

  /**
   * Records attendance for one or more students enrolled in the given class.
   * Teachers may only record for classes they are assigned to (SRS BR15).
   * Duplicates are blocked with 409 unless allowUpdate is explicitly true.
   */
  async recordAttendance(
    dto: RecordAttendanceDTO,
    currentUser: AuthenticatedUserDTO,
  ): Promise<RecordAttendanceResult> {
    const cls = await this.classRepo.findOne({ where: { id: dto.classId } });
    if (!cls) {
      throw new NotFoundException(`Class ${dto.classId} not found`);
    }

    await this.assertTeacherAssignedIfTeacher(cls, currentUser);

    const uniqueStudentIds = [...new Set(dto.records.map((r) => r.studentId))];
    if (uniqueStudentIds.length !== dto.records.length) {
      throw new BadRequestException(
        'Duplicate student entries found in the same attendance request',
      );
    }

    const enrollments = await this.enrollmentRepo.find({
      where: {
        classId: cls.id,
        studentId: In(uniqueStudentIds),
        status: EnrollmentStatus.ACTIVE,
      },
    });
    const enrolledIds = new Set(enrollments.map((e) => e.studentId));
    const unenrolledIds = uniqueStudentIds.filter((id) => !enrolledIds.has(id));
    if (unenrolledIds.length > 0) {
      throw new BadRequestException(
        `Students not actively enrolled in class ${cls.id}: ${unenrolledIds.join(', ')}`,
      );
    }

    const targetDate = toDateOnly(dto.date);
    const allowUpdate = dto.allowUpdate === true;

    const result = await this.dataSource.transaction(async (manager) => {
      const savedRecords: Attendance[] = [];
      const newlyAbsentStudentIds: string[] = [];
      let recorded = 0;
      let updated = 0;

      for (const item of dto.records) {
        const existing = await manager.findOne(Attendance, {
          where: {
            studentId: item.studentId,
            classId: cls.id,
            date: targetDate,
          },
        });

        if (existing) {
          if (!allowUpdate) {
            throw new ConflictException(
              `Attendance already recorded for student ${item.studentId} on ${dto.date}`,
            );
          }

          const previousStatus = existing.status;
          existing.status = item.status;
          existing.recordedById = currentUser.id;
          const updatedRow = await manager.save(existing);

          await manager.save(
            manager.create(AttendanceAuditLog, {
              attendanceId: updatedRow.id,
              previousStatus,
              newStatus: item.status,
              reason: item.reason ?? null,
              changedById: currentUser.id,
            }),
          );

          const updatedAbsenceStatus = mapAbsenceStatus(item.status);
          if (updatedAbsenceStatus) {
            const existingAbsent = await manager.findOne(AbsentDate, {
              where: { studentId: item.studentId, absentDate: targetDate },
            });
            if (existingAbsent) {
              existingAbsent.status = updatedAbsenceStatus;
              existingAbsent.reason = item.reason ?? existingAbsent.reason;
              existingAbsent.correctedByUserId = currentUser.id;
              existingAbsent.correctedAt = new Date();
              await manager.save(existingAbsent);
            } else {
              await manager.save(
                manager.create(AbsentDate, {
                  studentId: item.studentId,
                  absentDate: targetDate,
                  status: updatedAbsenceStatus,
                  reason: item.reason ?? null,
                  recordedByUserId: currentUser.id,
                  parentNotified: false,
                }),
              );
            }
          }

          savedRecords.push(updatedRow);
          updated++;
        } else {
          const createdRow = await manager.save(
            manager.create(Attendance, {
              studentId: item.studentId,
              classId: cls.id,
              date: targetDate,
              status: item.status,
              recordedById: currentUser.id,
            }),
          );

          await manager.save(
            manager.create(AttendanceAuditLog, {
              attendanceId: createdRow.id,
              previousStatus: null,
              newStatus: item.status,
              reason: item.reason ?? null,
              changedById: currentUser.id,
            }),
          );

          const absenceStatus = mapAbsenceStatus(item.status);
          if (absenceStatus) {
            const existingAbsent = await manager.findOne(AbsentDate, {
              where: { studentId: item.studentId, absentDate: targetDate },
            });
            if (!existingAbsent) {
              await manager.save(
                manager.create(AbsentDate, {
                  studentId: item.studentId,
                  absentDate: targetDate,
                  status: absenceStatus,
                  reason: item.reason ?? null,
                  recordedByUserId: currentUser.id,
                  parentNotified: false,
                }),
              );
            }
            if (item.status === AttendanceStatus.ABSENT) {
              newlyAbsentStudentIds.push(item.studentId);
            }
          }

          savedRecords.push(createdRow);
          recorded++;
        }
      }

      return { recorded, updated, records: savedRecords, newlyAbsentStudentIds };
    });

    // Fire absence notifications after commit so failures never block saving attendance (US-06 T-6.2)
    for (const studentId of result.newlyAbsentStudentIds) {
      try {
        await this.notificationsService.notifyStudentAbsence(
          studentId,
          dto.date,
        );
      } catch (error) {
        this.logger.warn(
          `Failed to dispatch absence notification (studentId=${studentId}): ${error instanceof Error ? error.message : 'unknown error'}`,
        );
      }
    }

    return {
      recorded: result.recorded,
      updated: result.updated,
      records: result.records,
    };
  }

  async findByClass(
    classId: string,
    filters: AttendanceDateFilters,
    currentUser?: AuthenticatedUserDTO,
  ): Promise<Attendance[]> {
    const from = filters.fromDate ? toDateOnly(filters.fromDate) : undefined;
    const to = filters.toDate ? toDateOnly(filters.toDate) : undefined;
    if (!filters.date && from && to && from.getTime() > to.getTime()) {
      throw new BadRequestException('fromDate must be on or before toDate');
    }

    const roles = currentUser ? getRoles(currentUser) : new Set<Role>();
    const needsTeacherCheck =
      Boolean(currentUser) &&
      !roles.has(Role.SCHOOL_ADMINISTRATOR) &&
      roles.has(Role.TEACHER);

    const params: unknown[] = [classId, needsTeacherCheck, currentUser?.id ?? null];
    const dateClauses: string[] = [];
    if (filters.date) {
      params.push(toDateOnly(filters.date));
      dateClauses.push(`a.date = $${params.length}::date`);
    } else {
      if (from) {
        params.push(from);
        dateClauses.push(`a.date >= $${params.length}::date`);
      }
      if (to) {
        params.push(to);
        dateClauses.push(`a.date <= $${params.length}::date`);
      }
    }
    const extraDateSql = dateClauses.length
      ? ` AND ${dateClauses.join(' AND ')}`
      : '';

    // Single round trip checks class existence, teacher assignment, and returns slim rows
    const rows: Array<{
      classExists: boolean;
      isAuthorized: boolean;
      id: string | null;
      studentId: string | null;
      classId: string | null;
      date: Date | string | null;
      status: AttendanceStatus | null;
      studentCode: string | null;
      firstName: string | null;
      fathersName: string | null;
      grandFathersname: string | null;
    }> = await this.attendanceRepo.manager.query(
      `WITH target_class AS (
         SELECT c.id, c.grade_level, c.academic_year
         FROM "classes" c
         WHERE c.id = $1
       ),
       auth_check AS (
         SELECT
           EXISTS(SELECT 1 FROM target_class) AS class_exists,
           (
             $2::boolean = false
             OR EXISTS (
               SELECT 1
               FROM target_class tc
               INNER JOIN "teachers" t ON t.user_id = $3
               WHERE EXISTS (
                 SELECT 1 FROM "sections" s
                 WHERE s.class_id = tc.id AND s.homeroom_teacher_id = t.id
               )
               OR EXISTS (
                 SELECT 1 FROM "teacher_subjects" tsub
                 WHERE tsub.teacher_id = t.id
                   AND tsub.grade_level = tc.grade_level
                   AND tsub.academic_year = tc.academic_year
               )
             )
           ) AS is_authorized
       )
       SELECT
         ac.class_exists AS "classExists",
         ac.is_authorized AS "isAuthorized",
         a.id,
         a.student_id AS "studentId",
         a.class_id AS "classId",
         a.date,
         a.status,
         s.student_id AS "studentCode",
         u.first_name AS "firstName",
         u.fathers_name AS "fathersName",
         u.grand_fathers_name AS "grandFathersname"
       FROM auth_check ac
       LEFT JOIN "attendance" a
         ON ac.class_exists AND ac.is_authorized AND a.class_id = $1${extraDateSql}
       LEFT JOIN "students" s ON s.id = a.student_id
       LEFT JOIN "users" u ON u.id = s.user_id
       ORDER BY a.date DESC NULLS LAST, s.student_id ASC NULLS LAST`,
      params,
    );

    const status = rows[0];
    if (!status || !status.classExists) {
      throw new NotFoundException(`Class ${classId} not found`);
    }
    if (!status.isAuthorized) {
      throw new ForbiddenException('You are not assigned to this class');
    }

    return rows
      .filter((row) => row.id !== null)
      .map((row) => ({
        id: row.id,
        studentId: row.studentId,
        classId: row.classId,
        date: row.date,
        status: row.status,
        student: {
          studentId: row.studentCode,
          user: {
            firstName: row.firstName,
            fathersName: row.fathersName,
            grandFathersname: row.grandFathersname,
          },
        },
      })) as Attendance[];
  }

  async findByClassAndDate(
    classId: string,
    date: string | Date,
    currentUser?: AuthenticatedUserDTO,
  ): Promise<Attendance[]> {
    return this.findByClass(classId, { date }, currentUser);
  }

  /**
   * Returns attendance history for the authenticated student (SRS NFR-9.5).
   */
  async findForCurrentStudent(
    currentUser: AuthenticatedUserDTO,
    filters: AttendanceDateFilters = {},
  ): Promise<Attendance[]> {
    const student = await this.studentRepo.findOne({
      where: { userId: currentUser.id },
    });
    if (!student) {
      throw new NotFoundException('Student profile not found');
    }

    const dateWhere = buildDateWhere(filters);
    return this.attendanceRepo.find({
      where: {
        studentId: student.id,
        ...(dateWhere ? { date: dateWhere } : {}),
      },
      order: { date: 'DESC' },
    });
  }

  /**
   * Returns attendance history for a student after enforcing role and ownership scoping (SRS NFR-9.5).
   */
  async findByStudent(
    studentId: string,
    currentUser: AuthenticatedUserDTO,
    filters: AttendanceDateFilters = {},
  ): Promise<Attendance[]> {
    const student = await this.studentRepo.findOne({
      where: { id: studentId },
    });
    if (!student) {
      throw new NotFoundException(`Student ${studentId} not found`);
    }

    await this.assertCanViewStudentAttendance(student, currentUser);

    const dateWhere = buildDateWhere(filters);
    return this.attendanceRepo.find({
      where: {
        studentId,
        ...(dateWhere ? { date: dateWhere } : {}),
      },
      order: { date: 'DESC' },
    });
  }

  /**
   * Corrects an existing attendance record with a mandatory non-empty reason,
   * preserving previous and new values in immutable audit history (SRS BR14, NFR-9.7).
   */
  async correctAttendance(
    attendanceId: string,
    dto: CorrectAttendanceDTO,
    currentUser: AuthenticatedUserDTO,
  ): Promise<Attendance> {
    const reason = dto.reason?.trim() ?? '';
    if (!reason) {
      throw new BadRequestException('A non-empty correction reason is required');
    }

    const record = await this.attendanceRepo.findOne({
      where: { id: attendanceId },
    });
    if (!record) {
      throw new NotFoundException(`Attendance record ${attendanceId} not found`);
    }

    const cls = await this.classRepo.findOne({ where: { id: record.classId } });
    if (!cls) {
      throw new NotFoundException(`Class ${record.classId} not found`);
    }
    await this.assertTeacherAssignedIfTeacher(cls, currentUser);

    return this.dataSource.transaction(async (manager) => {
      const previousStatus = record.status;
      record.status = dto.status;
      record.recordedById = currentUser.id;
      const saved = await manager.save(record);

      await manager.save(
        manager.create(AttendanceAuditLog, {
          attendanceId: saved.id,
          previousStatus,
          newStatus: dto.status,
          reason,
          changedById: currentUser.id,
        }),
      );

      const absenceStatus = mapAbsenceStatus(dto.status);
      const existingAbsent = await manager.findOne(AbsentDate, {
        where: { studentId: record.studentId, absentDate: record.date },
      });
      if (absenceStatus) {
        if (existingAbsent) {
          existingAbsent.status = absenceStatus;
          existingAbsent.reason = reason;
          existingAbsent.correctedByUserId = currentUser.id;
          existingAbsent.correctedAt = new Date();
          await manager.save(existingAbsent);
        } else {
          await manager.save(
            manager.create(AbsentDate, {
              studentId: record.studentId,
              absentDate: record.date,
              status: absenceStatus,
              reason,
              recordedByUserId: currentUser.id,
              parentNotified: false,
            }),
          );
        }
      } else if (existingAbsent) {
        await manager.delete(AbsentDate, { id: existingAbsent.id });
      }

      return saved;
    });
  }

  async findAuditHistory(
    attendanceId: string,
    currentUser?: AuthenticatedUserDTO,
  ): Promise<AttendanceAuditLog[]> {
    const record = await this.attendanceRepo.findOne({
      where: { id: attendanceId },
    });
    if (!record) {
      throw new NotFoundException(`Attendance record ${attendanceId} not found`);
    }

    if (currentUser) {
      const roles = getRoles(currentUser);
      const isOversight =
        roles.has(Role.SCHOOL_ADMINISTRATOR) ||
        roles.has(Role.OFFICE_CLERK) ||
        roles.has(Role.GUIDANCE_COUNSELOR);
      if (!isOversight) {
        if (!roles.has(Role.TEACHER)) {
          throw new ForbiddenException(
            'Not authorized to view attendance audit history',
          );
        }
        const cls = await this.classRepo.findOne({
          where: { id: record.classId },
        });
        if (!cls) {
          throw new NotFoundException(`Class ${record.classId} not found`);
        }
        await this.assertTeacherAssignedIfTeacher(cls, currentUser);
      }
    }

    return this.auditRepo.find({
      where: { attendanceId },
      relations: { changedBy: true },
      order: { changedAt: 'ASC' },
    });
  }

  async getDailySummary(date: string): Promise<AttendanceSummary> {
    if (!date || typeof date !== 'string' || !date.trim()) {
      throw new BadRequestException('date query parameter is required');
    }
    const targetDate = toDateOnly(date);
    return this.computeSummary({ date: targetDate });
  }

  async getClassSummary(
    classId: string,
    date?: string,
  ): Promise<AttendanceSummary> {
    const cls = await this.classRepo.findOne({ where: { id: classId } });
    if (!cls) {
      throw new NotFoundException(`Class ${classId} not found`);
    }
    return this.computeSummary({
      classId,
      ...(date ? { date: toDateOnly(date) } : {}),
    });
  }

  private async computeSummary(where: {
    classId?: string;
    date?: Date;
  }): Promise<AttendanceSummary> {
    const rows = await this.attendanceRepo.find({ where });
    let presentCount = 0;
    let absentCount = 0;
    let lateCount = 0;
    let excusedCount = 0;

    for (const row of rows) {
      if (row.status === AttendanceStatus.PRESENT) {
        presentCount++;
      } else if (row.status === AttendanceStatus.ABSENT) {
        absentCount++;
      } else if (row.status === AttendanceStatus.LATE) {
        lateCount++;
      } else if (row.status === AttendanceStatus.EXCUSED) {
        excusedCount++;
      }
    }

    return {
      presentCount,
      absentCount,
      lateCount,
      excusedCount,
      total: presentCount + absentCount + lateCount + excusedCount,
    };
  }

  private async assertTeacherAssignedIfTeacher(
    cls: Class,
    currentUser: AuthenticatedUserDTO,
    preloadedTeacher?: Teacher | null,
  ): Promise<void> {
    const roles = getRoles(currentUser);
    if (roles.has(Role.SCHOOL_ADMINISTRATOR)) {
      return;
    }

    if (!roles.has(Role.TEACHER)) {
      return;
    }

    const teacher =
      preloadedTeacher !== undefined
        ? preloadedTeacher
        : await this.teacherRepo.findOne({
            where: { userId: currentUser.id },
          });
    if (!teacher) {
      throw new ForbiddenException('Teacher profile not found');
    }

    const [homeroomSection, subjectAssignment] = await Promise.all([
      this.sectionRepo.findOne({
        where: { classId: cls.id, homeroomTeacherId: teacher.id },
      }),
      this.teacherSubjectRepo.findOne({
        where: {
          teacherId: teacher.id,
          gradeLevel: cls.gradeLevel,
          academicYear: cls.academicYear,
        },
      }),
    ]);
    if (homeroomSection || subjectAssignment) {
      return;
    }

    throw new ForbiddenException(
      'You are not assigned to this class',
    );
  }

  private async assertCanViewStudentAttendance(
    student: Student,
    currentUser: AuthenticatedUserDTO,
  ): Promise<void> {
    const roles = getRoles(currentUser);

    if (
      roles.has(Role.SCHOOL_ADMINISTRATOR) ||
      roles.has(Role.OFFICE_CLERK) ||
      roles.has(Role.GUIDANCE_COUNSELOR)
    ) {
      return;
    }

    if (
      (roles.has(Role.STUDENT) || roles.has(Role.CLASS_REPRESENTATIVE)) &&
      student.userId === currentUser.id
    ) {
      return;
    }

    if (roles.has(Role.GUARDIAN)) {
      const guardian = await this.guardianRepo.findOne({
        where: { userId: currentUser.id },
      });
      if (guardian) {
        const verifiedLink = await this.studentGuardianRepo.findOne({
          where: {
            studentId: student.id,
            guardianId: guardian.id,
            isVerified: true,
          },
        });
        if (verifiedLink) {
          return;
        }
      }
    }

    if (roles.has(Role.TEACHER)) {
      const enrollment = await this.enrollmentRepo.findOne({
        where: { studentId: student.id, status: EnrollmentStatus.ACTIVE },
      });
      if (enrollment) {
        const cls = await this.classRepo.findOne({
          where: { id: enrollment.classId },
        });
        if (cls) {
          await this.assertTeacherAssignedIfTeacher(cls, currentUser);
          return;
        }
      }
    }

    throw new ForbiddenException(
      'Not authorized to view attendance for this student',
    );
  }
}
