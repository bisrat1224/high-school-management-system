import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Student } from '../students/student.entity.js';
import { User } from '../user.entity.js';
import { Class } from './class.entity.js';
import { Enrollment } from './enrollment.entity.js';

export enum EnrollmentTransferType {
  PROMOTION = 'promotion',
  TRANSFER_INTERNAL = 'transfer_internal',
  TRANSFER_EXTERNAL = 'transfer_external',
}

/**
 * Audit log for student promotions and transfers, preserving prior enrollments intact (SRS BR19).
 */
@Entity('enrollment_transfers')
export class EnrollmentTransfer {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'student_id', type: 'uuid' })
  studentId: string;

  @ManyToOne(() => Student, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student: Relation<Student>;

  @Column({ type: 'enum', enum: EnrollmentTransferType })
  type: EnrollmentTransferType;

  @Column({ name: 'from_enrollment_id', type: 'uuid', nullable: true })
  fromEnrollmentId: string | null;

  @ManyToOne(() => Enrollment, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'from_enrollment_id' })
  fromEnrollment: Relation<Enrollment | null>;

  @Column({ name: 'to_enrollment_id', type: 'uuid', nullable: true })
  toEnrollmentId: string | null;

  @ManyToOne(() => Enrollment, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'to_enrollment_id' })
  toEnrollment: Relation<Enrollment | null>;

  @Column({ name: 'from_class_id', type: 'uuid', nullable: true })
  fromClassId: string | null;

  @ManyToOne(() => Class, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'from_class_id' })
  fromClass: Relation<Class | null>;

  @Column({ name: 'to_class_id', type: 'uuid', nullable: true })
  toClassId: string | null;

  @ManyToOne(() => Class, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'to_class_id' })
  toClass: Relation<Class | null>;

  @Column({ name: 'destination_school', type: 'varchar', length: 150, nullable: true })
  destinationSchool: string | null;

  @Column({ name: 'effective_academic_year', type: 'varchar', length: 20 })
  effectiveAcademicYear: string;

  @Column({ type: 'text', nullable: true })
  reason: string | null;

  @Column({ name: 'recorded_by_id', type: 'uuid' })
  recordedById: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'recorded_by_id' })
  recordedBy: Relation<User>;

  @CreateDateColumn({ name: 'recorded_at', type: 'timestamptz' })
  recordedAt: Date;
}
