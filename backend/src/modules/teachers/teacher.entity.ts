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
import { User } from '../user.entity.js';
import { Club } from '../clubs/club.entity.js';
import { TeacherSubject } from '../subjects/teacher-subject.entity.js';

@Entity('teachers')
export class Teacher {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid', unique: true })
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'teacher_id', type: 'varchar', length: 30, unique: true })
  teacherId: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  department: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  qualification: string | null;

  @Column({ name: 'is_department_head', default: false })
  isDepartmentHead: boolean;

  @Column({ name: 'homeroom_grade', type: 'smallint', nullable: true })
  homeroomGrade: number | null;

  @Column({ name: 'homeroom_section', type: 'varchar', length: 10, nullable: true })
  homeroomSection: string | null;

  @Column({ name: 'hire_date', type: 'date', nullable: true })
  hireDate: Date | null;

  @OneToMany(() => TeacherSubject, (assignment) => assignment.teacher)
  subjectAssignments: Relation<TeacherSubject[]>;

  @OneToMany(() => Club, (club) => club.advisorTeacher)
  advisedClubs: Relation<Club[]>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
