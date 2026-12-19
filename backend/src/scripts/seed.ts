import { PasswordHasher } from '@nestjs/authentication';
import { AppDataSource } from '../config/data-source.js';
import { AbsenceStatus } from '../config/absence-status.enum.js';
import { ClubMemberRole } from '../config/club-member-role.enum.js';
import { EnrollmentStatus } from '../config/enrollment-status.enum.js';
import { Role as RoleEnum } from '../config/roles.enum.js';
import { Class } from '../modules/academics/class.entity.js';
import { Enrollment } from '../modules/academics/enrollment.entity.js';
import { Section } from '../modules/academics/section.entity.js';
import { SchoolAdministrator } from '../modules/administrators/school-administrator.entity.js';
import { AbsentDate } from '../modules/attendance/absent-date.entity.js';
import {
  Attendance,
  AttendanceStatus,
} from '../modules/attendance/attendance.entity.js';
import { Permission } from '../modules/auth/entities/permission.entity.js';
import {
  Permission as PermissionConst,
  ROLE_PERMISSIONS,
} from '../modules/auth/config/permissions.js';
import { Role } from '../modules/auth/entities/role.entity.js';
import { OfficeClerk } from '../modules/clerks/office-clerk.entity.js';
import { ClubMembership } from '../modules/clubs/club-membership.entity.js';
import { Club } from '../modules/clubs/club.entity.js';
import { GuidanceCounselor } from '../modules/counselors/guidance-counselor.entity.js';
import { Guardian } from '../modules/guardians/guardian.entity.js';
import { StudentGuardian } from '../modules/guardians/student-guardian.entity.js';
import {
  Notification,
  NotificationChannel,
} from '../modules/notifications/notification.entity.js';
import { Student } from '../modules/students/student.entity.js';
import { Subject } from '../modules/subjects/subject.entity.js';
import { TeacherSubject } from '../modules/subjects/teacher-subject.entity.js';
import { Teacher } from '../modules/teachers/teacher.entity.js';
import { User } from '../modules/user.entity.js';
import {
  SEED_ACADEMIC_YEAR,
  SEED_ADMINS,
  SEED_ATTENDANCE_DATES,
  SEED_CLERKS,
  SEED_CLUBS,
  SEED_COUNSELORS,
  SEED_GUARDIANS,
  SEED_STUDENTS,
  SEED_SUBJECTS,
  SEED_TEACHERS,
  type SeedPerson,
} from './seed-data.js';

const DEFAULT_DEMO_PASSWORD = process.env.SEED_PASSWORD ?? 'HsmsDemo1!';

async function upsertUser(
  person: SeedPerson,
  role: RoleEnum,
  passwordHash: string,
): Promise<User> {
  const userRepo = AppDataSource.getRepository(User);
  const existing = await userRepo.findOne({
    where: { username: person.username },
  });
  if (existing) {
    return existing;
  }
  const user = userRepo.create({
    username: person.username,
    passwordHash,
    firstName: person.firstName,
    fathersName: person.fathersName,
    grandFathersname: person.grandFathersname,
    role,
    DOB: new Date(person.dob),
    sex: person.sex,
    phoneNumber: person.phoneNumber,
    email: person.email,
    subcity: person.subcity,
    woreda: person.woreda,
    isActive: true,
  });
  return userRepo.save(user);
}

