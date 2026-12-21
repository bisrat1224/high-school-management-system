import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { EnrollmentStatus } from '../../config/enrollment-status.enum.js';
import { Role } from '../../config/roles.enum.js';
import { Class } from '../academics/class.entity.js';
import { Enrollment } from '../academics/enrollment.entity.js';
import type { AuthenticatedUserDTO } from '../auth/dto/authenticated-user.dto.js';
import { Guardian } from '../guardians/guardian.entity.js';
import { StudentGuardian } from '../guardians/student-guardian.entity.js';
import { Student } from '../students/student.entity.js';
import { Subject } from '../subjects/subject.entity.js';
import { TeacherSubject } from '../subjects/teacher-subject.entity.js';
import { Teacher } from '../teachers/teacher.entity.js';
import { Assessment, AssessmentType } from './assessment.entity.js';
import {
  calculateAverage,
  calculateWeightedContribution,
  calculateWeightedTotal,
  toHundredths,
  toLetterGrade,
} from './grade-calc.util.js';
import { GradePublication } from './grade-publication.entity.js';
import type {
  CreateAssessmentDTO,
  PublishGradesDTO,
  UpdateAssessmentDTO,
  UpsertMarksDTO,
} from './grades.dto.js';
import { MarkAuditAction, MarkAuditLog } from './mark-audit-log.entity.js';
import { Mark } from './mark.entity.js';

function getRoles(user: AuthenticatedUserDTO): Set<Role> {
  return new Set<Role>([
    ...(user.role ? [user.role] : []),
    ...(user.roles ?? []),
  ]);
}

function formatFullName(
  user?: {
    firstName?: string | null;
    fathersName?: string | null;
    grandFathersname?: string | null;
  } | null,
): string {
  if (!user) return '';
  return [user.firstName, user.fathersName, user.grandFathersname]
    .filter((part): part is string => Boolean(part && part.trim().length > 0))
    .join(' ');
}

export interface GradebookAssessmentView {
  id: string;
  classId: string;
  subjectId: string;
  academicYear: string;
  semester: number;
  title: string;
  type: AssessmentType;
  maxMark: number;
  weight: number;
}

export interface GradebookStudentRow {
  studentId: string;
  studentCode: string;
  fullName: string;
  sectionName: string;
  marks: Record<string, { id: string; score: number }>;
  total: number;
  letterGrade: string;
}

export interface ClassGradebookView {
  classId: string;
  className: string;
  gradeLevel: number;
  subjectId: string;
  subjectName: string;
  academicYear: string;
  semester: number;
  isPublished: boolean;
  publishedAt: Date | null;
  totalWeight: number;
  assessments: GradebookAssessmentView[];
  students: GradebookStudentRow[];
}

export interface StudentGradeComponent {
  assessmentId: string;
  title: string;
  type: AssessmentType;
  score: number | null;
  maxMark: number;
  weight: number;
  weightedScore: number;
}

export interface StudentSubjectGradeView {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  teacherName: string | null;
  isPublished: boolean;
  status: 'Published' | 'Not yet published';
  components: StudentGradeComponent[] | null;
  total: number | null;
  letterGrade: string | null;
}

export interface StudentGradesReportView {
  student: {
    id: string;
    studentId: string;
    fullName: string;
    gradeLevel: number;
    section: string;
    classId: string;
  } | null;
  academicYear: string | null;
  semester: number;
  subjects: StudentSubjectGradeView[];
  summary: {
    publishedCount: number;
    totalSubjects: number;
    publishedTotal: number | null;
    publishedAverage: number | null;
    allPublished: boolean;
    rank: number | null;
    classSize: number;
    rankLabel: string;
  };
}

/**
 * Manages assessments, marks, exact weighted grade calculations (NFR-6.3),
 * publication gating (BR11), teacher assignment scoping (BR12), and
 * immutable mark audit trails (BR01, NFR-9.7).
 */
