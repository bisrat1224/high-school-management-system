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

export type StudentSearchItem = Student & {
  guardianName?: string | null;
  guardianPhone?: string | null;
};

export interface PaginatedStudentsResult {
  items: StudentSearchItem[];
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
   * Searches student records in a single parameterized SQL round trip with pagination,
   * guardian join (staff only), teacher assignment scoping, and slim projections (NFR-8.4 / BR18).
   */
  async searchStudents(
    query: SearchStudentsQueryDTO,
    currentUser?: AuthenticatedUserDTO,
  ): Promise<PaginatedStudentsResult> {
    const page = query.page ?? DEFAULT_PAGE;
    const limit = query.limit ?? DEFAULT_PAGE_LIMIT;
    const roles = currentUser
      ? new Set<Role>([
          ...(currentUser.role ? [currentUser.role] : []),
          ...(currentUser.roles ?? []),
        ])
      : new Set<Role>();
    const isStaff =
      !currentUser || [...roles].some((role) => STAFF_READ_ROLES.has(role));

    if (!isStaff && (!roles.has(Role.TEACHER) || !currentUser)) {
      return { items: [], total: 0, page, limit };
    }

    const params: unknown[] = [];
    const pushParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    const conditions: string[] = [];
    if (query.q?.trim()) {
      const p = pushParam(`%${query.q.trim()}%`);
      conditions.push(
        `(s.student_id ILIKE ${p} OR u.first_name ILIKE ${p} OR u.fathers_name ILIKE ${p} OR u.grand_fathers_name ILIKE ${p})`,
      );
    }
    if (query.gradeLevel !== undefined) {
      conditions.push(`s.grade_level = ${pushParam(query.gradeLevel)}`);
    }
    if (query.section?.trim()) {
      conditions.push(`s.section = ${pushParam(query.section.trim())}`);
    }
    if (query.academicYear?.trim()) {
      conditions.push(
        `s.academic_year = ${pushParam(query.academicYear.trim())}`,
      );
    }
    if (query.classId || query.sectionId) {
      const enrollConds = ['fe.student_id = s.id'];
      if (query.classId) {
        enrollConds.push(`fe.class_id = ${pushParam(query.classId)}`);
      }
      if (query.sectionId) {
        enrollConds.push(`fe.section_id = ${pushParam(query.sectionId)}`);
      }
      conditions.push(
        `EXISTS (SELECT 1 FROM "enrollments" fe WHERE ${enrollConds.join(' AND ')})`,
      );
    }
    if (!isStaff && currentUser) {
      const teacherUserParam = pushParam(currentUser.id);
      const activeParam = pushParam(EnrollmentStatus.ACTIVE);
      conditions.push(`EXISTS (
        SELECT 1
        FROM "enrollments" te
        INNER JOIN "classes" tc ON tc.id = te.class_id
        INNER JOIN "teachers" t ON t.user_id = ${teacherUserParam}
        WHERE te.student_id = s.id
          AND te.status = ${activeParam}
          AND (
            EXISTS (
              SELECT 1 FROM "sections" ts
              WHERE ts.class_id = te.class_id AND ts.homeroom_teacher_id = t.id
            )
            OR EXISTS (
              SELECT 1 FROM "teacher_subjects" tsub
              WHERE tsub.teacher_id = t.id
                AND tsub.grade_level = tc.grade_level
                AND tsub.academic_year = tc.academic_year
            )
          )
      )`);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(' AND ')}`
      : '';
    const guardianJoin = isStaff
      ? `LEFT JOIN LATERAL (
           SELECT
             NULLIF(TRIM(CONCAT_WS(' ', gu.first_name, gu.fathers_name)), '') AS guardian_name,
             COALESCE(g.emergency_phone, gu.phone_number) AS guardian_phone
           FROM "student_guardians" sg
           INNER JOIN "guardians" g ON g.id = sg.guardian_id
           INNER JOIN "users" gu ON gu.id = g.user_id
           WHERE sg.student_id = s.id AND sg.is_verified = true
           ORDER BY sg.is_primary DESC, sg.created_at ASC
           LIMIT 1
         ) lg ON true`
      : '';
    const guardianSelect = isStaff
      ? ', lg.guardian_name AS "guardianName", lg.guardian_phone AS "guardianPhone"'
      : '';

    const countParamsLength = params.length;
    const limitParam = pushParam(limit);
    const offsetParam = pushParam((page - 1) * limit);

    const rows: Array<{
      id: string;
      userId: string;
      studentId: string;
      gradeLevel: number;
      section: string;
      academicYear: string;
      enrollmentStatus: EnrollmentStatus;
      isClassRepresentative: boolean;
      firstName: string;
      fathersName: string;
      grandFathersname: string;
      guardianName?: string | null;
      guardianPhone?: string | null;
      totalCount: number;
    }> = await this.studentRepo.manager.query(
      `SELECT
         s.id,
         s.user_id AS "userId",
         s.student_id AS "studentId",
         s.grade_level AS "gradeLevel",
         s.section,
         s.academic_year AS "academicYear",
         s.enrollment_status AS "enrollmentStatus",
         s.is_class_representative AS "isClassRepresentative",
         u.first_name AS "firstName",
         u.fathers_name AS "fathersName",
         u.grand_fathers_name AS "grandFathersname"
         ${guardianSelect},
         COUNT(*) OVER()::int AS "totalCount"
       FROM "students" s
       INNER JOIN "users" u ON u.id = s.user_id
       ${guardianJoin}
       ${whereClause}
       ORDER BY s.student_id ASC
       LIMIT ${limitParam}
       OFFSET ${offsetParam}`,
      params,
    );

    let total = rows[0]?.totalCount ?? 0;
    if (rows.length === 0 && page > 1) {
      const countRows: Array<{ total: number }> =
        await this.studentRepo.manager.query(
          `SELECT COUNT(*)::int AS total
           FROM "students" s
           INNER JOIN "users" u ON u.id = s.user_id
           ${whereClause}`,
          params.slice(0, countParamsLength),
        );
      total = countRows[0]?.total ?? 0;
    }

    const items = rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      studentId: row.studentId,
      gradeLevel: row.gradeLevel,
      section: row.section,
      academicYear: row.academicYear,
      enrollmentStatus: row.enrollmentStatus,
      isClassRepresentative: row.isClassRepresentative,
      user: {
        id: row.userId,
        firstName: row.firstName,
        fathersName: row.fathersName,
        grandFathersname: row.grandFathersname,
      },
      ...(isStaff && row.guardianName
        ? { guardianName: row.guardianName }
        : {}),
      ...(isStaff && row.guardianPhone
        ? { guardianPhone: row.guardianPhone }
        : {}),
    })) as StudentSearchItem[];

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
