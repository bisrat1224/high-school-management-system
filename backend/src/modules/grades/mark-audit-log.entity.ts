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
import { Assessment } from './assessment.entity.js';
import { Mark } from './mark.entity.js';

export enum MarkAuditAction {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
}

/**
 * Immutable audit record for every mark creation, update, or deletion (SRS BR01, NFR-9.7).
 */
@Entity('mark_audit_logs')
export class MarkAuditLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'mark_id', type: 'uuid', nullable: true })
  markId: string | null;

  @ManyToOne(() => Mark, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'mark_id' })
  mark: Relation<Mark | null>;

  @Column({ name: 'assessment_id', type: 'uuid' })
  assessmentId: string;

  @ManyToOne(() => Assessment, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'assessment_id' })
  assessment: Relation<Assessment>;

  @Column({ name: 'student_id', type: 'uuid' })
  studentId: string;

  @ManyToOne(() => Student, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student: Relation<Student>;

  @Column({ type: 'enum', enum: MarkAuditAction })
  action: MarkAuditAction;

  @Column({
    name: 'old_score',
    type: 'numeric',
    precision: 6,
    scale: 2,
    nullable: true,
  })
  oldScore: string | null;

  @Column({
    name: 'new_score',
    type: 'numeric',
    precision: 6,
    scale: 2,
    nullable: true,
  })
  newScore: string | null;

  @Column({ name: 'changed_by_id', type: 'uuid' })
  changedById: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'changed_by_id' })
  changedBy: Relation<User>;

  @CreateDateColumn({ name: 'changed_at', type: 'timestamptz' })
  changedAt: Date;
}