async function seedRolesAndPermissions(): Promise<Map<string, Role>> {
  const permRepo = AppDataSource.getRepository(Permission);
  const roleRepo = AppDataSource.getRepository(Role);

  const permMap = new Map<string, Permission>();
  for (const code of Object.values(PermissionConst)) {
    let perm = await permRepo.findOne({ where: { code } });
    if (!perm) {
      perm = await permRepo.save(
        permRepo.create({ code, description: `Allows ${code}` }),
      );
    }
    permMap.set(code, perm);
  }

  const roleMap = new Map<string, Role>();
  for (const roleName of Object.values(RoleEnum)) {
    let role = await roleRepo.findOne({
      where: { name: roleName },
      relations: { permissions: true, users: true },
    });
    const perms = ROLE_PERMISSIONS[roleName]
      .map((code) => permMap.get(code))
      .filter((p): p is Permission => Boolean(p));

    if (!role) {
      role = await roleRepo.save(
        roleRepo.create({
          name: roleName,
          description: `Standard ${roleName} role`,
          permissions: perms,
          users: [],
        }),
      );
    }
    roleMap.set(roleName, role);
  }

  return roleMap;
}

async function linkUserToRole(
  roleMap: Map<string, Role>,
  roleName: RoleEnum,
  user: User,
): Promise<void> {
  const role = roleMap.get(roleName);
  if (!role) {
    return;
  }
  const roleRepo = AppDataSource.getRepository(Role);
  const alreadyLinked = role.users?.some((u) => u.id === user.id) ?? false;
  if (!alreadyLinked) {
    role.users = [...(role.users ?? []), user];
    await roleRepo.save(role);
  }
}

