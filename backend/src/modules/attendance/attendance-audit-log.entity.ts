import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { User } from '../user.entity.js';
import { Attendance, AttendanceStatus } from './attendance.entity.js';

/**
 * Immutable audit record for every attendance creation or correction (SRS BR14 & NFR-9.7).
 * Preserves the original status, new status, reason, actor, and timestamp.
 */
@Entity('attendance_audit_logs')
export class AttendanceAuditLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'attendance_id', type: 'uuid' })
  attendanceId: string;

  @ManyToOne(() => Attendance, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'attendance_id' })
  attendance: Relation<Attendance>;

  @Column({
    name: 'previous_status',
    type: 'enum',
    enum: AttendanceStatus,
    nullable: true,
  })
  previousStatus: AttendanceStatus | null;

  @Column({
    name: 'new_status',
    type: 'enum',
    enum: AttendanceStatus,
  })
  newStatus: AttendanceStatus;

  @Column({ type: 'text', nullable: true })
  reason: string | null;

  @Column({ name: 'changed_by_id', type: 'uuid' })
  changedById: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'changed_by_id' })
  changedBy: Relation<User>;

  @CreateDateColumn({ name: 'changed_at', type: 'timestamptz' })
  changedAt: Date;
}
