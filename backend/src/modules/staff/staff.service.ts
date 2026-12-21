import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role } from '../../config/roles.enum.js';
import { isUniqueViolation } from '../../utils/postgres-error.util.js';
import type { AuthenticatedUserDTO } from '../auth/dto/authenticated-user.dto.js';
import { Subject } from '../subjects/subject.entity.js';
import { TeacherSubject } from '../subjects/teacher-subject.entity.js';
import { Teacher } from '../teachers/teacher.entity.js';
import { User } from '../user.entity.js';
import type {
  CreateStaffProfileDTO,
  CreateSubjectDTO,
  CreateTeachingAssignmentDTO,
  UpdateStaffProfileDTO,
  UpdateSubjectDTO,
} from './staff.dto.js';
import { StaffProfile } from './staff-profile.entity.js';

const OVERSIGHT_ROLES = new Set<Role>([
  Role.SCHOOL_ADMINISTRATOR,
  Role.OFFICE_CLERK,
  Role.GUIDANCE_COUNSELOR,
]);

function getRoles(user: AuthenticatedUserDTO): Set<Role> {
  return new Set<Role>([
    ...(user.role ? [user.role] : []),
    ...(user.roles ?? []),
  ]);
}

export interface StaffProfileView {
  id: string;
  userId: string;
  staffCode: string;
  department: string | null;
  position: string | null;
  employmentStatus: string;
  leaveBalanceDays: number;
  salaryGradeRef?: string | null;
  monthlySalaryRef?: string | null;
  hireDate: Date | string | null;
  user: {
    id: string;
    username: string | null;
    firstName: string;
    fathersName: string;
    grandFathersname: string;
    role: Role;
    email: string | null;
    phoneNumber: string;
    isActive: boolean;
  };
  teacherId: string | null;
  teacherCode: string | null;
}

export interface TeacherSummaryView {
  id: string;
  userId: string;
  teacherId: string;
  department: string | null;
  firstName: string;
  fathersName: string;
  grandFathersname: string;
}

export interface TeachingAssignmentView {
  id: string;
  teacherId: string;
  teacherCode: string;
  teacherName: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  gradeLevel: number;
  section: string;
  academicYear: string;
}

/**
 * Manages staff employment profiles (reference-only leave/salary per BR31),
 * configurable subjects (NFR-7.1), and teacher-subject assignments (US-04, BR17-BR20).
 */
@Injectable()
export class StaffService {
  constructor(
    @InjectRepository(StaffProfile)
    private readonly staffRepo: Repository<StaffProfile>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(Teacher)
    private readonly teacherRepo: Repository<Teacher>,
    @InjectRepository(Subject)
    private readonly subjectRepo: Repository<Subject>,
    @InjectRepository(TeacherSubject)
    private readonly assignmentRepo: Repository<TeacherSubject>,
  ) {}

