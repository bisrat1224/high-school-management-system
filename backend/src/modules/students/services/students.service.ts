import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { EnrollmentStatus } from '../../../config/enrollment-status.enum.js';
import { Role } from '../../../config/roles.enum.js';
import { isUniqueViolation } from '../../../utils/postgres-error.util.js';
import { Class } from '../../academics/class.entity.js';
import { Enrollment } from '../../academics/enrollment.entity.js';
import { Section } from '../../academics/section.entity.js';
import type { AuthenticatedUserDTO } from '../../auth/dto/authenticated-user.dto.js';
import { Guardian } from '../../guardians/guardian.entity.js';
import { StudentGuardian } from '../../guardians/student-guardian.entity.js';
import { TeacherSubject } from '../../subjects/teacher-subject.entity.js';
import { Teacher } from '../../teachers/teacher.entity.js';
import { User } from '../../user.entity.js';
import type { CreateStudentDTO } from '../dto/create-student.dto.js';
import {
  DEFAULT_PAGE,
  DEFAULT_PAGE_LIMIT,
  type SearchStudentsQueryDTO,
} from '../dto/search-students-query.dto.js';
import type { UpdateStudentDTO } from '../dto/update-student.dto.js';
import { Student } from '../student.entity.js';

const STAFF_READ_ROLES = new Set<Role>([
  Role.SCHOOL_ADMINISTRATOR,
  Role.OFFICE_CLERK,
  Role.GUIDANCE_COUNSELOR,
]);

export interface PaginatedStudentsResult {
  items: Student[];
  total: number;
  page: number;
  limit: number;
}

/**
 * Manages student profiles, initial class enrollment, and scoped search (US-03).
 */
