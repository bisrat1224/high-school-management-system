import { PasswordHasher } from '@nestjs/authentication';
import { AdministratorTitle } from '../config/administrator-title.enum.js';
import { AppDataSource } from '../config/data-source.js';
import { EnrollmentStatus } from '../config/enrollment-status.enum.js';
import { GuardianRelationship } from '../config/guardian-relationship.enum.js';
import { Subcity } from '../config/location.enum.js';
import { PreferredContactMethod } from '../config/preferred-contact-method.enum.js';
import { Role as RoleEnum } from '../config/roles.enum.js';
import { Sex } from '../config/sex.enum.js';
import { AttendanceStatus } from '../modules/attendance/attendance.entity.js';
import { EmploymentStatus } from '../modules/staff/staff-profile.entity.js';
import { AssessmentType } from '../modules/grades/assessment.entity.js';
import { MarkAuditAction } from '../modules/grades/mark-audit-log.entity.js';
import { SEED_ACADEMIC_YEAR, SEED_ATTENDANCE_DATES } from './seed-data.js';

const DEFAULT_DEMO_PASSWORD = process.env.SEED_PASSWORD ?? 'HsmsDemo1!';

const TARGET_ADMINS = 4;
const TARGET_CLERKS = 10;
const TARGET_COUNSELORS = 2;
const TARGET_TEACHERS = 36;
const TARGET_STUDENTS = 100;
const TARGET_GUARDIANS = 50;

const MALE_FIRST_NAMES = [
  'Abebe', 'Abel', 'Amanuel', 'Biniam', 'Biruk', 'Dagmawi', 'Daniel', 'Dawit',
  'Ebisa', 'Elias', 'Ephrem', 'Fikadu', 'Girma', 'Henok', 'Kaleab', 'Kidus',
  'Kirubel', 'Lema', 'Mekonnen', 'Mikias', 'Nahom', 'Natnael', 'Robel', 'Samuel',
  'Solomon', 'Tadesse', 'Tewodros', 'Yohannes', 'Yonas', 'Yonatan',
];
const FEMALE_FIRST_NAMES = [
  'Almaz', 'Aster', 'Bethlehem', 'Birtukan', 'Eleni', 'Eyerusalem', 'Feven', 'Frehiwot',
  'Genet', 'Hana', 'Hannah', 'Helen', 'Hiwot', 'Kalkidan', 'Lidya', 'Mahlet',
  'Marta', 'Mekdes', 'Meron', 'Meseret', 'Rahel', 'Rediet', 'Ruth', 'Saba',
  'Sara', 'Selamawit', 'Tigist', 'Tsehay', 'Tsion', 'Yordanos',
];
const FATHER_NAMES = [
  'Abera', 'Alemu', 'Alemayehu', 'Assefa', 'Ayele', 'Baye', 'Bekele', 'Berhane',
  'Berhanu', 'Chala', 'Dagne', 'Demissie', 'Dereje', 'Desta', 'Fanta', 'Fasil',
  'Fikadu', 'Gebre', 'Geremew', 'Gidey', 'Girma', 'Haile', 'Kassa', 'Kebede',
  'Lemma', 'Mamo', 'Mengistu', 'Negash', 'Samson', 'Shiferaw', 'Solomon', 'Tadesse',
  'Tefera', 'Tekeste', 'Tesfaye', 'Teshome', 'Tolosa', 'Wondimu', 'Worku', 'Yilma',
];
const SUBCITIES = Object.values(Subcity);

interface CurriculumSubjectDef {
  codePrefix: string;
  name: string;
  department: string;
  grades: number[];
  coreForGradebook?: boolean;
  publishDefault?: boolean;
}

/**
 * Ethiopian Ministry of Education Secondary School Curriculum (Grades 9-12).
 * Grades 9-10: 12 General Secondary subjects each.
 * Grades 11-12: 13 Natural & Social Science stream subjects each.
 */
const ETHIOPIAN_CURRICULUM: CurriculumSubjectDef[] = [
  { codePrefix: 'AMH', name: 'Amharic', department: 'Languages', grades: [9, 10, 11, 12], coreForGradebook: true, publishDefault: false },
  { codePrefix: 'ENG', name: 'English', department: 'Languages', grades: [9, 10, 11, 12], coreForGradebook: true, publishDefault: true },
  { codePrefix: 'MATH', name: 'Mathematics', department: 'Mathematics', grades: [9, 10, 11, 12], coreForGradebook: true, publishDefault: true },
  { codePrefix: 'PHYS', name: 'Physics', department: 'Natural Sciences', grades: [9, 10, 11, 12], coreForGradebook: true, publishDefault: true },
  { codePrefix: 'CHEM', name: 'Chemistry', department: 'Natural Sciences', grades: [9, 10, 11, 12], coreForGradebook: true, publishDefault: true },
  { codePrefix: 'BIO', name: 'Biology', department: 'Natural Sciences', grades: [9, 10, 11, 12], coreForGradebook: true, publishDefault: false },
  { codePrefix: 'GEOG', name: 'Geography', department: 'Social Sciences', grades: [9, 10, 11, 12] },
  { codePrefix: 'HIST', name: 'History', department: 'Social Sciences', grades: [9, 10, 11, 12], coreForGradebook: true, publishDefault: false },
  { codePrefix: 'CITZ', name: 'Citizenship Education', department: 'Social Sciences', grades: [9, 10] },
  { codePrefix: 'ECON', name: 'Economics', department: 'Social Sciences', grades: [9, 10, 11, 12] },
  { codePrefix: 'IT', name: 'Information Technology', department: 'Information Technology', grades: [9, 10, 11, 12], coreForGradebook: true, publishDefault: true },
  { codePrefix: 'HPE', name: 'Health and Physical Education', department: 'Physical Education', grades: [9, 10] },
  { codePrefix: 'TD', name: 'Technical Drawing', department: 'Technical Education', grades: [11, 12] },
  { codePrefix: 'BUS', name: 'General Business', department: 'Social Sciences', grades: [11, 12] },
  { codePrefix: 'AGRI', name: 'Agriculture', department: 'Applied Sciences', grades: [11, 12] },
];