  async findStaff(
    currentUser: AuthenticatedUserDTO,
    query?: string,
  ): Promise<StaffProfileView[]> {
    const roles = getRoles(currentUser);
    const canSeeSalaryRef = roles.has(Role.SCHOOL_ADMINISTRATOR);
    const term = query?.trim() ?? '';

    const params: unknown[] = [];
    let whereClause = '';
    if (term.length > 0) {
      params.push(`%${term}%`);
      whereClause = `WHERE (
        sp.staff_code ILIKE $1
        OR COALESCE(sp.department, '') ILIKE $1
        OR COALESCE(sp.position, '') ILIKE $1
        OR u.first_name ILIKE $1
        OR u.fathers_name ILIKE $1
        OR u.grand_fathers_name ILIKE $1
        OR COALESCE(u.username, '') ILIKE $1
      )`;
    }

    const rows: Array<{
      id: string;
      userId: string;
      staffCode: string;
      department: string | null;
      position: string | null;
      employmentStatus: string;
      leaveBalanceDays: number;
      salaryGradeRef: string | null;
      monthlySalaryRef: string | null;
      hireDate: Date | string | null;
      username: string | null;
      firstName: string;
      fathersName: string;
      grandFathersname: string;
      role: Role;
      email: string | null;
      phoneNumber: string;
      isActive: boolean;
      teacherId: string | null;
      teacherCode: string | null;
    }> = await this.staffRepo.manager.query(
      `SELECT
         sp.id,
         sp.user_id AS "userId",
         sp.staff_code AS "staffCode",
         sp.department,
         sp.position,
         sp.employment_status AS "employmentStatus",
         sp.leave_balance_days AS "leaveBalanceDays",
         sp.salary_grade_ref AS "salaryGradeRef",
         sp.monthly_salary_ref AS "monthlySalaryRef",
         sp.hire_date AS "hireDate",
         u.username,
         u.first_name AS "firstName",
         u.fathers_name AS "fathersName",
         u.grand_fathers_name AS "grandFathersname",
         u.role,
         u.email,
         u.phone_number AS "phoneNumber",
         u.is_active AS "isActive",
         t.id AS "teacherId",
         t.teacher_id AS "teacherCode"
       FROM "staff_profiles" sp
       INNER JOIN "users" u ON u.id = sp.user_id
       LEFT JOIN "teachers" t ON t.user_id = sp.user_id
       ${whereClause}
       ORDER BY u.first_name ASC, u.fathers_name ASC`,
      params,
    );

    // Mask reference salary fields for non-administrators (SRS BR18)
    return rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      staffCode: row.staffCode,
      department: row.department,
      position: row.position,
      employmentStatus: row.employmentStatus,
      leaveBalanceDays: Number(row.leaveBalanceDays),
      ...(canSeeSalaryRef
        ? {
            salaryGradeRef: row.salaryGradeRef,
            monthlySalaryRef: row.monthlySalaryRef,
          }
        : {}),
      hireDate: row.hireDate,
      user: {
        id: row.userId,
        username: row.username,
        firstName: row.firstName,
        fathersName: row.fathersName,
        grandFathersname: row.grandFathersname,
        role: row.role,
        email: row.email,
        phoneNumber: row.phoneNumber,
        isActive: row.isActive,
      },
      teacherId: row.teacherId,
      teacherCode: row.teacherCode,
    }));
  }

  async findTeachers(): Promise<TeacherSummaryView[]> {
    const teachers = await this.teacherRepo.find({
      relations: { user: true },
      order: { teacherId: 'ASC' },
    });
    return teachers.map((t) => ({
      id: t.id,
      userId: t.userId,
      teacherId: t.teacherId,
      department: t.department,
      firstName: t.user?.firstName ?? '',
      fathersName: t.user?.fathersName ?? '',
      grandFathersname: t.user?.grandFathersname ?? '',
    }));
  }

  async createStaffProfile(dto: CreateStaffProfileDTO): Promise<StaffProfile> {
    const user = await this.userRepo.findOne({ where: { id: dto.userId } });
    if (!user) {
      throw new NotFoundException(`User ${dto.userId} not found`);
    }

    try {
      const entity = this.staffRepo.create({
        userId: dto.userId,
        staffCode: dto.staffCode,
        department: dto.department ?? null,
        position: dto.position ?? null,
        employmentStatus: dto.employmentStatus,
        leaveBalanceDays: dto.leaveBalanceDays ?? 0,
        salaryGradeRef: dto.salaryGradeRef ?? null,
        monthlySalaryRef:
          dto.monthlySalaryRef !== undefined && dto.monthlySalaryRef !== null
            ? dto.monthlySalaryRef.toFixed(2)
            : null,
        hireDate: dto.hireDate ? new Date(dto.hireDate) : null,
      });
      return await this.staffRepo.save(entity);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'A staff profile already exists for this user or staff code',
        );
      }
      throw error;
    }
  }

  async updateStaffProfile(
    id: string,
    dto: UpdateStaffProfileDTO,
  ): Promise<StaffProfile> {
    const profile = await this.staffRepo.findOne({ where: { id } });
    if (!profile) {
      throw new NotFoundException(`Staff profile ${id} not found`);
    }

    if (dto.department !== undefined) profile.department = dto.department;
    if (dto.position !== undefined) profile.position = dto.position;
    if (dto.employmentStatus !== undefined) {
      profile.employmentStatus = dto.employmentStatus;
    }
    if (dto.leaveBalanceDays !== undefined) {
      profile.leaveBalanceDays = dto.leaveBalanceDays;
    }
    if (dto.salaryGradeRef !== undefined) {
      profile.salaryGradeRef = dto.salaryGradeRef;
    }
    if (dto.monthlySalaryRef !== undefined) {
      profile.monthlySalaryRef =
        dto.monthlySalaryRef === null ? null : dto.monthlySalaryRef.toFixed(2);
    }
    if (dto.hireDate !== undefined) {
      profile.hireDate = dto.hireDate ? new Date(dto.hireDate) : null;
    }

    return this.staffRepo.save(profile);
  }

  async findSubjects(
    currentUser: AuthenticatedUserDTO,
    options: { gradeLevel?: number; includeInactive?: boolean } = {},
  ): Promise<Subject[]> {
    const roles = getRoles(currentUser);
    const canViewInactive =
      options.includeInactive === true &&
      roles.has(Role.SCHOOL_ADMINISTRATOR);

    return this.subjectRepo.find({
      where: {
        ...(canViewInactive ? {} : { isActive: true }),
        ...(options.gradeLevel !== undefined
          ? { gradeLevel: options.gradeLevel }
          : {}),
      },
      order: { gradeLevel: 'ASC', code: 'ASC' },
    });
  }

  async createSubject(dto: CreateSubjectDTO): Promise<Subject> {
    try {
      const entity = this.subjectRepo.create({
        code: dto.code.toUpperCase(),
        name: dto.name,
        gradeLevel: dto.gradeLevel,
        department: dto.department ?? null,
        isActive: true,
      });
      return await this.subjectRepo.save(entity);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(`Subject code ${dto.code} already exists`);
      }
      throw error;
    }
  }

  async updateSubject(id: string, dto: UpdateSubjectDTO): Promise<Subject> {
    const subject = await this.subjectRepo.findOne({ where: { id } });
    if (!subject) {
      throw new NotFoundException(`Subject ${id} not found`);
    }

    if (dto.code !== undefined) subject.code = dto.code.toUpperCase();
    if (dto.name !== undefined) subject.name = dto.name;
    if (dto.gradeLevel !== undefined) subject.gradeLevel = dto.gradeLevel;
    if (dto.department !== undefined) subject.department = dto.department;
    if (dto.isActive !== undefined) subject.isActive = dto.isActive;

    try {
      return await this.subjectRepo.save(subject);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(`Subject code ${dto.code} already exists`);
      }
      throw error;
    }
  }

  async removeSubject(
    id: string,
  ): Promise<{ deleted: boolean; subject: Subject }> {
    const subject = await this.subjectRepo.findOne({ where: { id } });
    if (!subject) {
      throw new NotFoundException(`Subject ${id} not found`);
    }

    const refs: Array<{ refCount: string }> =
      await this.subjectRepo.manager.query(
        `SELECT (
           (SELECT COUNT(*) FROM "teacher_subjects" WHERE subject_id = $1)
           + (SELECT COUNT(*) FROM "assessments" WHERE subject_id = $1)
           + (SELECT COUNT(*) FROM "grade_publications" WHERE subject_id = $1)
         )::text AS "refCount"`,
        [id],
      );
    const hasRefs = Number(refs[0]?.refCount ?? '0') > 0;
    if (hasRefs) {
      subject.isActive = false;
      const deactivated = await this.subjectRepo.save(subject);
      return { deleted: false, subject: deactivated };
    }

    await this.subjectRepo.remove(subject);
    return { deleted: true, subject };
  }

  async findAssignments(
    currentUser: AuthenticatedUserDTO,
    filters: {
      academicYear?: string;
      gradeLevel?: number;
      teacherId?: string;
      subjectId?: string;
    } = {},
  ): Promise<TeachingAssignmentView[]> {
    const roles = getRoles(currentUser);
    const isOversight = [...roles].some((role) => OVERSIGHT_ROLES.has(role));
    const isTeacher = roles.has(Role.TEACHER);

    if (!isOversight && !isTeacher) {
      throw new ForbiddenException(
        'Not authorized to view teaching assignments',
      );
    }

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (!isOversight) {
      const teacher = await this.teacherRepo.findOne({
        where: { userId: currentUser.id },
      });
      if (!teacher) {
        return [];
      }
      params.push(teacher.id);
      conditions.push(`ts.teacher_id = $${params.length}`);
    } else if (filters.teacherId) {
      params.push(filters.teacherId);
      conditions.push(`ts.teacher_id = $${params.length}`);
    }

    if (filters.academicYear) {
      params.push(filters.academicYear);
      conditions.push(`ts.academic_year = $${params.length}`);
    }
    if (filters.gradeLevel !== undefined) {
      params.push(filters.gradeLevel);
      conditions.push(`ts.grade_level = $${params.length}`);
    }
    if (filters.subjectId) {
      params.push(filters.subjectId);
      conditions.push(`ts.subject_id = $${params.length}`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    return this.assignmentRepo.manager.query(
      `SELECT
         ts.id,
         ts.teacher_id AS "teacherId",
         t.teacher_id AS "teacherCode",
         TRIM(u.first_name || ' ' || u.fathers_name) AS "teacherName",
         ts.subject_id AS "subjectId",
         sub.code AS "subjectCode",
         sub.name AS "subjectName",
         ts.grade_level AS "gradeLevel",
         ts.section,
         ts.academic_year AS "academicYear"
       FROM "teacher_subjects" ts
       INNER JOIN "teachers" t ON t.id = ts.teacher_id
       INNER JOIN "users" u ON u.id = t.user_id
       INNER JOIN "subjects" sub ON sub.id = ts.subject_id
       ${whereClause}
       ORDER BY ts.academic_year DESC, ts.grade_level ASC, ts.section ASC, sub.code ASC`,
      params,
    );
  }

  async createAssignment(
    dto: CreateTeachingAssignmentDTO,
  ): Promise<TeacherSubject> {
    const [teacher, subject] = await Promise.all([
      this.teacherRepo.findOne({ where: { id: dto.teacherId } }),
      this.subjectRepo.findOne({ where: { id: dto.subjectId } }),
    ]);
    if (!teacher) {
      throw new NotFoundException(`Teacher ${dto.teacherId} not found`);
    }
    if (!subject) {
      throw new NotFoundException(`Subject ${dto.subjectId} not found`);
    }

    try {
      const entity = this.assignmentRepo.create({
        teacherId: dto.teacherId,
        subjectId: dto.subjectId,
        gradeLevel: dto.gradeLevel,
        section: dto.section,
        academicYear: dto.academicYear,
      });
      return await this.assignmentRepo.save(entity);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('This teaching assignment already exists');
      }
      throw error;
    }
  }

  async removeAssignment(id: string): Promise<{ deleted: true; id: string }> {
    const assignment = await this.assignmentRepo.findOne({ where: { id } });
    if (!assignment) {
      throw new NotFoundException(`Teaching assignment ${id} not found`);
    }
    await this.assignmentRepo.remove(assignment);
    return { deleted: true, id };
  }
}
