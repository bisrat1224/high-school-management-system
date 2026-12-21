import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { EnrollmentStatus } from '../../config/enrollment-status.enum.js';
import { Role } from '../../config/roles.enum.js';
import { isUniqueViolation } from '../../utils/postgres-error.util.js';
import type { AuthenticatedUserDTO } from '../auth/dto/authenticated-user.dto.js';
import { Guardian } from '../guardians/guardian.entity.js';
import { StudentGuardian } from '../guardians/student-guardian.entity.js';
import { Student } from '../students/student.entity.js';
import { TeacherSubject } from '../subjects/teacher-subject.entity.js';
import { Teacher } from '../teachers/teacher.entity.js';
import { Class } from './class.entity.js';
import type { CreateClassDTO } from './dto/create-class.dto.js';
import type { CreateEnrollmentDTO } from './dto/create-enrollment.dto.js';
import type { CreateSectionDTO } from './dto/create-section.dto.js';
import type {
  PromoteStudentDTO,
  TransferStudentDTO,
} from './dto/transfer-student.dto.js';
import {
  EnrollmentTransfer,
  EnrollmentTransferType,
} from './enrollment-transfer.entity.js';
import { Enrollment } from './enrollment.entity.js';
import { Section } from './section.entity.js';

const ALL_CLASSES_ROLES = new Set<Role>([
  Role.SCHOOL_ADMINISTRATOR,
  Role.OFFICE_CLERK,
  Role.GUIDANCE_COUNSELOR,
]);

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
    @InjectRepository(Teacher)
    private readonly teacherRepo: Repository<Teacher>,
    @InjectRepository(TeacherSubject)
    private readonly teacherSubjectRepo: Repository<TeacherSubject>,
    private readonly dataSource: DataSource,
    @InjectRepository(EnrollmentTransfer)
    private readonly transferRepo: Repository<EnrollmentTransfer>,
    @InjectRepository(Guardian)
    private readonly guardianRepo: Repository<Guardian>,
    @InjectRepository(StudentGuardian)
    private readonly studentGuardianRepo: Repository<StudentGuardian>,
  ) {}

  async findAllClasses(currentUser?: AuthenticatedUserDTO): Promise<Class[]> {
    const roles = currentUser
      ? new Set<Role>([
          ...(currentUser.role ? [currentUser.role] : []),
          ...(currentUser.roles ?? []),
        ])
      : new Set<Role>();
    const isStaff =
      !currentUser || [...roles].some((role) => ALL_CLASSES_ROLES.has(role));
    const isTeacher = roles.has(Role.TEACHER);
    const isStudent =
      roles.has(Role.STUDENT) || roles.has(Role.CLASS_REPRESENTATIVE);

    if (!isStaff && !isTeacher && !isStudent) {
      return [];
    }

    const params: unknown[] = [];
    let whereClause = '';
    if (!isStaff && currentUser) {
      params.push(currentUser.id);
      if (isTeacher) {
        whereClause = `WHERE EXISTS (
          SELECT 1
          FROM "teachers" t
          WHERE t.user_id = $1
            AND (
              EXISTS (
                SELECT 1 FROM "sections" ts
                WHERE ts.class_id = c.id AND ts.homeroom_teacher_id = t.id
              )
              OR EXISTS (
                SELECT 1 FROM "teacher_subjects" tsub
                WHERE tsub.teacher_id = t.id
                  AND tsub.grade_level = c.grade_level
                  AND tsub.academic_year = c.academic_year
              )
            )
        )`;
      } else {
        params.push(EnrollmentStatus.ACTIVE);
        whereClause = `WHERE EXISTS (
          SELECT 1
          FROM "enrollments" e
          INNER JOIN "students" st ON st.id = e.student_id
          WHERE st.user_id = $1
            AND e.class_id = c.id
            AND e.status = $2
        )`;
      }
    }

    return this.classRepo.manager.query(
      `SELECT
         c.id,
         c.name,
         c.grade_level AS "gradeLevel",
         c.academic_year AS "academicYear",
         COALESCE(
           JSON_AGG(
             JSON_BUILD_OBJECT('id', sec.id, 'name', sec.name, 'classId', sec.class_id)
             ORDER BY sec.name ASC
           ) FILTER (WHERE sec.id IS NOT NULL),
           '[]'::json
         ) AS sections
       FROM "classes" c
       LEFT JOIN "sections" sec ON sec.class_id = c.id
       ${whereClause}
       GROUP BY c.id
       ORDER BY c.grade_level ASC, c.name ASC`,
      params,
    );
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

  /**
   * Transfers a student internally (to another class/section) or externally
   * while preserving prior enrollment records and logging an audit entry (SRS BR19).
   */
  async transferStudent(
    studentId: string,
    dto: TransferStudentDTO,
    currentUser: AuthenticatedUserDTO,
  ): Promise<{ transfer: EnrollmentTransfer; enrollment: Enrollment | null }> {
    const student = await this.studentRepo.findOne({ where: { id: studentId } });
    if (!student) {
      throw new NotFoundException(`Student ${studentId} not found`);
    }

    const currentEnrollment = await this.enrollmentRepo.findOne({
      where: { studentId, status: EnrollmentStatus.ACTIVE },
      order: { academicYear: 'DESC', enrolledAt: 'DESC' },
    });

    if (dto.type === EnrollmentTransferType.TRANSFER_EXTERNAL) {
      const destinationSchool = dto.destinationSchool?.trim() ?? '';
      if (!destinationSchool) {
        throw new BadRequestException(
          'destinationSchool is required for external transfers',
        );
      }

      return this.dataSource.transaction(async (manager) => {
        if (currentEnrollment) {
          currentEnrollment.status = EnrollmentStatus.TRANSFERRED;
          await manager.save(currentEnrollment);
        }

        student.enrollmentStatus = EnrollmentStatus.TRANSFERRED;
        await manager.save(student);

        const transfer = await manager.save(
          manager.create(EnrollmentTransfer, {
            studentId: student.id,
            type: EnrollmentTransferType.TRANSFER_EXTERNAL,
            fromEnrollmentId: currentEnrollment?.id ?? null,
            toEnrollmentId: null,
            fromClassId: currentEnrollment?.classId ?? null,
            toClassId: null,
            destinationSchool,
            effectiveAcademicYear: dto.effectiveAcademicYear,
            reason: dto.reason ?? null,
            recordedById: currentUser.id,
          }),
        );

        return { transfer, enrollment: currentEnrollment ?? null };
      });
    }

    if (!dto.classId || !dto.sectionId) {
      throw new BadRequestException(
        'classId and sectionId are required for internal transfers',
      );
    }

    const [targetClass, targetSection] = await Promise.all([
      this.classRepo.findOne({ where: { id: dto.classId } }),
      this.sectionRepo.findOne({ where: { id: dto.sectionId } }),
    ]);
    if (!targetClass) {
      throw new NotFoundException(`Class ${dto.classId} not found`);
    }
    if (!targetSection) {
      throw new NotFoundException(`Section ${dto.sectionId} not found`);
    }
    if (targetSection.classId !== targetClass.id) {
      throw new BadRequestException(
        'Section does not belong to the specified class',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const fromEnrollmentId = currentEnrollment?.id ?? null;
      const fromClassId = currentEnrollment?.classId ?? null;
      let targetEnrollment: Enrollment;

      if (
        currentEnrollment &&
        currentEnrollment.academicYear === dto.effectiveAcademicYear
      ) {
        currentEnrollment.classId = targetClass.id;
        currentEnrollment.sectionId = targetSection.id;
        currentEnrollment.status = EnrollmentStatus.ACTIVE;
        targetEnrollment = await manager.save(currentEnrollment);
      } else {
        if (currentEnrollment) {
          currentEnrollment.status = EnrollmentStatus.TRANSFERRED;
          await manager.save(currentEnrollment);
        }
        targetEnrollment = await manager.save(
          manager.create(Enrollment, {
            studentId: student.id,
            classId: targetClass.id,
            sectionId: targetSection.id,
            academicYear: dto.effectiveAcademicYear,
            status: EnrollmentStatus.ACTIVE,
          }),
        );
      }

      student.gradeLevel = targetClass.gradeLevel;
      student.section = targetSection.name;
      student.academicYear = dto.effectiveAcademicYear;
      student.enrollmentStatus = EnrollmentStatus.ACTIVE;
      await manager.save(student);

      const transfer = await manager.save(
        manager.create(EnrollmentTransfer, {
          studentId: student.id,
          type: EnrollmentTransferType.TRANSFER_INTERNAL,
          fromEnrollmentId,
          toEnrollmentId: targetEnrollment.id,
          fromClassId,
          toClassId: targetClass.id,
          destinationSchool: null,
          effectiveAcademicYear: dto.effectiveAcademicYear,
          reason: dto.reason ?? null,
          recordedById: currentUser.id,
        }),
      );

      return { transfer, enrollment: targetEnrollment };
    });
  }

  /**
   * Promotes a student to a new academic year/class, preserving the prior
   * enrollment row intact and logging an audit record (SRS BR19).
   */
  async promoteStudent(
    studentId: string,
    dto: PromoteStudentDTO,
    currentUser: AuthenticatedUserDTO,
  ): Promise<{ transfer: EnrollmentTransfer; enrollment: Enrollment }> {
    const [student, targetClass, targetSection, existingTargetYear] =
      await Promise.all([
        this.studentRepo.findOne({ where: { id: studentId } }),
        this.classRepo.findOne({ where: { id: dto.classId } }),
        this.sectionRepo.findOne({ where: { id: dto.sectionId } }),
        this.enrollmentRepo.findOne({
          where: { studentId, academicYear: dto.effectiveAcademicYear },
        }),
      ]);

    if (!student) {
      throw new NotFoundException(`Student ${studentId} not found`);
    }
    if (!targetClass) {
      throw new NotFoundException(`Class ${dto.classId} not found`);
    }
    if (!targetSection) {
      throw new NotFoundException(`Section ${dto.sectionId} not found`);
    }
    if (targetSection.classId !== targetClass.id) {
      throw new BadRequestException(
        'Section does not belong to the specified class',
      );
    }
    if (existingTargetYear) {
      throw new ConflictException(
        `Student already has an enrollment for ${dto.effectiveAcademicYear}`,
      );
    }

    const currentEnrollment = await this.enrollmentRepo.findOne({
      where: { studentId, status: EnrollmentStatus.ACTIVE },
      order: { academicYear: 'DESC', enrolledAt: 'DESC' },
    });

    return this.dataSource.transaction(async (manager) => {
      if (currentEnrollment) {
        currentEnrollment.status = EnrollmentStatus.GRADUATED;
        await manager.save(currentEnrollment);
      }

      const newEnrollment = await manager.save(
        manager.create(Enrollment, {
          studentId: student.id,
          classId: targetClass.id,
          sectionId: targetSection.id,
          academicYear: dto.effectiveAcademicYear,
          status: EnrollmentStatus.ACTIVE,
        }),
      );

      student.gradeLevel = targetClass.gradeLevel;
      student.section = targetSection.name;
      student.academicYear = dto.effectiveAcademicYear;
      student.enrollmentStatus = EnrollmentStatus.ACTIVE;
      await manager.save(student);

      const transfer = await manager.save(
        manager.create(EnrollmentTransfer, {
          studentId: student.id,
          type: EnrollmentTransferType.PROMOTION,
          fromEnrollmentId: currentEnrollment?.id ?? null,
          toEnrollmentId: newEnrollment.id,
          fromClassId: currentEnrollment?.classId ?? null,
          toClassId: targetClass.id,
          destinationSchool: null,
          effectiveAcademicYear: dto.effectiveAcademicYear,
          reason: dto.reason ?? null,
          recordedById: currentUser.id,
        }),
      );

      return { transfer, enrollment: newEnrollment };
    });
  }

  /**
   * Returns a student's complete enrollment history and transfer/promotion log (SRS BR19).
   */
  async getStudentEnrollments(
    studentId: string,
    currentUser: AuthenticatedUserDTO,
  ): Promise<{ enrollments: Enrollment[]; transfers: EnrollmentTransfer[] }> {
    const student = await this.studentRepo.findOne({ where: { id: studentId } });
    if (!student) {
      throw new NotFoundException(`Student ${studentId} not found`);
    }

    const roles = new Set<Role>([
      ...(currentUser.role ? [currentUser.role] : []),
      ...(currentUser.roles ?? []),
    ]);
    const isStaff = [...roles].some((role) => ALL_CLASSES_ROLES.has(role));
    const isOwnStudent =
      (roles.has(Role.STUDENT) || roles.has(Role.CLASS_REPRESENTATIVE)) &&
      student.userId === currentUser.id;
    let isVerifiedGuardian = false;
    if (!isStaff && !isOwnStudent && roles.has(Role.GUARDIAN)) {
      const guardian = await this.guardianRepo.findOne({
        where: { userId: currentUser.id },
      });
      if (guardian) {
        const link = await this.studentGuardianRepo.findOne({
          where: {
            studentId: student.id,
            guardianId: guardian.id,
            isVerified: true,
          },
        });
        isVerifiedGuardian = Boolean(link);
      }
    }
    if (!isStaff && !isOwnStudent && !isVerifiedGuardian) {
      throw new ForbiddenException(
        'Not authorized to view enrollment history for this student',
      );
    }

    const [enrollments, transfers] = await Promise.all([
      this.enrollmentRepo.find({
        where: { studentId },
        relations: { class: true, section: true },
        order: { academicYear: 'DESC', enrolledAt: 'DESC' },
      }),
      this.transferRepo.find({
        where: { studentId },
        relations: { fromClass: true, toClass: true, recordedBy: true },
        order: { recordedAt: 'DESC' },
      }),
    ]);

    return { enrollments, transfers };
  }
}
