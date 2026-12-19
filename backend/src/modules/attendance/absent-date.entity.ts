import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { AbsenceStatus } from '../../config/absence-status.enum.js';
import { Student } from '../students/student.entity.js';
import { User } from '../user.entity.js';

@Entity('absent_dates')
@Index(['studentId', 'absentDate'])
export class AbsentDate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'student_id', type: 'uuid' })
  studentId: string;

  @ManyToOne(() => Student, (student) => student.absentDates, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'student_id' })
  student: Relation<Student>;

  @Column({ name: 'absent_date', type: 'date' })
  absentDate: Date;

  @Column({ type: 'smallint', nullable: true })
  period: number | null;

  @Column({
    type: 'enum',
    enum: AbsenceStatus,
    default: AbsenceStatus.ABSENT,
  })
  status: AbsenceStatus;

  @Column({ type: 'text', nullable: true })
  reason: string | null;

  @Column({ name: 'recorded_by_user_id', type: 'uuid' })
  recordedByUserId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'recorded_by_user_id' })
  recordedByUser: User;

  @Column({ name: 'corrected_by_user_id', type: 'uuid', nullable: true })
  correctedByUserId: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'corrected_by_user_id' })
  correctedByUser: User | null;

  @Column({ name: 'corrected_at', type: 'timestamptz', nullable: true })
  correctedAt: Date | null;

  @Column({ name: 'parent_notified', default: false })
  parentNotified: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
