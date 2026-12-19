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
import { Teacher } from '../teachers/teacher.entity.js';
import { Subject } from './subject.entity.js';

@Entity('teacher_subjects')
@Index(
  ['teacherId', 'subjectId', 'gradeLevel', 'section', 'academicYear'],
  { unique: true },
)
export class TeacherSubject {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'teacher_id', type: 'uuid' })
  teacherId: string;

  @ManyToOne(() => Teacher, (teacher) => teacher.subjectAssignments, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'teacher_id' })
  teacher: Relation<Teacher>;

  @Column({ name: 'subject_id', type: 'uuid' })
  subjectId: string;

  @ManyToOne(() => Subject, (subject) => subject.teacherAssignments, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'subject_id' })
  subject: Relation<Subject>;

  @Column({ name: 'grade_level', type: 'smallint' })
  gradeLevel: number;

  @Column({ type: 'varchar', length: 10 })
  section: string;

  @Column({ name: 'academic_year', type: 'varchar', length: 20 })
  academicYear: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
