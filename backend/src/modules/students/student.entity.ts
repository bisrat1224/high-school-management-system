import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { EnrollmentStatus } from '../../config/enrollment-status.enum.js';
import { User } from '../user.entity.js';
import { AbsentDate } from '../attendance/absent-date.entity.js';
import { ClubMembership } from '../clubs/club-membership.entity.js';
import { StudentGuardian } from '../guardians/student-guardian.entity.js';

@Entity('students')
export class Student {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid', unique: true })
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'student_id', type: 'varchar', length: 30, unique: true })
  studentId: string;

  @Column({ name: 'grade_level', type: 'smallint' })
  gradeLevel: number;

  @Column({ type: 'varchar', length: 10 })
  section: string;

  @Column({ name: 'academic_year', type: 'varchar', length: 20 })
  academicYear: string;

  @Column({
    name: 'enrollment_status',
    type: 'enum',
    enum: EnrollmentStatus,
    default: EnrollmentStatus.ACTIVE,
  })
  enrollmentStatus: EnrollmentStatus;

  @Column({ name: 'is_class_representative', default: false })
  isClassRepresentative: boolean;

  @Column({ name: 'admission_date', type: 'date', nullable: true })
  admissionDate: Date | null;

  @OneToMany(() => StudentGuardian, (link) => link.student)
  guardianLinks: Relation<StudentGuardian[]>;

  @OneToMany(() => AbsentDate, (absentDate) => absentDate.student)
  absentDates: Relation<AbsentDate[]>;

  @OneToMany(() => ClubMembership, (membership) => membership.student)
  clubMemberships: Relation<ClubMembership[]>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