async function run(): Promise<void> {
  await AppDataSource.initialize();
  const hasher = new PasswordHasher();
  // Hash once so all synthetic demo accounts use full scrypt strength without slowing down seeding
  const passwordHash = await hasher.hash(DEFAULT_DEMO_PASSWORD);

  const roleMap = await seedRolesAndPermissions();

  // Admins
  const adminRepo = AppDataSource.getRepository(SchoolAdministrator);
  const adminUsers: User[] = [];
  for (const adminData of SEED_ADMINS) {
    const user = await upsertUser(
      adminData,
      RoleEnum.SCHOOL_ADMINISTRATOR,
      passwordHash,
    );
    await linkUserToRole(roleMap, RoleEnum.SCHOOL_ADMINISTRATOR, user);
    adminUsers.push(user);

    if (!(await adminRepo.findOne({ where: { adminId: adminData.adminId } }))) {
      await adminRepo.save(
        adminRepo.create({
          userId: user.id,
          adminId: adminData.adminId,
          title: adminData.title,
          assignedUnit: adminData.assignedUnit,
          officePhone: adminData.officePhone,
          hireDate: new Date(adminData.hireDate),
        }),
      );
    }
  }
  const principalUser = adminUsers[0]!;

  // Office Clerks
  const clerkRepo = AppDataSource.getRepository(OfficeClerk);
  for (const clerkData of SEED_CLERKS) {
    const user = await upsertUser(
      clerkData,
      RoleEnum.OFFICE_CLERK,
      passwordHash,
    );
    await linkUserToRole(roleMap, RoleEnum.OFFICE_CLERK, user);

    if (!(await clerkRepo.findOne({ where: { clerkId: clerkData.clerkId } }))) {
      await clerkRepo.save(
        clerkRepo.create({
          userId: user.id,
          clerkId: clerkData.clerkId,
          deskOrOffice: clerkData.deskOrOffice,
          canProcessTranscripts: clerkData.canProcessTranscripts,
          hireDate: new Date(clerkData.hireDate),
        }),
      );
    }
  }

  // Guidance Counselors
  const counselorRepo = AppDataSource.getRepository(GuidanceCounselor);
  for (const data of SEED_COUNSELORS) {
    const user = await upsertUser(
      data,
      RoleEnum.GUIDANCE_COUNSELOR,
      passwordHash,
    );
    await linkUserToRole(roleMap, RoleEnum.GUIDANCE_COUNSELOR, user);

    if (
      !(await counselorRepo.findOne({
        where: { counselorId: data.counselorId },
      }))
    ) {
      await counselorRepo.save(
        counselorRepo.create({
          userId: user.id,
          counselorId: data.counselorId,
          officeLocation: data.officeLocation,
          assignedGradeLevels: data.assignedGradeLevels,
          specialization: data.specialization,
          hireDate: new Date(data.hireDate),
        }),
      );
    }
  }

  // Teachers
  const teacherRepo = AppDataSource.getRepository(Teacher);
  const teachers: Teacher[] = [];
  const teacherUsers: User[] = [];
  for (const data of SEED_TEACHERS) {
    const user = await upsertUser(data, RoleEnum.TEACHER, passwordHash);
    await linkUserToRole(roleMap, RoleEnum.TEACHER, user);
    teacherUsers.push(user);

    let teacher = await teacherRepo.findOne({
      where: { teacherId: data.teacherId },
    });
    if (!teacher) {
      teacher = await teacherRepo.save(
        teacherRepo.create({
          userId: user.id,
          teacherId: data.teacherId,
          department: data.department,
          qualification: data.qualification,
          isDepartmentHead: data.isDepartmentHead,
          homeroomGrade: data.homeroomGrade,
          homeroomSection: data.homeroomSection,
          hireDate: new Date(data.hireDate),
        }),
      );
    }
    teachers.push(teacher);
  }

  // Classes & Sections (Grades 9-12, Sections A and B)
  const classRepo = AppDataSource.getRepository(Class);
  const sectionRepo = AppDataSource.getRepository(Section);
  const classByGrade = new Map<number, Class>();
  const sectionByKey = new Map<string, Section>();
  const homeroomUserBySectionKey = new Map<string, User>();

  for (const gradeLevel of [9, 10, 11, 12]) {
    let cls = await classRepo.findOne({
      where: { gradeLevel, academicYear: SEED_ACADEMIC_YEAR },
    });
    if (!cls) {
      cls = await classRepo.save(
        classRepo.create({
          name: `Grade ${gradeLevel}`,
          gradeLevel,
          academicYear: SEED_ACADEMIC_YEAR,
        }),
      );
    }
    classByGrade.set(gradeLevel, cls);

    for (const sectionName of ['A', 'B']) {
      const teacherIdx = SEED_TEACHERS.findIndex(
        (t) =>
          t.homeroomGrade === gradeLevel && t.homeroomSection === sectionName,
      );
      const homeroomTeacher = teacherIdx >= 0 ? teachers[teacherIdx] : null;
      const homeroomUser =
        teacherIdx >= 0 ? teacherUsers[teacherIdx] : principalUser;

      let section = await sectionRepo.findOne({
        where: { classId: cls.id, name: sectionName },
      });
      if (!section) {
        section = await sectionRepo.save(
          sectionRepo.create({
            name: sectionName,
            classId: cls.id,
            homeroomTeacherId: homeroomTeacher?.id ?? null,
          }),
        );
      }
      const key = `${gradeLevel}-${sectionName}`;
      sectionByKey.set(key, section);
      homeroomUserBySectionKey.set(key, homeroomUser!);
    }
  }

  // Subjects & Teacher-Subject assignments
  const subjectRepo = AppDataSource.getRepository(Subject);
  const tsRepo = AppDataSource.getRepository(TeacherSubject);
  for (const data of SEED_SUBJECTS) {
    let subject = await subjectRepo.findOne({ where: { code: data.code } });
    if (!subject) {
      subject = await subjectRepo.save(
        subjectRepo.create({
          code: data.code,
          name: data.name,
          gradeLevel: data.gradeLevel,
          department: data.department,
          isActive: true,
        }),
      );
    }

    const teacher = teachers[data.teacherIndex]!;
    for (const sectionName of ['A', 'B']) {
      const exists = await tsRepo.findOne({
        where: {
          teacherId: teacher.id,
          subjectId: subject.id,
          gradeLevel: data.gradeLevel,
          section: sectionName,
          academicYear: SEED_ACADEMIC_YEAR,
        },
      });
      if (!exists) {
        await tsRepo.save(
          tsRepo.create({
            teacherId: teacher.id,
            subjectId: subject.id,
            gradeLevel: data.gradeLevel,
            section: sectionName,
            academicYear: SEED_ACADEMIC_YEAR,
          }),
        );
      }
    }
  }

  // Guardians
  const guardianRepo = AppDataSource.getRepository(Guardian);
  const guardians: Guardian[] = [];
  const guardianUsers: User[] = [];
  for (const data of SEED_GUARDIANS) {
    const user = await upsertUser(data, RoleEnum.GUARDIAN, passwordHash);
    await linkUserToRole(roleMap, RoleEnum.GUARDIAN, user);
    guardianUsers.push(user);

    let guardian = await guardianRepo.findOne({
      where: { guardianId: data.guardianId },
    });
    if (!guardian) {
      guardian = await guardianRepo.save(
        guardianRepo.create({
          userId: user.id,
          guardianId: data.guardianId,
          occupation: data.occupation,
          emergencyPhone: data.emergencyPhone,
          preferredContactMethod: data.preferredContactMethod,
        }),
      );
    }
    guardians.push(guardian);
  }

  // Students, Enrollments, and Student-Guardian links
  const studentRepo = AppDataSource.getRepository(Student);
  const enrollmentRepo = AppDataSource.getRepository(Enrollment);
  const sgRepo = AppDataSource.getRepository(StudentGuardian);
  const students: Student[] = [];

  for (const data of SEED_STUDENTS) {
    const roleEnum = data.isClassRepresentative
      ? RoleEnum.CLASS_REPRESENTATIVE
      : RoleEnum.STUDENT;
    const user = await upsertUser(data, roleEnum, passwordHash);
    await linkUserToRole(roleMap, roleEnum, user);

    let student = await studentRepo.findOne({
      where: { studentId: data.studentId },
    });
    if (!student) {
      student = await studentRepo.save(
        studentRepo.create({
          userId: user.id,
          studentId: data.studentId,
          gradeLevel: data.gradeLevel,
          section: data.section,
          academicYear: SEED_ACADEMIC_YEAR,
          enrollmentStatus: EnrollmentStatus.ACTIVE,
          isClassRepresentative: data.isClassRepresentative,
          admissionDate: new Date(data.admissionDate),
        }),
      );
    }
    students.push(student);

    const cls = classByGrade.get(data.gradeLevel)!;
    const section = sectionByKey.get(`${data.gradeLevel}-${data.section}`)!;
    const existingEnrollment = await enrollmentRepo.findOne({
      where: { studentId: student.id, academicYear: SEED_ACADEMIC_YEAR },
    });
    if (!existingEnrollment) {
      await enrollmentRepo.save(
        enrollmentRepo.create({
          studentId: student.id,
          classId: cls.id,
          sectionId: section.id,
          academicYear: SEED_ACADEMIC_YEAR,
          status: EnrollmentStatus.ACTIVE,
        }),
      );
    }

    const guardian = guardians[data.guardianIndex]!;
    const existingLink = await sgRepo.findOne({
      where: { studentId: student.id, guardianId: guardian.id },
    });
    if (!existingLink) {
      await sgRepo.save(
        sgRepo.create({
          studentId: student.id,
          guardianId: guardian.id,
          relationship: data.relationship,
          isPrimary: true,
          isVerified: data.isVerifiedGuardian,
          verifiedAt: data.isVerifiedGuardian ? new Date('2026-09-08T08:00:00Z') : null,
          verifiedByUserId: data.isVerifiedGuardian ? principalUser.id : null,
        }),
      );
    }
  }

  // Clubs & Memberships
  const clubRepo = AppDataSource.getRepository(Club);
  const memberRepo = AppDataSource.getRepository(ClubMembership);
  for (const data of SEED_CLUBS) {
    let club = await clubRepo.findOne({ where: { name: data.name } });
    const advisor = teachers[data.advisorTeacherIndex]!;
    const president = students[data.presidentStudentIndex]!;
    if (!club) {
      club = await clubRepo.save(
        clubRepo.create({
          name: data.name,
          description: data.description,
          advisorTeacherId: advisor.id,
          presidentStudentId: president.id,
          isActive: true,
        }),
      );
    }

    for (const studentIdx of data.memberStudentIndices) {
      const student = students[studentIdx]!;
      const exists = await memberRepo.findOne({
        where: { clubId: club.id, studentId: student.id },
      });
      if (!exists) {
        await memberRepo.save(
          memberRepo.create({
            clubId: club.id,
            studentId: student.id,
            role:
              studentIdx === data.presidentStudentIndex
                ? ClubMemberRole.PRESIDENT
                : ClubMemberRole.MEMBER,
          }),
        );
      }
    }
  }

  // Attendance, AbsentDates, and Notifications (deterministic ~12% absent rate)
  const attendanceRepo = AppDataSource.getRepository(Attendance);
  const absentRepo = AppDataSource.getRepository(AbsentDate);
  const notifRepo = AppDataSource.getRepository(Notification);

  for (let dayIdx = 0; dayIdx < SEED_ATTENDANCE_DATES.length; dayIdx++) {
    const dateStr = SEED_ATTENDANCE_DATES[dayIdx]!;
    const dateObj = new Date(dateStr);

    for (let sIdx = 0; sIdx < SEED_STUDENTS.length; sIdx++) {
      const sData = SEED_STUDENTS[sIdx]!;
      const student = students[sIdx]!;
      const cls = classByGrade.get(sData.gradeLevel)!;
      const recorder = homeroomUserBySectionKey.get(
        `${sData.gradeLevel}-${sData.section}`,
      )!;
      const isAbsent = (sIdx + dayIdx * 3) % 8 === 0;
      const status = isAbsent
        ? AttendanceStatus.ABSENT
        : AttendanceStatus.PRESENT;

      const existingAttendance = await attendanceRepo.findOne({
        where: {
          studentId: student.id,
          classId: cls.id,
          date: dateObj,
        },
      });
      if (!existingAttendance) {
        await attendanceRepo.save(
          attendanceRepo.create({
            studentId: student.id,
            classId: cls.id,
            date: dateObj,
            status,
            recordedById: recorder.id,
          }),
        );
      }

      if (isAbsent) {
        const existingAbsent = await absentRepo.findOne({
          where: { studentId: student.id, absentDate: dateObj },
        });
        if (!existingAbsent) {
          await absentRepo.save(
            absentRepo.create({
              studentId: student.id,
              absentDate: dateObj,
              period: 1,
              status:
                sIdx % 3 === 0 ? AbsenceStatus.EXCUSED : AbsenceStatus.ABSENT,
              reason: sIdx % 3 === 0 ? 'Medical appointment' : null,
              recordedByUserId: recorder.id,
              parentNotified: sData.isVerifiedGuardian,
            }),
          );
        }

        if (sData.isVerifiedGuardian) {
          const guardianUser = guardianUsers[sData.guardianIndex]!;
          const message = `${sData.firstName} ${sData.fathersName} was marked absent on ${dateStr}.`;
          const existingNotif = await notifRepo.findOne({
            where: {
              recipientId: guardianUser.id,
              studentId: student.id,
              message,
            },
          });
          if (!existingNotif) {
            await notifRepo.save(
              notifRepo.create({
                recipientId: guardianUser.id,
                studentId: student.id,
                channel: NotificationChannel.IN_APP,
                message,
                isRead: dayIdx < 2,
              }),
            );
          }
        }
      }
    }
  }

  console.log('Seed complete for academic year', SEED_ACADEMIC_YEAR);
  console.log('Synthetic demo accounts password comes from SEED_PASSWORD (defaults to HsmsDemo1!).');
  await AppDataSource.destroy();
}

run().catch((err: unknown) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
