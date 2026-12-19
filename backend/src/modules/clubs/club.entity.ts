import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { Student } from '../students/student.entity.js';
import { Teacher } from '../teachers/teacher.entity.js';
import { ClubMembership } from './club-membership.entity.js';

@Entity('clubs')
export class Club {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100, unique: true })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'advisor_teacher_id', type: 'uuid', nullable: true })
  advisorTeacherId: string | null;

  @ManyToOne(() => Teacher, (teacher) => teacher.advisedClubs, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  @JoinColumn({ name: 'advisor_teacher_id' })
  advisorTeacher: Relation<Teacher> | null;

  @Column({ name: 'president_student_id', type: 'uuid', nullable: true })
  presidentStudentId: string | null;

  @ManyToOne(() => Student, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'president_student_id' })
  presidentStudent: Student | null;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @OneToMany(() => ClubMembership, (membership) => membership.club)
  memberships: Relation<ClubMembership[]>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