@Injectable()
export class GradesService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Assessment)
    private readonly assessmentRepo: Repository<Assessment>,
    @InjectRepository(Mark)
    private readonly markRepo: Repository<Mark>,
    @InjectRepository(MarkAuditLog)
    private readonly markAuditRepo: Repository<MarkAuditLog>,
    @InjectRepository(GradePublication)
    private readonly publicationRepo: Repository<GradePublication>,
    @InjectRepository(Class)
    private readonly classRepo: Repository<Class>,
    @InjectRepository(Subject)
    private readonly subjectRepo: Repository<Subject>,
    @InjectRepository(Enrollment)
    private readonly enrollmentRepo: Repository<Enrollment>,
    @InjectRepository(Student)
    private readonly studentRepo: Repository<Student>,
    @InjectRepository(Teacher)
    private readonly teacherRepo: Repository<Teacher>,
    @InjectRepository(TeacherSubject)
    private readonly teacherSubjectRepo: Repository<TeacherSubject>,
    @InjectRepository(Guardian)
    private readonly guardianRepo: Repository<Guardian>,
    @InjectRepository(StudentGuardian)
    private readonly studentGuardianRepo: Repository<StudentGuardian>,
  ) {}

  async listAssessments(
    filters: {
      classId?: string;
      subjectId?: string;
      academicYear?: string;
      semester?: number;
    },
    currentUser: AuthenticatedUserDTO,
  ): Promise<GradebookAssessmentView[]> {
    const roles = getRoles(currentUser);
    const isAdmin = roles.has(Role.SCHOOL_ADMINISTRATOR);
    const isTeacher = roles.has(Role.TEACHER);
    if (!isAdmin && !isTeacher) {
      throw new ForbiddenException('Not authorized to view assessments');
    }

    if (filters.classId && filters.subjectId) {
      const cls = await this.classRepo.findOne({ where: { id: filters.classId } });
      if (!cls) {
        throw new NotFoundException(`Class ${filters.classId} not found`);
      }
      await this.assertTeacherAssignedIfTeacher(
        cls,
        filters.subjectId,
        currentUser,
      );
    }

    const rows = await this.assessmentRepo.find({
      where: {
        ...(filters.classId ? { classId: filters.classId } : {}),
        ...(filters.subjectId ? { subjectId: filters.subjectId } : {}),
        ...(filters.academicYear ? { academicYear: filters.academicYear } : {}),
        ...(filters.semester ? { semester: filters.semester } : {}),
      },
      order: { createdAt: 'ASC' },
    });

    if (isAdmin || (filters.classId && filters.subjectId)) {
      return rows.map((row) => this.toAssessmentView(row));
    }

    // Teacher listing without class+subject filter: scope strictly to assigned grade/year/subject
    const teacher = await this.teacherRepo.findOne({
      where: { userId: currentUser.id },
    });
    if (!teacher) {
      return [];
    }
    const [assignments, classes] = await Promise.all([
      this.teacherSubjectRepo.find({ where: { teacherId: teacher.id } }),
      this.classRepo.find(),
    ]);
    const classById = new Map(classes.map((c) => [c.id, c]));
    const allowedKeys = new Set(
      assignments.map((a) => `${a.subjectId}:${a.gradeLevel}:${a.academicYear}`),
    );

    return rows
      .filter((row) => {
        const cls = classById.get(row.classId);
        if (!cls) return false;
        return allowedKeys.has(
          `${row.subjectId}:${cls.gradeLevel}:${cls.academicYear}`,
        );
      })
      .map((row) => this.toAssessmentView(row));
  }

  async createAssessment(
    dto: CreateAssessmentDTO,
    currentUser: AuthenticatedUserDTO,
  ): Promise<GradebookAssessmentView> {
    const [cls, subject] = await Promise.all([
      this.classRepo.findOne({ where: { id: dto.classId } }),
      this.subjectRepo.findOne({ where: { id: dto.subjectId } }),
    ]);
    if (!cls) {
      throw new NotFoundException(`Class ${dto.classId} not found`);
    }
    if (!subject) {
      throw new NotFoundException(`Subject ${dto.subjectId} not found`);
    }

    await this.assertTeacherAssignedIfTeacher(cls, subject.id, currentUser);

    const entity = this.assessmentRepo.create({
      classId: dto.classId,
      subjectId: dto.subjectId,
      academicYear: dto.academicYear,
      semester: dto.semester,
      title: dto.title,
      type: dto.type ?? AssessmentType.TEST,
      maxMark: dto.maxMark.toFixed(2),
      weight: dto.weight.toFixed(2),
      createdById: currentUser.id,
    });
    const saved = await this.assessmentRepo.save(entity);
    return this.toAssessmentView(saved);
  }

  async updateAssessment(
    id: string,
    dto: UpdateAssessmentDTO,
    currentUser: AuthenticatedUserDTO,
  ): Promise<GradebookAssessmentView> {
    const assessment = await this.assessmentRepo.findOne({ where: { id } });
    if (!assessment) {
      throw new NotFoundException(`Assessment ${id} not found`);
    }
    const cls = await this.classRepo.findOne({
      where: { id: assessment.classId },
    });
    if (!cls) {
      throw new NotFoundException(`Class ${assessment.classId} not found`);
    }
    await this.assertTeacherAssignedIfTeacher(
      cls,
      assessment.subjectId,
      currentUser,
    );

    if (dto.title !== undefined) assessment.title = dto.title;
    if (dto.type !== undefined) assessment.type = dto.type;
    if (dto.maxMark !== undefined) assessment.maxMark = dto.maxMark.toFixed(2);
    if (dto.weight !== undefined) assessment.weight = dto.weight.toFixed(2);

    const saved = await this.assessmentRepo.save(assessment);
    return this.toAssessmentView(saved);
  }

  async deleteAssessment(
    id: string,
    currentUser: AuthenticatedUserDTO,
  ): Promise<{ deleted: true; id: string }> {
    const assessment = await this.assessmentRepo.findOne({ where: { id } });
    if (!assessment) {
      throw new NotFoundException(`Assessment ${id} not found`);
    }
    const cls = await this.classRepo.findOne({
      where: { id: assessment.classId },
    });
    if (!cls) {
      throw new NotFoundException(`Class ${assessment.classId} not found`);
    }
    await this.assertTeacherAssignedIfTeacher(
      cls,
      assessment.subjectId,
      currentUser,
    );

    await this.assessmentRepo.remove(assessment);
    return { deleted: true, id };
  }

  async getAssessmentMarks(
    assessmentId: string,
    currentUser: AuthenticatedUserDTO,
  ): Promise<Mark[]> {
    const assessment = await this.assessmentRepo.findOne({
      where: { id: assessmentId },
    });
    if (!assessment) {
      throw new NotFoundException(`Assessment ${assessmentId} not found`);
    }
    const cls = await this.classRepo.findOne({
      where: { id: assessment.classId },
    });
    if (!cls) {
      throw new NotFoundException(`Class ${assessment.classId} not found`);
    }
    await this.assertTeacherAssignedIfTeacher(
      cls,
      assessment.subjectId,
      currentUser,
    );

    return this.markRepo.find({
      where: { assessmentId },
      relations: { student: { user: true } },
    });
  }

  async upsertMarks(
    assessmentId: string,
    dto: UpsertMarksDTO,
    currentUser: AuthenticatedUserDTO,
  ): Promise<{ saved: number; created: number; updated: number; marks: Mark[] }> {
    const assessment = await this.assessmentRepo.findOne({
      where: { id: assessmentId },
    });
    if (!assessment) {
      throw new NotFoundException(`Assessment ${assessmentId} not found`);
    }
    const cls = await this.classRepo.findOne({
      where: { id: assessment.classId },
    });
    if (!cls) {
      throw new NotFoundException(`Class ${assessment.classId} not found`);
    }
    await this.assertTeacherAssignedIfTeacher(
      cls,
      assessment.subjectId,
      currentUser,
    );

    const uniqueStudentIds = [...new Set(dto.marks.map((m) => m.studentId))];
    if (uniqueStudentIds.length !== dto.marks.length) {
      throw new BadRequestException(
        'Duplicate student entries found in the same mark request',
      );
    }

    const maxH = toHundredths(assessment.maxMark);
    for (const item of dto.marks) {
      const scoreH = toHundredths(item.score);
      if (scoreH < 0n || scoreH > maxH) {
        throw new BadRequestException(
          `Score ${item.score} must be between 0 and ${Number(assessment.maxMark)}`,
        );
      }
    }

    const enrollments = await this.enrollmentRepo.find({
      where: {
        classId: assessment.classId,
        studentId: In(uniqueStudentIds),
        status: EnrollmentStatus.ACTIVE,
      },
    });
    const enrolledIds = new Set(enrollments.map((e) => e.studentId));
    const unenrolled = uniqueStudentIds.filter((id) => !enrolledIds.has(id));
    if (unenrolled.length > 0) {
      throw new BadRequestException(
        `Students not actively enrolled in class ${assessment.classId}: ${unenrolled.join(', ')}`,
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const savedMarks: Mark[] = [];
      let created = 0;
      let updated = 0;

      for (const item of dto.marks) {
        const formattedScore = item.score.toFixed(2);
        const existing = await manager.findOne(Mark, {
          where: { assessmentId, studentId: item.studentId },
        });

        if (existing) {
          const oldScore = existing.score;
          const changed = toHundredths(oldScore) !== toHundredths(formattedScore);
          if (changed) {
            existing.score = formattedScore;
            existing.recordedById = currentUser.id;
            const saved = await manager.save(existing);
            await manager.save(
              manager.create(MarkAuditLog, {
                markId: saved.id,
                assessmentId,
                studentId: item.studentId,
                action: MarkAuditAction.UPDATE,
                oldScore,
                newScore: formattedScore,
                changedById: currentUser.id,
              }),
            );
            savedMarks.push(saved);
            updated++;
          } else {
            savedMarks.push(existing);
          }
        } else {
          const createdRow = await manager.save(
            manager.create(Mark, {
              assessmentId,
              studentId: item.studentId,
              score: formattedScore,
              recordedById: currentUser.id,
            }),
          );
          await manager.save(
            manager.create(MarkAuditLog, {
              markId: createdRow.id,
              assessmentId,
              studentId: item.studentId,
              action: MarkAuditAction.CREATE,
              oldScore: null,
              newScore: formattedScore,
              changedById: currentUser.id,
            }),
          );
          savedMarks.push(createdRow);
          created++;
        }
      }

      return { saved: savedMarks.length, created, updated, marks: savedMarks };
    });
  }

  async deleteMark(
    markId: string,
    currentUser: AuthenticatedUserDTO,
  ): Promise<{ deleted: true; id: string }> {
    const mark = await this.markRepo.findOne({ where: { id: markId } });
    if (!mark) {
      throw new NotFoundException(`Mark ${markId} not found`);
    }
    const assessment = await this.assessmentRepo.findOne({
      where: { id: mark.assessmentId },
    });
    if (!assessment) {
      throw new NotFoundException(`Assessment ${mark.assessmentId} not found`);
    }
    const cls = await this.classRepo.findOne({
      where: { id: assessment.classId },
    });
    if (!cls) {
      throw new NotFoundException(`Class ${assessment.classId} not found`);
    }
    await this.assertTeacherAssignedIfTeacher(
      cls,
      assessment.subjectId,
      currentUser,
    );

    await this.dataSource.transaction(async (manager) => {
      await manager.save(
        manager.create(MarkAuditLog, {
          markId: null,
          assessmentId: mark.assessmentId,
          studentId: mark.studentId,
          action: MarkAuditAction.DELETE,
          oldScore: mark.score,
          newScore: null,
          changedById: currentUser.id,
        }),
      );
      await manager.remove(mark);
    });

    return { deleted: true, id: markId };
  }

  async getMarkAudit(
    markId: string,
    currentUser: AuthenticatedUserDTO,
  ): Promise<MarkAuditLog[]> {
    const mark = await this.markRepo.findOne({ where: { id: markId } });
    if (!mark) {
      throw new NotFoundException(`Mark ${markId} not found`);
    }
    const assessment = await this.assessmentRepo.findOne({
      where: { id: mark.assessmentId },
    });
    if (!assessment) {
      throw new NotFoundException(`Assessment ${mark.assessmentId} not found`);
    }
    const cls = await this.classRepo.findOne({
      where: { id: assessment.classId },
    });
    if (!cls) {
      throw new NotFoundException(`Class ${assessment.classId} not found`);
    }
    await this.assertTeacherAssignedIfTeacher(
      cls,
      assessment.subjectId,
      currentUser,
    );

    return this.markAuditRepo.find({
      where: { assessmentId: mark.assessmentId, studentId: mark.studentId },
      relations: { changedBy: true },
      order: { changedAt: 'ASC' },
    });
  }

  async getAssessmentAudit(
    assessmentId: string,
    currentUser: AuthenticatedUserDTO,
  ): Promise<MarkAuditLog[]> {
    const assessment = await this.assessmentRepo.findOne({
      where: { id: assessmentId },
    });
    if (!assessment) {
      throw new NotFoundException(`Assessment ${assessmentId} not found`);
    }
    const cls = await this.classRepo.findOne({
      where: { id: assessment.classId },
    });
    if (!cls) {
      throw new NotFoundException(`Class ${assessment.classId} not found`);
    }
    await this.assertTeacherAssignedIfTeacher(
      cls,
      assessment.subjectId,
      currentUser,
    );

    return this.markAuditRepo.find({
      where: { assessmentId },
      relations: { changedBy: true, student: { user: true } },
      order: { changedAt: 'DESC' },
    });
  }

  async getClassGradebook(
    params: {
      classId: string;
      subjectId: string;
      academicYear: string;
      semester: number;
    },
    currentUser: AuthenticatedUserDTO,
  ): Promise<ClassGradebookView> {
    const [cls, subject] = await Promise.all([
      this.classRepo.findOne({ where: { id: params.classId } }),
      this.subjectRepo.findOne({ where: { id: params.subjectId } }),
    ]);
    if (!cls) {
      throw new NotFoundException(`Class ${params.classId} not found`);
    }
    if (!subject) {
      throw new NotFoundException(`Subject ${params.subjectId} not found`);
    }

    await this.assertTeacherAssignedIfTeacher(cls, subject.id, currentUser);

    const [assessments, enrollments, publication] = await Promise.all([
      this.assessmentRepo.find({
        where: {
          classId: params.classId,
          subjectId: params.subjectId,
          academicYear: params.academicYear,
          semester: params.semester,
        },
        order: { createdAt: 'ASC' },
      }),
      this.enrollmentRepo.find({
        where: {
          classId: params.classId,
          status: EnrollmentStatus.ACTIVE,
        },
        relations: { student: { user: true }, section: true },
        order: {
          section: { name: 'ASC' },
          student: { studentId: 'ASC' },
        },
      }),
      this.publicationRepo.findOne({
        where: {
          classId: params.classId,
          subjectId: params.subjectId,
          academicYear: params.academicYear,
          semester: params.semester,
        },
      }),
    ]);

    const assessmentIds = assessments.map((a) => a.id);
    const marks =
      assessmentIds.length > 0
        ? await this.markRepo.find({
            where: { assessmentId: In(assessmentIds) },
          })
        : [];

    const marksByStudent = new Map<string, Map<string, Mark>>();
    for (const mark of marks) {
      let inner = marksByStudent.get(mark.studentId);
      if (!inner) {
        inner = new Map<string, Mark>();
        marksByStudent.set(mark.studentId, inner);
      }
      inner.set(mark.assessmentId, mark);
    }

    const totalWeightH = assessments.reduce(
      (sum, a) => sum + toHundredths(a.weight),
      0n,
    );

    const students: GradebookStudentRow[] = enrollments.map((enrollment) => {
      const studentMarks = marksByStudent.get(enrollment.studentId);
      const markRecord: Record<string, { id: string; score: number }> = {};
      const components = assessments.map((assessment) => {
        const mark = studentMarks?.get(assessment.id);
        if (mark) {
          markRecord[assessment.id] = {
            id: mark.id,
            score: Number(mark.score),
          };
        }
        return {
          score: mark ? mark.score : 0,
          maxMark: assessment.maxMark,
          weight: assessment.weight,
        };
      });
      const total = calculateWeightedTotal(components);
      return {
        studentId: enrollment.studentId,
        studentCode: enrollment.student?.studentId ?? '',
        fullName: formatFullName(enrollment.student?.user),
        sectionName: enrollment.section?.name ?? '',
        marks: markRecord,
        total,
        letterGrade: toLetterGrade(total),
      };
    });

    return {
      classId: cls.id,
      className: cls.name,
      gradeLevel: cls.gradeLevel,
      subjectId: subject.id,
      subjectName: subject.name,
      academicYear: params.academicYear,
      semester: params.semester,
      isPublished: publication?.isPublished ?? false,
      publishedAt: publication?.publishedAt ?? null,
      totalWeight: Number(totalWeightH) / 100,
      assessments: assessments.map((a) => this.toAssessmentView(a)),
      students,
    };
  }

  async setPublicationStatus(
    dto: PublishGradesDTO,
    currentUser: AuthenticatedUserDTO,
  ): Promise<GradePublication> {
    const [cls, subject] = await Promise.all([
      this.classRepo.findOne({ where: { id: dto.classId } }),
      this.subjectRepo.findOne({ where: { id: dto.subjectId } }),
    ]);
    if (!cls) {
      throw new NotFoundException(`Class ${dto.classId} not found`);
    }
    if (!subject) {
      throw new NotFoundException(`Subject ${dto.subjectId} not found`);
    }

    await this.assertTeacherAssignedIfTeacher(cls, subject.id, currentUser);

    let publication = await this.publicationRepo.findOne({
      where: {
        classId: dto.classId,
        subjectId: dto.subjectId,
        academicYear: dto.academicYear,
        semester: dto.semester,
      },
    });
    if (!publication) {
      publication = this.publicationRepo.create({
        classId: dto.classId,
        subjectId: dto.subjectId,
        academicYear: dto.academicYear,
        semester: dto.semester,
        isPublished: dto.isPublished,
        publishedById: dto.isPublished ? currentUser.id : null,
        publishedAt: dto.isPublished ? new Date() : null,
      });
    } else {
      publication.isPublished = dto.isPublished;
      publication.publishedById = dto.isPublished ? currentUser.id : null;
      publication.publishedAt = dto.isPublished ? new Date() : null;
    }

    return this.publicationRepo.save(publication);
  }

  async getMyGrades(
    currentUser: AuthenticatedUserDTO,
    academicYear?: string,
    semester = 1,
  ): Promise<StudentGradesReportView> {
    const student = await this.studentRepo.findOne({
      where: { userId: currentUser.id },
      relations: { user: true },
    });
    if (!student) {
      throw new NotFoundException('Student profile not found');
    }
    return this.buildStudentGradeReport(student, academicYear, semester);
  }

  async getStudentGrades(
    studentId: string,
    currentUser: AuthenticatedUserDTO,
    academicYear?: string,
    semester = 1,
  ): Promise<StudentGradesReportView> {
    const student = await this.studentRepo.findOne({
      where: { id: studentId },
      relations: { user: true },
    });
    if (!student) {
      throw new NotFoundException(`Student ${studentId} not found`);
    }

    await this.assertCanViewStudentGrades(student, currentUser);
    return this.buildStudentGradeReport(student, academicYear, semester);
  }

  private async buildStudentGradeReport(
    student: Student,
    requestedYear: string | undefined,
    semester: number,
  ): Promise<StudentGradesReportView> {
    const enrollments = await this.enrollmentRepo.find({
      where: {
        studentId: student.id,
        ...(requestedYear ? { academicYear: requestedYear } : {}),
      },
      relations: { class: true, section: true },
      order: { academicYear: 'DESC', enrolledAt: 'DESC' },
    });
    const enrollment =
      enrollments.find((e) => e.status === EnrollmentStatus.ACTIVE) ??
      enrollments[0];

    if (!enrollment || !enrollment.class) {
      return {
        student: {
          id: student.id,
          studentId: student.studentId,
          fullName: formatFullName(student.user),
          gradeLevel: student.gradeLevel,
          section: student.section,
          classId: '',
        },
        academicYear: requestedYear ?? student.academicYear ?? null,
        semester,
        subjects: [],
        summary: {
          publishedCount: 0,
          totalSubjects: 0,
          publishedTotal: null,
          publishedAverage: null,
          allPublished: false,
          rank: null,
          classSize: 0,
          rankLabel: 'Pending final results',
        },
      };
    }

    const cls = enrollment.class;
    const academicYear = requestedYear ?? enrollment.academicYear;

    const [activeSubjects, classAssessments, publications, assignments, classmates] =
      await Promise.all([
        this.subjectRepo.find({
          where: { gradeLevel: cls.gradeLevel, isActive: true },
          order: { code: 'ASC' },
        }),
        this.assessmentRepo.find({
          where: {
            classId: cls.id,
            academicYear,
            semester,
          },
          order: { createdAt: 'ASC' },
        }),
        this.publicationRepo.find({
          where: {
            classId: cls.id,
            academicYear,
            semester,
          },
        }),
        this.teacherSubjectRepo.find({
          where: {
            gradeLevel: cls.gradeLevel,
            academicYear,
          },
          relations: { teacher: { user: true } },
        }),
        this.enrollmentRepo.find({
          where: { classId: cls.id, status: EnrollmentStatus.ACTIVE },
        }),
      ]);

    const subjectMap = new Map<string, Subject>();
    for (const s of activeSubjects) {
      subjectMap.set(s.id, s);
    }

    // Ensure subjects referenced by assessments/publications are included even if inactive
    const extraSubjectIds = new Set<string>();
    for (const a of classAssessments) {
      if (!subjectMap.has(a.subjectId)) extraSubjectIds.add(a.subjectId);
    }
    for (const p of publications) {
      if (!subjectMap.has(p.subjectId)) extraSubjectIds.add(p.subjectId);
    }
    if (extraSubjectIds.size > 0) {
      const extras = await this.subjectRepo.find({
        where: { id: In([...extraSubjectIds]) },
      });
      for (const s of extras) {
        subjectMap.set(s.id, s);
      }
    }

    const orderedSubjects = [...subjectMap.values()].sort((a, b) =>
      a.code.localeCompare(b.code),
    );
    const publicationBySubject = new Map(
      publications.map((p) => [p.subjectId, p]),
    );
    const publishedSubjectIds = new Set(
      publications.filter((p) => p.isPublished).map((p) => p.subjectId),
    );

    const assessmentsBySubject = new Map<string, Assessment[]>();
    for (const a of classAssessments) {
      const list = assessmentsBySubject.get(a.subjectId) ?? [];
      list.push(a);
      assessmentsBySubject.set(a.subjectId, list);
    }

    // Only load marks for PUBLISHED subjects so unpublished marks are never fetched or leaked (BR11)
    const publishedAssessmentIds = classAssessments
      .filter((a) => publishedSubjectIds.has(a.subjectId))
      .map((a) => a.id);

    const allPublished =
      orderedSubjects.length > 0 &&
      orderedSubjects.every((s) => publishedSubjectIds.has(s.id));

    const publishedMarks =
      publishedAssessmentIds.length > 0
        ? await this.markRepo.find({
            where: allPublished
              ? { assessmentId: In(publishedAssessmentIds) }
              : {
                  assessmentId: In(publishedAssessmentIds),
                  studentId: student.id,
                },
          })
        : [];

    const studentMarkByAssessment = new Map<string, Mark>();
    const marksByStudentAndAssessment = new Map<string, Map<string, Mark>>();
    for (const mark of publishedMarks) {
      if (mark.studentId === student.id) {
        studentMarkByAssessment.set(mark.assessmentId, mark);
      }
      let inner = marksByStudentAndAssessment.get(mark.studentId);
      if (!inner) {
        inner = new Map<string, Mark>();
        marksByStudentAndAssessment.set(mark.studentId, inner);
      }
      inner.set(mark.assessmentId, mark);
    }

    const sectionName = enrollment.section?.name ?? student.section;
    const subjects: StudentSubjectGradeView[] = orderedSubjects.map((subject) => {
      const exactAssignment =
        assignments.find(
          (a) => a.subjectId === subject.id && a.section === sectionName,
        ) ?? assignments.find((a) => a.subjectId === subject.id);
      const teacherName = exactAssignment?.teacher?.user
        ? formatFullName(exactAssignment.teacher.user)
        : null;

      const isPublished = publicationBySubject.get(subject.id)?.isPublished === true;
      if (!isPublished) {
        return {
          subjectId: subject.id,
          subjectCode: subject.code,
          subjectName: subject.name,
          teacherName,
          isPublished: false,
          status: 'Not yet published',
          components: null,
          total: null,
          letterGrade: null,
        };
      }

      const subjectAssessments = assessmentsBySubject.get(subject.id) ?? [];
      const components: StudentGradeComponent[] = subjectAssessments.map((a) => {
        const mark = studentMarkByAssessment.get(a.id);
        const weightedScore = mark
          ? calculateWeightedContribution({
              score: mark.score,
              maxMark: a.maxMark,
              weight: a.weight,
            })
          : 0;
        return {
          assessmentId: a.id,
          title: a.title,
          type: a.type,
          score: mark ? Number(mark.score) : null,
          maxMark: Number(a.maxMark),
          weight: Number(a.weight),
          weightedScore,
        };
      });

      const total = calculateWeightedTotal(
        subjectAssessments.map((a) => {
          const mark = studentMarkByAssessment.get(a.id);
          return {
            score: mark ? mark.score : 0,
            maxMark: a.maxMark,
            weight: a.weight,
          };
        }),
      );

      return {
        subjectId: subject.id,
        subjectCode: subject.code,
        subjectName: subject.name,
        teacherName,
        isPublished: true,
        status: 'Published',
        components,
        total,
        letterGrade: toLetterGrade(total),
      };
    });

    const publishedTotals = subjects
      .filter((s): s is StudentSubjectGradeView & { total: number } => s.isPublished && s.total !== null)
      .map((s) => s.total);
    const publishedTotalH = publishedTotals.reduce(
      (sum, t) => sum + toHundredths(t),
      0n,
    );
    const publishedTotal =
      publishedTotals.length > 0 ? Number(publishedTotalH) / 100 : null;
    const publishedAverage =
      publishedTotals.length > 0 ? calculateAverage(publishedTotals) : null;

    let rank: number | null = null;
    let rankLabel = 'Pending final results';
    const classSize = classmates.length;

    if (allPublished && classSize > 0) {
      const totalsByStudentH = new Map<string, bigint>();
      for (const mate of classmates) {
        const mateMarks = marksByStudentAndAssessment.get(mate.studentId);
        let sumH = 0n;
        for (const subject of orderedSubjects) {
          const subjectAssessments = assessmentsBySubject.get(subject.id) ?? [];
          const subjTotal = calculateWeightedTotal(
            subjectAssessments.map((a) => {
              const m = mateMarks?.get(a.id);
              return {
                score: m ? m.score : 0,
                maxMark: a.maxMark,
                weight: a.weight,
              };
            }),
          );
          sumH += toHundredths(subjTotal);
        }
        totalsByStudentH.set(mate.studentId, sumH);
      }

      const myTotalH = totalsByStudentH.get(student.id) ?? publishedTotalH;
      let higherCount = 0;
      for (const scoreH of totalsByStudentH.values()) {
        if (scoreH > myTotalH) higherCount++;
      }
      rank = higherCount + 1;
      rankLabel = `${rank} of ${classSize}`;
    }

    return {
      student: {
        id: student.id,
        studentId: student.studentId,
        fullName: formatFullName(student.user),
        gradeLevel: cls.gradeLevel,
        section: sectionName,
        classId: cls.id,
      },
      academicYear,
      semester,
      subjects,
      summary: {
        publishedCount: publishedTotals.length,
        totalSubjects: orderedSubjects.length,
        publishedTotal,
        publishedAverage,
        allPublished,
        rank,
        classSize,
        rankLabel,
      },
    };
  }

  private toAssessmentView(assessment: Assessment): GradebookAssessmentView {
    return {
      id: assessment.id,
      classId: assessment.classId,
      subjectId: assessment.subjectId,
      academicYear: assessment.academicYear,
      semester: assessment.semester,
      title: assessment.title,
      type: assessment.type,
      maxMark: Number(assessment.maxMark),
      weight: Number(assessment.weight),
    };
  }

  private async assertTeacherAssignedIfTeacher(
    cls: Class,
    subjectId: string,
    currentUser: AuthenticatedUserDTO,
  ): Promise<void> {
    const roles = getRoles(currentUser);
    if (roles.has(Role.SCHOOL_ADMINISTRATOR)) {
      return;
    }
    if (!roles.has(Role.TEACHER)) {
      throw new ForbiddenException(
        'Only assigned teachers or administrators can manage assessments and marks',
      );
    }

    const teacher = await this.teacherRepo.findOne({
      where: { userId: currentUser.id },
    });
    if (!teacher) {
      throw new ForbiddenException('Teacher profile not found');
    }

    const assignment = await this.teacherSubjectRepo.findOne({
      where: {
        teacherId: teacher.id,
        subjectId,
        gradeLevel: cls.gradeLevel,
        academicYear: cls.academicYear,
      },
    });
    if (!assignment) {
      throw new ForbiddenException(
        'You are not assigned to teach this subject for this class',
      );
    }
  }

  private async assertCanViewStudentGrades(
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
    throw new ForbiddenException(
      'Not authorized to view grades for this student',
    );
  }
}