const TEACHER_DEPARTMENTS = [
  'Mathematics', 'Natural Sciences', 'Languages', 'Social Sciences',
  'Information Technology', 'Physical Education', 'Technical Education', 'Applied Sciences',
];

const TEACHER_QUALIFICATIONS = [
  'BSc in Mathematics', 'MSc in Physics', 'MSc in Chemistry', 'BSc in Biology',
  'MA in TEFL', 'BA in Amharic Literature', 'MA in History', 'BA in Geography',
  'BSc in Computer Science', 'MSc in Economics', 'BEd in Citizenship', 'BSc in Agriculture',
];

function syntheticName(index: number) {
  const isFemale = index % 2 === 1;
  const firstPool = isFemale ? FEMALE_FIRST_NAMES : MALE_FIRST_NAMES;
  const firstName = firstPool[index % firstPool.length]!;
  const fathersName = FATHER_NAMES[(index * 7 + 3) % FATHER_NAMES.length]!;
  const grandFathersname = FATHER_NAMES[(index * 11 + 13) % FATHER_NAMES.length]!;
  const sex = isFemale ? Sex.F : Sex.M;
  const subcity = SUBCITIES[index % SUBCITIES.length]!;
  const woreda = (index % 8) + 1;
  return { firstName, fathersName, grandFathersname, sex, subcity, woreda };
}

