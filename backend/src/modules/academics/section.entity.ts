import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { Teacher } from '../teachers/teacher.entity.js';
import { Class } from './class.entity.js';
import { Enrollment } from './enrollment.entity.js';

@Entity('sections')
@Unique(['classId', 'name'])
export class Section {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 20 })
  name: string;

  @Column({ name: 'class_id', type: 'uuid' })
  classId: string;

  @ManyToOne(() => Class, (cls) => cls.sections, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'class_id' })
  class: Relation<Class>;

  @Column({ name: 'homeroom_teacher_id', type: 'uuid', nullable: true })
  homeroomTeacherId: string | null;

  @ManyToOne(() => Teacher, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'homeroom_teacher_id' })
  homeroomTeacher: Relation<Teacher | null>;

  @OneToMany(() => Enrollment, (enrollment) => enrollment.section)
  enrollments: Relation<Enrollment[]>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
