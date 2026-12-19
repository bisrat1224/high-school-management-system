import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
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
import type { RecordAttendanceDTO } from './dto/record-attendance.dto.js';

export interface AttendanceSummary {
  presentCount: number;
  absentCount: number;
  total: number;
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

          if (item.status === AttendanceStatus.ABSENT) {
            const existingAbsent = await manager.findOne(AbsentDate, {
              where: { studentId: item.studentId, absentDate: targetDate },
            });
            if (!existingAbsent) {
              await manager.save(
                manager.create(AbsentDate, {
                  studentId: item.studentId,
                  absentDate: targetDate,
                  status: AbsenceStatus.ABSENT,
                  reason: item.reason ?? null,
                  recordedByUserId: currentUser.id,
                  parentNotified: false,
                }),
              );
            }
            newlyAbsentStudentIds.push(item.studentId);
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

  async findByClassAndDate(
    classId: string,
    date: string | Date,
    currentUser?: AuthenticatedUserDTO,
  ): Promise<Attendance[]> {
    const cls = await this.classRepo.findOne({ where: { id: classId } });
    if (!cls) {
      throw new NotFoundException(`Class ${classId} not found`);
    }
    if (currentUser) {
      await this.assertTeacherAssignedIfTeacher(cls, currentUser);
    }

    const targetDate = toDateOnly(date);
    return this.attendanceRepo.find({
      where: { classId, date: targetDate },
      relations: { student: { user: true } },
    });
  }

  /**
   * Returns attendance history for a student after enforcing role and ownership scoping (SRS NFR-9.5).
   */
  async findByStudent(
    studentId: string,
    currentUser: AuthenticatedUserDTO,
  ): Promise<Attendance[]> {
    const student = await this.studentRepo.findOne({
      where: { id: studentId },
    });
    if (!student) {
      throw new NotFoundException(`Student ${studentId} not found`);
    }

    await this.assertCanViewStudentAttendance(student, currentUser);

    return this.attendanceRepo.find({
      where: { studentId },
      order: { date: 'DESC' },
    });
  }

  findAuditHistory(attendanceId: string): Promise<AttendanceAuditLog[]> {
    return this.auditRepo.find({
      where: { attendanceId },
      order: { changedAt: 'ASC' },
    });
  }

  async getDailySummary(date: string): Promise<AttendanceSummary> {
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

    for (const row of rows) {
      if (row.status === AttendanceStatus.PRESENT) {
        presentCount++;
      } else if (row.status === AttendanceStatus.ABSENT) {
        absentCount++;
      }
    }

    return {
      presentCount,
      absentCount,
      total: presentCount + absentCount,
    };
  }

  private async assertTeacherAssignedIfTeacher(
    cls: Class,
    currentUser: AuthenticatedUserDTO,
  ): Promise<void> {
    const roles = getRoles(currentUser);
    if (roles.has(Role.SCHOOL_ADMINISTRATOR)) {
      return;
    }

    if (!roles.has(Role.TEACHER)) {
      return;
    }

    const teacher = await this.teacherRepo.findOne({
      where: { userId: currentUser.id },
    });
    if (!teacher) {
      throw new ForbiddenException('Teacher profile not found');
    }

    const homeroomSection = await this.sectionRepo.findOne({
      where: { classId: cls.id, homeroomTeacherId: teacher.id },
    });
    if (homeroomSection) {
      return;
    }

    const subjectAssignment = await this.teacherSubjectRepo.findOne({
      where: {
        teacherId: teacher.id,
        gradeLevel: cls.gradeLevel,
        academicYear: cls.academicYear,
      },
    });
    if (subjectAssignment) {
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