async function run(): Promise<void> {
  await AppDataSource.initialize();
  const hasher = new PasswordHasher();
  const passwordHash = await hasher.hash(DEFAULT_DEMO_PASSWORD);

  const query = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
    AppDataSource.query(sql, params) as Promise<T[]>;

  // 1. Load roles map
  const roleRows = await query<{ id: string; name: string }>(`SELECT id, name FROM "roles"`);
  const roleIdByName = new Map(roleRows.map((r) => [r.name, r.id]));

  async function batchInsertUsers(
    rows: Array<{
      username: string;
      firstName: string;
      fathersName: string;
      grandFathersname: string;
      role: RoleEnum;
      dob: string;
      sex: Sex;
      phoneNumber: string;
      email: string;
      subcity: Subcity;
      woreda: number;
    }>,
  ): Promise<Map<string, string>> {
    if (rows.length === 0) return new Map();
    const params: unknown[] = [];
    const valuesSql = rows.map((row) => {
      const base = params.length;
      params.push(
        row.username,
        passwordHash,
        row.firstName,
        row.fathersName,
        row.grandFathersname,
        row.role,
        row.dob,
        row.sex,
        row.phoneNumber,
        row.email,
        row.subcity,
        row.woreda,
      );
      return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}::date, $${base + 8}, $${base + 9}, $${base + 10}, $${base + 11}, $${base + 12}, true)`;
    });
    await query(
      `INSERT INTO "users" (
         username, password_hash, first_name, fathers_name, grand_fathers_name,
         role, dob, sex, phone_number, email, subcity, woreda, is_active
       ) VALUES ${valuesSql.join(', ')}
       ON CONFLICT (username) DO NOTHING`,
      params,
    );
    const usernames = rows.map((r) => r.username);
    const inserted = await query<{ id: string; username: string }>(
      `SELECT id, username FROM "users" WHERE username = ANY($1::varchar[])`,
      [usernames],
    );
    const userIdByUsername = new Map(inserted.map((r) => [r.username, r.id]));

    // Link user_roles in one batch
    const urParams: unknown[] = [];
    const urValues: string[] = [];
    for (const row of rows) {
      const uid = userIdByUsername.get(row.username);
      const rid = roleIdByName.get(row.role);
      if (!uid || !rid) continue;
      const base = urParams.length;
      urParams.push(rid, uid);
      urValues.push(`($${base + 1}, $${base + 2})`);
    }
    if (urValues.length > 0) {
      await query(
        `INSERT INTO "user_roles" (role_id, user_id) VALUES ${urValues.join(', ')} ON CONFLICT DO NOTHING`,
        urParams,
      );
    }
    return userIdByUsername;
  }

  // 2. Top up Administrators to 4
  const existingAdmins = await query<{ user_id: string; admin_id: string }>(
    `SELECT user_id, admin_id FROM "school_administrators"`,
  );
  const adminsNeeded = Math.max(0, TARGET_ADMINS - existingAdmins.length);
  if (adminsNeeded > 0) {
    const newUsers = Array.from({ length: adminsNeeded }, (_, idx) => {
      const num = existingAdmins.length + idx + 1;
      const n = syntheticName(200 + num);
      return {
        username: `admin.staff${num}`,
        ...n,
        role: RoleEnum.SCHOOL_ADMINISTRATOR,
        dob: `${1976 + (num % 12)}-05-${String((num % 25) + 1).padStart(2, '0')}`,
        phoneNumber: `+2519121000${String(num).padStart(2, '0')}`,
        email: `admin.staff${num}@example.edu.et`,
      };
    });
    const uidMap = await batchInsertUsers(newUsers);
    const params: unknown[] = [];
    const vals = newUsers.map((u, idx) => {
      const num = existingAdmins.length + idx + 1;
      const b = params.length;
      params.push(
        uidMap.get(u.username),
        `AD-SYN-${String(num).padStart(2, '0')}`,
        num % 2 === 0 ? AdministratorTitle.VICE_PRINCIPAL : AdministratorTitle.UNIT_LEADER,
        num % 2 === 0 ? 'Student Affairs' : 'Grades 9-12 Unit',
        `+2511161000${String(num).padStart(2, '0')}`,
        `202${num % 4}-09-01`,
      );
      return `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6}::date)`;
    });
    await query(
      `INSERT INTO "school_administrators" (user_id, admin_id, title, assigned_unit, office_phone, hire_date)
       VALUES ${vals.join(', ')} ON CONFLICT DO NOTHING`,
      params,
    );
  }

  // 3. Top up Office Clerks to 10
  const existingClerks = await query<{ user_id: string }>(`SELECT user_id FROM "office_clerks"`);
  const clerksNeeded = Math.max(0, TARGET_CLERKS - existingClerks.length);
  if (clerksNeeded > 0) {
    const newUsers = Array.from({ length: clerksNeeded }, (_, idx) => {
      const num = existingClerks.length + idx + 1;
      const n = syntheticName(300 + num);
      return {
        username: `clerk.staff${num}`,
        ...n,
        role: RoleEnum.OFFICE_CLERK,
        dob: `${1988 + (num % 10)}-03-${String((num % 25) + 1).padStart(2, '0')}`,
        phoneNumber: `+2519122000${String(num).padStart(2, '0')}`,
        email: `clerk.staff${num}@example.edu.et`,
      };
    });
    const uidMap = await batchInsertUsers(newUsers);
    const params: unknown[] = [];
    const vals = newUsers.map((u, idx) => {
      const num = existingClerks.length + idx + 1;
      const b = params.length;
      params.push(
        uidMap.get(u.username),
        `OC-SYN-${String(num).padStart(2, '0')}`,
        `Registrar Window ${String.fromCharCode(65 + (num % 6))}`,
        num % 3 !== 0,
        `202${num % 5}-08-15`,
      );
      return `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}::date)`;
    });
    await query(
      `INSERT INTO "office_clerks" (user_id, clerk_id, desk_or_office, can_process_transcripts, hire_date)
       VALUES ${vals.join(', ')} ON CONFLICT DO NOTHING`,
      params,
    );
  }

  // 4. Top up Guidance Counselors to 2 (already 2, kept idempotent)
  const existingCounselors = await query<{ user_id: string }>(`SELECT user_id FROM "guidance_counselors"`);
  const counselorsNeeded = Math.max(0, TARGET_COUNSELORS - existingCounselors.length);
  if (counselorsNeeded > 0) {
    const newUsers = Array.from({ length: counselorsNeeded }, (_, idx) => {
      const num = existingCounselors.length + idx + 1;
      const n = syntheticName(400 + num);
      return {
        username: `counselor.staff${num}`,
        ...n,
        role: RoleEnum.GUIDANCE_COUNSELOR,
        dob: `${1985 + num}-06-15`,
        phoneNumber: `+2519123000${String(num).padStart(2, '0')}`,
        email: `counselor.staff${num}@example.edu.et`,
      };
    });
    const uidMap = await batchInsertUsers(newUsers);
    const params: unknown[] = [];
    const vals = newUsers.map((u, idx) => {
      const num = existingCounselors.length + idx + 1;
      const b = params.length;
      params.push(
        uidMap.get(u.username),
        `GC-SYN-${String(num).padStart(2, '0')}`,
        `Block A, Room 10${num}`,
        '9-12',
        'Student Support & Wellbeing',
        '2022-09-01',
      );
      return `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6}::date)`;
    });
    await query(
      `INSERT INTO "guidance_counselors" (user_id, counselor_id, office_location, assigned_grade_levels, specialization, hire_date)
       VALUES ${vals.join(', ')} ON CONFLICT DO NOTHING`,
      params,
    );
  }

  // 5. Top up Teachers to 36
  const existingTeachers = await query<{ id: string; user_id: string; teacher_id: string }>(
    `SELECT id, user_id, teacher_id FROM "teachers"`,
  );
  const teachersNeeded = Math.max(0, TARGET_TEACHERS - existingTeachers.length);
  if (teachersNeeded > 0) {
    const newUsers = Array.from({ length: teachersNeeded }, (_, idx) => {
      const num = existingTeachers.length + idx + 1;
      const n = syntheticName(500 + num);
      return {
        username: `teacher.staff${String(num).padStart(2, '0')}`,
        ...n,
        role: RoleEnum.TEACHER,
        dob: `${1978 + (num % 17)}-${String((num % 12) + 1).padStart(2, '0')}-${String((num % 26) + 1).padStart(2, '0')}`,
        phoneNumber: `+2519124000${String(num).padStart(2, '0')}`,
        email: `teacher.staff${String(num).padStart(2, '0')}@example.edu.et`,
      };
    });
    const uidMap = await batchInsertUsers(newUsers);
    const params: unknown[] = [];
    const vals = newUsers.map((u, idx) => {
      const num = existingTeachers.length + idx + 1;
      const b = params.length;
      const homeroomGrade = 9 + (idx % 4);
      const homeroomSection = idx % 2 === 0 ? 'C' : 'D';
      params.push(
        uidMap.get(u.username),
        `TR-SYN-${String(num).padStart(2, '0')}`,
        TEACHER_DEPARTMENTS[idx % TEACHER_DEPARTMENTS.length],
        TEACHER_QUALIFICATIONS[idx % TEACHER_QUALIFICATIONS.length],
        idx < 2,
        idx < 8 ? homeroomGrade : null,
        idx < 8 ? homeroomSection : null,
        `201${5 + (num % 10)}-09-01`,
      );
      return `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6}, $${b + 7}, $${b + 8}::date)`;
    });
    await query(
      `INSERT INTO "teachers" (user_id, teacher_id, department, qualification, is_department_head, homeroom_grade, homeroom_section, hire_date)
       VALUES ${vals.join(', ')} ON CONFLICT DO NOTHING`,
      params,
    );
  }

  // Reload all staff entities for StaffProfiles + assignments
  const allAdmins = await query<{ user_id: string; admin_id: string; assigned_unit: string | null; hire_date: string | null }>(
    `SELECT user_id, admin_id, assigned_unit, hire_date FROM "school_administrators" ORDER BY admin_id ASC`,
  );
  const allClerks = await query<{ user_id: string; clerk_id: string; desk_or_office: string | null; hire_date: string | null }>(
    `SELECT user_id, clerk_id, desk_or_office, hire_date FROM "office_clerks" ORDER BY clerk_id ASC`,
  );
  const allCounselors = await query<{ user_id: string; counselor_id: string; specialization: string | null; hire_date: string | null }>(
    `SELECT user_id, counselor_id, specialization, hire_date FROM "guidance_counselors" ORDER BY counselor_id ASC`,
  );
  const allTeachers = await query<{ id: string; user_id: string; teacher_id: string; department: string | null; hire_date: string | null; username: string }>(
    `SELECT t.id, t.user_id, t.teacher_id, t.department, t.hire_date, u.username
     FROM "teachers" t INNER JOIN "users" u ON u.id = t.user_id
     ORDER BY CASE WHEN u.username = 'abebe.worku' THEN 0 ELSE 1 END, t.teacher_id ASC`,
  );
  const principalUserId = allAdmins[0]!.user_id;

  // 6. Staff Profiles for ALL 52 staff members (4 + 10 + 2 + 36)
  const staffRows = [
    ...allAdmins.map((a, i) => ({
      userId: a.user_id,
      staffCode: `STF-ADM-${String(i + 1).padStart(2, '0')}`,
      department: 'Administration',
      position: a.assigned_unit ?? 'School Administrator',
      status: EmploymentStatus.ACTIVE,
      leaveDays: 18 + (i % 7),
      salaryGrade: `SG-${10 + (i % 2)}`,
      monthlySalary: (24000 + i * 1500).toFixed(2),
      hireDate: a.hire_date ?? '2020-09-01',
    })),
    ...allClerks.map((c, i) => ({
      userId: c.user_id,
      staffCode: `STF-CLK-${String(i + 1).padStart(2, '0')}`,
      department: 'Registrar Office',
      position: c.desk_or_office ?? 'Office Clerk',
      status: i === 7 ? EmploymentStatus.ON_LEAVE : EmploymentStatus.ACTIVE,
      leaveDays: 12 + (i % 9),
      salaryGrade: `SG-${4 + (i % 3)}`,
      monthlySalary: (9800 + i * 400).toFixed(2),
      hireDate: c.hire_date ?? '2021-09-01',
    })),
    ...allCounselors.map((c, i) => ({
      userId: c.user_id,
      staffCode: `STF-CNS-${String(i + 1).padStart(2, '0')}`,
      department: 'Student Guidance',
      position: 'Guidance Counselor',
      status: EmploymentStatus.ACTIVE,
      leaveDays: 15 + i * 3,
      salaryGrade: 'SG-7',
      monthlySalary: (15500 + i * 600).toFixed(2),
      hireDate: c.hire_date ?? '2021-09-01',
    })),
    ...allTeachers.map((t, i) => ({
      userId: t.user_id,
      staffCode: `STF-TCH-${String(i + 1).padStart(2, '0')}`,
      department: t.department ?? 'Academics',
      position: i < 4 ? 'Senior Teacher' : 'Teacher',
      status: i === 33 ? EmploymentStatus.ON_LEAVE : EmploymentStatus.ACTIVE,
      leaveDays: 10 + (i % 12),
      salaryGrade: `SG-${6 + (i % 4)}`,
      monthlySalary: (13200 + (i % 8) * 650).toFixed(2),
      hireDate: t.hire_date ?? '2020-09-01',
    })),
  ];
  {
    const params: unknown[] = [];
    const vals = staffRows.map((s) => {
      const b = params.length;
      params.push(
        s.userId,
        s.staffCode,
        s.department,
        s.position,
        s.status,
        s.leaveDays,
        s.salaryGrade,
        s.monthlySalary,
        s.hireDate,
      );
      return `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6}, $${b + 7}, $${b + 8}::numeric, $${b + 9}::date)`;
    });
    await query(
      `INSERT INTO "staff_profiles" (
         user_id, staff_code, department, position, employment_status,
         leave_balance_days, salary_grade_ref, monthly_salary_ref, hire_date
       ) VALUES ${vals.join(', ')} ON CONFLICT (user_id) DO NOTHING`,
      params,
    );
  }

  // 7. Ensure Classes (G9-12) and Sections (A, B, C, D)
  const classRows = await query<{ id: string; grade_level: number; name: string }>(
    `SELECT id, grade_level, name FROM "classes" WHERE academic_year = $1`,
    [SEED_ACADEMIC_YEAR],
  );
  const classIdByGrade = new Map(classRows.map((c) => [c.grade_level, c.id]));
  for (const grade of [9, 10, 11, 12]) {
    if (!classIdByGrade.has(grade)) {
      const [created] = await query<{ id: string }>(
        `INSERT INTO "classes" (name, grade_level, academic_year) VALUES ($1, $2, $3) RETURNING id`,
        [`Grade ${grade}`, grade, SEED_ACADEMIC_YEAR],
      );
      classIdByGrade.set(grade, created!.id);
    }
  }

  const sectionParams: unknown[] = [];
  const sectionVals: string[] = [];
  let hrIdx = 8;
  for (const grade of [9, 10, 11, 12]) {
    const classId = classIdByGrade.get(grade)!;
    for (const secName of ['A', 'B', 'C', 'D']) {
      const b = sectionParams.length;
      const hrTeacher = secName === 'C' || secName === 'D' ? allTeachers[hrIdx++ % allTeachers.length]! : null;
      sectionParams.push(secName, classId, hrTeacher?.id ?? null);
      sectionVals.push(`($${b + 1}, $${b + 2}, $${b + 3})`);
    }
  }
  await query(
    `INSERT INTO "sections" (name, class_id, homeroom_teacher_id) VALUES ${sectionVals.join(', ')}
     ON CONFLICT (class_id, name) DO NOTHING`,
    sectionParams,
  );
  const sectionRows = await query<{ id: string; class_id: string; name: string }>(`SELECT id, class_id, name FROM "sections"`);
  const sectionIdByKey = new Map(sectionRows.map((s) => [`${s.class_id}:${s.name}`, s.id]));

  // 8. Ethiopian Curriculum Subjects (50 total across Grades 9-12)
  const subjectEntries: Array<{
    code: string;
    name: string;
    gradeLevel: number;
    department: string;
    coreForGradebook: boolean;
    publishDefault: boolean;
  }> = [];
  for (const def of ETHIOPIAN_CURRICULUM) {
    for (const grade of def.grades) {
      subjectEntries.push({
        code: `${def.codePrefix}-${String(grade).padStart(2, '0')}`,
        name: def.name,
        gradeLevel: grade,
        department: def.department,
        coreForGradebook: Boolean(def.coreForGradebook),
        publishDefault: Boolean(def.publishDefault),
      });
    }
  }
  {
    const params: unknown[] = [];
    const vals = subjectEntries.map((s) => {
      const b = params.length;
      params.push(s.code, s.name, s.gradeLevel, s.department);
      return `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, true)`;
    });
    await query(
      `INSERT INTO "subjects" (code, name, grade_level, department, is_active)
       VALUES ${vals.join(', ')} ON CONFLICT (code) DO NOTHING`,
      params,
    );
  }
  const allSubjects = await query<{ id: string; code: string; name: string; grade_level: number }>(
    `SELECT id, code, name, grade_level FROM "subjects" ORDER BY grade_level ASC, code ASC`,
  );
  const subjectByCode = new Map(allSubjects.map((s) => [s.code, s]));

  // 9. Assign all 36 teachers across Ethiopian curriculum subjects & sections A-D
  const abebeTeacher = allTeachers.find((t) => t.username === 'abebe.worku') ?? allTeachers[0]!;
  const tsPairs: Array<[string, string, number, string, string]> = [];
  const usedTeacherIndices = new Set<number>();

  subjectEntries.forEach((entry, idx) => {
    const subj = subjectByCode.get(entry.code);
    if (!subj) return;
    let assignedTeacher = allTeachers[idx % allTeachers.length]!;
    // Guarantee demo teacher abebe.worku owns MATH-09 and MATH-10 across all sections
    if (entry.code === 'MATH-09' || entry.code === 'MATH-10') {
      assignedTeacher = abebeTeacher;
    } else {
      usedTeacherIndices.add(idx % allTeachers.length);
    }
    for (const sec of ['A', 'B', 'C', 'D']) {
      tsPairs.push([assignedTeacher.id, subj.id, entry.gradeLevel, sec, SEED_ACADEMIC_YEAR]);
    }
  });
  // Ensure every teacher (all 36) has at least one teaching assignment
  allTeachers.forEach((teacher, idx) => {
    if (!usedTeacherIndices.has(idx) && teacher.id !== abebeTeacher.id) {
      const entry = subjectEntries[idx % subjectEntries.length]!;
      const subj = subjectByCode.get(entry.code);
      if (subj) {
        tsPairs.push([teacher.id, subj.id, entry.gradeLevel, 'C', SEED_ACADEMIC_YEAR]);
      }
    }
  });
  for (let i = 0; i < tsPairs.length; i += 100) {
    const chunk = tsPairs.slice(i, i + 100);
    const params: unknown[] = [];
    const vals = chunk.map((row) => {
      const b = params.length;
      params.push(...row);
      return `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5})`;
    });
    await query(
      `INSERT INTO "teacher_subjects" (teacher_id, subject_id, grade_level, section, academic_year)
       VALUES ${vals.join(', ')} ON CONFLICT DO NOTHING`,
      params,
    );
  }

  // 10. Top up Guardians to 50
  const existingGuardians = await query<{ id: string }>(`SELECT id FROM "guardians" ORDER BY guardian_id ASC`);
  const guardiansNeeded = Math.max(0, TARGET_GUARDIANS - existingGuardians.length);
  if (guardiansNeeded > 0) {
    const newUsers = Array.from({ length: guardiansNeeded }, (_, idx) => {
      const num = existingGuardians.length + idx + 1;
      const n = syntheticName(700 + num);
      return {
        username: `guardian.p${String(num).padStart(2, '0')}`,
        ...n,
        role: RoleEnum.GUARDIAN,
        dob: `${1972 + (num % 14)}-${String((num % 12) + 1).padStart(2, '0')}-${String((num % 25) + 1).padStart(2, '0')}`,
        phoneNumber: `+2519125000${String(num).padStart(2, '0')}`,
        email: `guardian.p${String(num).padStart(2, '0')}@example.com`,
      };
    });
    const uidMap = await batchInsertUsers(newUsers);
    const params: unknown[] = [];
    const occupations = ['Engineer', 'Merchant', 'Nurse', 'Accountant', 'Teacher', 'Technician', 'Civil Servant', 'Driver'];
    const methods = Object.values(PreferredContactMethod);
    const vals = newUsers.map((u, idx) => {
      const num = existingGuardians.length + idx + 1;
      const b = params.length;
      params.push(
        uidMap.get(u.username),
        `GD-SYN-${String(num).padStart(2, '0')}`,
        occupations[idx % occupations.length],
        `+2519125100${String(num).padStart(2, '0')}`,
        methods[idx % methods.length],
      );
      return `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5})`;
    });
    await query(
      `INSERT INTO "guardians" (user_id, guardian_id, occupation, emergency_phone, preferred_contact_method)
       VALUES ${vals.join(', ')} ON CONFLICT DO NOTHING`,
      params,
    );
  }
  const allGuardians = await query<{ id: string }>(`SELECT id FROM "guardians" ORDER BY guardian_id ASC`);

  // 11. Top up Students to 100 (25 per grade, evenly across sections A, B, C, D)
  const existingStudents = await query<{ id: string; grade_level: number; section: string }>(
    `SELECT id, grade_level, section FROM "students"`,
  );
  const studentsNeeded = Math.max(0, TARGET_STUDENTS - existingStudents.length);
  if (studentsNeeded > 0) {
    // Track how many students are already in each (grade, section) so totals hit 25/grade evenly
    const counts = new Map<string, number>();
    for (const st of existingStudents) {
      const k = `${st.grade_level}:${st.section}`;
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    const placementPlan: Array<{ gradeLevel: number; section: string }> = [];
    const targetPerGrade = 25;
    for (const grade of [9, 10, 11, 12]) {
      const gradeTotal = ['A', 'B', 'C', 'D'].reduce((s, sec) => s + (counts.get(`${grade}:${sec}`) ?? 0), 0);
      let rem = targetPerGrade - gradeTotal;
      while (rem > 0 && placementPlan.length < studentsNeeded) {
        // Assign to the section with fewest students so far
        const pick = ['A', 'B', 'C', 'D'].sort(
          (a, b) => (counts.get(`${grade}:${a}`) ?? 0) - (counts.get(`${grade}:${b}`) ?? 0),
        )[0]!;
        placementPlan.push({ gradeLevel: grade, section: pick });
        counts.set(`${grade}:${pick}`, (counts.get(`${grade}:${pick}`) ?? 0) + 1);
        rem -= 1;
      }
    }
    while (placementPlan.length < studentsNeeded) {
      const grade = 9 + (placementPlan.length % 4);
      const sec = ['A', 'B', 'C', 'D'][placementPlan.length % 4]!;
      placementPlan.push({ gradeLevel: grade, section: sec });
    }

    const newUsers = placementPlan.map((plan, idx) => {
      const seq = existingStudents.length + idx + 1;
      const n = syntheticName(1000 + seq);
      const birthYear = 2020 - plan.gradeLevel;
      return {
        username: `student.${String(seq).padStart(3, '0')}`,
        ...n,
        role: RoleEnum.STUDENT,
        dob: `${birthYear}-${String((seq % 12) + 1).padStart(2, '0')}-${String((seq % 26) + 1).padStart(2, '0')}`,
        phoneNumber: `+251913600${String(seq).padStart(3, '0')}`,
        email: `student.${String(seq).padStart(3, '0')}@example.edu.et`,
      };
    });
    const uidMap = await batchInsertUsers(newUsers);

    const stParams: unknown[] = [];
    const stVals = newUsers.map((u, idx) => {
      const seq = existingStudents.length + idx + 1;
      const plan = placementPlan[idx]!;
      const admYear = 2026 - (plan.gradeLevel - 9);
      const b = stParams.length;
      stParams.push(
        uidMap.get(u.username),
        `HS/2019/${String(100 + seq).padStart(4, '0')}`,
        plan.gradeLevel,
        plan.section,
        SEED_ACADEMIC_YEAR,
        EnrollmentStatus.ACTIVE,
        false,
        `${admYear}-09-07`,
      );
      return `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6}, $${b + 7}, $${b + 8}::date)`;
    });
    await query(
      `INSERT INTO "students" (
         user_id, student_id, grade_level, section, academic_year,
         enrollment_status, is_class_representative, admission_date
       ) VALUES ${stVals.join(', ')} ON CONFLICT (student_id) DO NOTHING`,
      stParams,
    );
  }

  // Reload all 100 students and ensure enrollments + guardian links exist
  const allStudents = await query<{ id: string; user_id: string; student_id: string; grade_level: number; section: string }>(
    `SELECT id, user_id, student_id, grade_level, section FROM "students" ORDER BY student_id ASC`,
  );
  {
    const enrParams: unknown[] = [];
    const enrVals: string[] = [];
    const sgParams: unknown[] = [];
    const sgVals: string[] = [];
    const rels = Object.values(GuardianRelationship);
    allStudents.forEach((st, idx) => {
      const classId = classIdByGrade.get(st.grade_level)!;
      const sectionId = sectionIdByKey.get(`${classId}:${st.section}`) ?? sectionIdByKey.get(`${classId}:A`)!;
      const eb = enrParams.length;
      enrParams.push(st.id, classId, sectionId, SEED_ACADEMIC_YEAR, EnrollmentStatus.ACTIVE);
      enrVals.push(`($${eb + 1}, $${eb + 2}, $${eb + 3}, $${eb + 4}, $${eb + 5})`);

      const guardian = allGuardians[idx % allGuardians.length]!;
      const isVerified = idx % 7 !== 0;
      const sb = sgParams.length;
      sgParams.push(
        st.id,
        guardian.id,
        rels[idx % 2 === 0 ? 0 : 1],
        true,
        isVerified,
        isVerified ? '2026-09-08T08:00:00Z' : null,
        isVerified ? principalUserId : null,
      );
      sgVals.push(`($${sb + 1}, $${sb + 2}, $${sb + 3}, $${sb + 4}, $${sb + 5}, $${sb + 6}::timestamptz, $${sb + 7})`);
    });
    await query(
      `INSERT INTO "enrollments" (student_id, class_id, section_id, academic_year, status)
       VALUES ${enrVals.join(', ')} ON CONFLICT (student_id, academic_year) DO NOTHING`,
      enrParams,
    );
    await query(
      `INSERT INTO "student_guardians" (
         student_id, guardian_id, relationship, is_primary, is_verified, verified_at, verified_by_user_id
       ) VALUES ${sgVals.join(', ')} ON CONFLICT (student_id, guardian_id) DO NOTHING`,
      sgParams,
    );
  }

  // 12. Attendance across the 5 school days for all 100 students (with PRESENT, ABSENT, LATE, EXCUSED)
  {
    const attRows: Array<[string, string, string, AttendanceStatus, string]> = [];
    for (let dIdx = 0; dIdx < SEED_ATTENDANCE_DATES.length; dIdx++) {
      const dateStr = SEED_ATTENDANCE_DATES[dIdx]!;
      for (let sIdx = 0; sIdx < allStudents.length; sIdx++) {
        const st = allStudents[sIdx]!;
        const classId = classIdByGrade.get(st.grade_level)!;
        const mod = (sIdx + dIdx * 5) % 20;
        const status =
          mod === 0
            ? AttendanceStatus.ABSENT
            : mod === 1
              ? AttendanceStatus.LATE
              : mod === 2
                ? AttendanceStatus.EXCUSED
                : AttendanceStatus.PRESENT;
        attRows.push([st.id, classId, dateStr, status, abebeTeacher.user_id]);
      }
    }
    for (let i = 0; i < attRows.length; i += 100) {
      const chunk = attRows.slice(i, i + 100);
      const params: unknown[] = [];
      const vals = chunk.map((r) => {
        const b = params.length;
        params.push(...r);
        return `($${b + 1}, $${b + 2}, $${b + 3}::date, $${b + 4}, $${b + 5})`;
      });
      await query(
        `INSERT INTO "attendance" (student_id, class_id, date, status, recorded_by_id)
         VALUES ${vals.join(', ')} ON CONFLICT (student_id, class_id, date) DO NOTHING`,
        params,
      );
    }
  }

  // 13. Sprint 2 Gradebook Data: Assessments, Marks, Audit Logs, Grade Publications (Semester 1)
  const coreSubjects = subjectEntries.filter((e) => e.coreForGradebook);
  const assessmentTemplates: Array<{ title: string; type: AssessmentType; maxMark: number; weight: number }> = [
    { title: 'Quiz 1', type: AssessmentType.QUIZ, maxMark: 10, weight: 10 },
    { title: 'Assignment', type: AssessmentType.ASSIGNMENT, maxMark: 15, weight: 15 },
    { title: 'Midterm Exam', type: AssessmentType.MIDTERM, maxMark: 25, weight: 25 },
    { title: 'Final Exam', type: AssessmentType.FINAL, maxMark: 50, weight: 50 },
  ];

  // Check existing assessments once to remain idempotent
  const existingAssessments = await query<{ id: string; class_id: string; subject_id: string; title: string }>(
    `SELECT id, class_id, subject_id, title FROM "assessments" WHERE academic_year = $1 AND semester = 1`,
    [SEED_ACADEMIC_YEAR],
  );
  const existingAssessmentMap = new Map(
    existingAssessments.map((a) => [`${a.class_id}:${a.subject_id}:${a.title}`, a.id]),
  );

  const pubParams: unknown[] = [];
  const pubVals: string[] = [];
  const newAssessParams: unknown[] = [];
  const newAssessVals: string[] = [];

  for (const entry of coreSubjects) {
    const classId = classIdByGrade.get(entry.gradeLevel)!;
    const subj = subjectByCode.get(entry.code);
    if (!subj) continue;

    const pb = pubParams.length;
    pubParams.push(
      classId,
      subj.id,
      SEED_ACADEMIC_YEAR,
      1,
      entry.publishDefault,
      entry.publishDefault ? abebeTeacher.user_id : null,
      entry.publishDefault ? '2026-12-20T09:00:00Z' : null,
    );
    pubVals.push(`($${pb + 1}, $${pb + 2}, $${pb + 3}, $${pb + 4}, $${pb + 5}, $${pb + 6}, $${pb + 7}::timestamptz)`);

    for (const tpl of assessmentTemplates) {
      if (!existingAssessmentMap.has(`${classId}:${subj.id}:${tpl.title}`)) {
        const ab = newAssessParams.length;
        newAssessParams.push(
          classId,
          subj.id,
          SEED_ACADEMIC_YEAR,
          1,
          tpl.title,
          tpl.type,
          tpl.maxMark.toFixed(2),
          tpl.weight.toFixed(2),
          abebeTeacher.user_id,
        );
        newAssessVals.push(`($${ab + 1}, $${ab + 2}, $${ab + 3}, $${ab + 4}, $${ab + 5}, $${ab + 6}, $${ab + 7}::numeric, $${ab + 8}::numeric, $${ab + 9})`);
      }
    }
  }

  if (pubVals.length > 0) {
    await query(
      `INSERT INTO "grade_publications" (
         class_id, subject_id, academic_year, semester, is_published, published_by_id, published_at
       ) VALUES ${pubVals.join(', ')}
       ON CONFLICT (class_id, subject_id, academic_year, semester) DO NOTHING`,
      pubParams,
    );
  }
  if (newAssessVals.length > 0) {
    await query(
      `INSERT INTO "assessments" (
         class_id, subject_id, academic_year, semester, title, type, max_mark, weight, created_by_id
       ) VALUES ${newAssessVals.join(', ')}`,
      newAssessParams,
    );
  }

  // Insert marks only if marks table is currently empty (fast + idempotent)
  const [{ markCount }] = await query<{ markCount: string }>(`SELECT COUNT(*)::text AS "markCount" FROM "marks"`);
  if (Number(markCount) === 0) {
    const allAssessments = await query<{ id: string; class_id: string; subject_id: string; max_mark: string; title: string }>(
      `SELECT id, class_id, subject_id, max_mark, title FROM "assessments" WHERE academic_year = $1 AND semester = 1`,
      [SEED_ACADEMIC_YEAR],
    );
    const studentsByClass = new Map<string, typeof allStudents>();
    for (const st of allStudents) {
      const cid = classIdByGrade.get(st.grade_level)!;
      const list = studentsByClass.get(cid) ?? [];
      list.push(st);
      studentsByClass.set(cid, list);
    }

    const markRows: Array<[string, string, string, string]> = [];
    allAssessments.forEach((a, aIdx) => {
      const maxMark = Number(a.max_mark);
      const classStudents = studentsByClass.get(a.class_id) ?? [];
      classStudents.forEach((st, sIdx) => {
        // Deterministic realistic spread between ~52% and ~97%
        const pct = 52 + ((sIdx * 13 + aIdx * 7) % 46);
        const score = Math.min(maxMark, Math.round((maxMark * pct)) / 100);
        markRows.push([a.id, st.id, score.toFixed(2), abebeTeacher.user_id]);
      });
    });

    for (let i = 0; i < markRows.length; i += 250) {
      const chunk = markRows.slice(i, i + 250);
      const params: unknown[] = [];
      const vals = chunk.map((r) => {
        const b = params.length;
        params.push(...r);
        return `($${b + 1}, $${b + 2}, $${b + 3}::numeric, $${b + 4})`;
      });
      await query(
        `INSERT INTO "marks" (assessment_id, student_id, score, recorded_by_id)
         VALUES ${vals.join(', ')} ON CONFLICT (assessment_id, student_id) DO NOTHING`,
        params,
      );
    }

    // Seed initial CREATE audit trail rows for the first 100 marks so audit timeline is non-empty
    await query(
      `INSERT INTO "mark_audit_logs" (mark_id, assessment_id, student_id, action, old_score, new_score, changed_by_id)
       SELECT m.id, m.assessment_id, m.student_id, $1::mark_audit_logs_action_enum, NULL, m.score, m.recorded_by_id
       FROM "marks" m
       LIMIT 100`,
      [MarkAuditAction.CREATE],
    );
  }

  // Final verification counts
  const [summary] = await query<Record<string, string>>(`
    SELECT
      (SELECT COUNT(*)::text FROM "school_administrators") AS admins,
      (SELECT COUNT(*)::text FROM "office_clerks") AS clerks,
      (SELECT COUNT(*)::text FROM "guidance_counselors") AS counselors,
      (SELECT COUNT(*)::text FROM "teachers") AS teachers,
      (SELECT COUNT(*)::text FROM "students") AS students,
      (SELECT COUNT(*)::text FROM "staff_profiles") AS staff_profiles,
      (SELECT COUNT(*)::text FROM "subjects") AS subjects,
      (SELECT COUNT(*)::text FROM "teacher_subjects") AS teaching_assignments,
      (SELECT COUNT(*)::text FROM "attendance") AS attendance,
      (SELECT COUNT(*)::text FROM "assessments") AS assessments,
      (SELECT COUNT(*)::text FROM "marks") AS marks,
      (SELECT COUNT(*)::text FROM "grade_publications") AS grade_publications
  `);
  console.log('Sprint 2 database population complete:', summary);
  await AppDataSource.destroy();
}

run().catch((err: unknown) => {
  console.error('Sprint 2 seed failed:', err);
  process.exit(1);
});