@Injectable()
export class StudentsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Student)
    private readonly studentRepo: Repository<Student>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(Class)
    private readonly classRepo: Repository<Class>,
    @InjectRepository(Section)
    private readonly sectionRepo: Repository<Section>,
    @InjectRepository(Guardian)
    private readonly guardianRepo: Repository<Guardian>,
    @InjectRepository(StudentGuardian)
    private readonly studentGuardianRepo: Repository<StudentGuardian>,
    @InjectRepository(Enrollment)
    private readonly enrollmentRepo: Repository<Enrollment>,
    @InjectRepository(Teacher)
    private readonly teacherRepo: Repository<Teacher>,
    @InjectRepository(TeacherSubject)
    private readonly teacherSubjectRepo: Repository<TeacherSubject>,
  ) {}

  /**
   * Atomically creates a student record and its initial Enrollment so the student
   * immediately appears in the class roster (US-03).
   */
  async createStudent(dto: CreateStudentDTO): Promise<Student> {
    const user = await this.userRepo.findOne({ where: { id: dto.userId } });
    if (!user) {
      throw new NotFoundException(`User ${dto.userId} not found`);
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
      return await this.dataSource.transaction(async (manager) => {
        const studentEntity = manager.create(Student, {
          userId: dto.userId,
          studentId: dto.studentId,
          gradeLevel: dto.gradeLevel,
          section: dto.section,
          academicYear: dto.academicYear,
          enrollmentStatus: dto.enrollmentStatus ?? EnrollmentStatus.ACTIVE,
          isClassRepresentative: dto.isClassRepresentative ?? false,
          admissionDate: dto.admissionDate ? new Date(dto.admissionDate) : null,
        });
        const savedStudent = await manager.save(studentEntity);

        const enrollmentEntity = manager.create(Enrollment, {
          studentId: savedStudent.id,
          classId: cls.id,
          sectionId: section.id,
          academicYear: dto.academicYear,
          status: savedStudent.enrollmentStatus,
        });
        await manager.save(enrollmentEntity);

        return savedStudent;
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'A student profile already exists for this user or student ID',
        );
      }
      throw error;
    }
  }

  async updateStudent(id: string, dto: UpdateStudentDTO): Promise<Student> {
    const student = await this.studentRepo.findOne({ where: { id } });
    if (!student) {
      throw new NotFoundException(`Student ${id} not found`);
    }

    if (dto.gradeLevel !== undefined) {
      student.gradeLevel = dto.gradeLevel;
    }
    if (dto.section !== undefined) {
      student.section = dto.section;
    }
    if (dto.academicYear !== undefined) {
      student.academicYear = dto.academicYear;
    }
    if (dto.enrollmentStatus !== undefined) {
      student.enrollmentStatus = dto.enrollmentStatus;
    }
    if (dto.isClassRepresentative !== undefined) {
      student.isClassRepresentative = dto.isClassRepresentative;
    }
    if (dto.admissionDate !== undefined) {
      student.admissionDate = new Date(dto.admissionDate);
    }

    return this.studentRepo.save(student);
  }

  /**
   * Returns a student profile after enforcing role and relationship scoping (SRS BR02 / NFR-9.5).
   */
  async findStudentById(
    id: string,
    currentUser: AuthenticatedUserDTO,
  ): Promise<Student> {
    const student = await this.studentRepo.findOne({
      where: { id },
      relations: { user: true },
    });
    if (!student) {
      throw new NotFoundException(`Student ${id} not found`);
    }

    await this.assertCanViewStudent(student, currentUser);
    return student;
  }

  /**
   * Searches student records with parameterized filters and pagination (NFR-8.4).
   */
  async searchStudents(
    query: SearchStudentsQueryDTO,
  ): Promise<PaginatedStudentsResult> {
    const page = query.page ?? DEFAULT_PAGE;
    const limit = query.limit ?? DEFAULT_PAGE_LIMIT;

    const qb = this.studentRepo
      .createQueryBuilder('student')
      .innerJoinAndSelect('student.user', 'user');

    if (query.q?.trim()) {
      const term = `%${query.q.trim()}%`;
      qb.andWhere(
        '(student.studentId ILIKE :term OR user.firstName ILIKE :term OR user.fathersName ILIKE :term OR user.grandFathersname ILIKE :term)',
        { term },
      );
    }
    if (query.gradeLevel !== undefined) {
      qb.andWhere('student.gradeLevel = :gradeLevel', {
        gradeLevel: query.gradeLevel,
      });
    }
    if (query.section?.trim()) {
      qb.andWhere('student.section = :section', {
        section: query.section.trim(),
      });
    }
    if (query.academicYear?.trim()) {
      qb.andWhere('student.academicYear = :academicYear', {
        academicYear: query.academicYear.trim(),
      });
    }
    if (query.classId || query.sectionId) {
      qb.innerJoin(
        Enrollment,
        'enrollment',
        'enrollment.studentId = student.id',
      );
      if (query.classId) {
        qb.andWhere('enrollment.classId = :classId', {
          classId: query.classId,
        });
      }
      if (query.sectionId) {
        qb.andWhere('enrollment.sectionId = :sectionId', {
          sectionId: query.sectionId,
        });
      }
    }

    const [items, total] = await qb
      .orderBy('student.studentId', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return { items, total, page, limit };
  }

  private async assertCanViewStudent(
    student: Student,
    currentUser: AuthenticatedUserDTO,
  ): Promise<void> {
    const roles = new Set<Role>([
      ...(currentUser.role ? [currentUser.role] : []),
      ...(currentUser.roles ?? []),
    ]);

    for (const role of roles) {
      if (STAFF_READ_ROLES.has(role)) {
        return;
      }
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
      const teacher = await this.teacherRepo.findOne({
        where: { userId: currentUser.id },
      });
      if (teacher) {
        const enrollment = await this.enrollmentRepo.findOne({
          where: { studentId: student.id, status: EnrollmentStatus.ACTIVE },
        });
        if (enrollment) {
          const homeroom = await this.sectionRepo.findOne({
            where: {
              classId: enrollment.classId,
              homeroomTeacherId: teacher.id,
            },
          });
          if (homeroom) {
            return;
          }
          const cls = await this.classRepo.findOne({
            where: { id: enrollment.classId },
          });
          if (cls) {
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
          }
        }
      }
    }

    throw new ForbiddenException('Not authorized to view this student record');
  }
}
