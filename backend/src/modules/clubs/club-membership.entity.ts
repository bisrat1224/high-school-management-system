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
import { ClubMemberRole } from '../../config/club-member-role.enum.js';
import { Student } from '../students/student.entity.js';
import { Club } from './club.entity.js';

@Entity('club_memberships')
@Index(['clubId', 'studentId'], { unique: true })
export class ClubMembership {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'club_id', type: 'uuid' })
  clubId: string;

  @ManyToOne(() => Club, (club) => club.memberships, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'club_id' })
  club: Relation<Club>;

  @Column({ name: 'student_id', type: 'uuid' })
  studentId: string;

  @ManyToOne(() => Student, (student) => student.clubMemberships, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'student_id' })
  student: Relation<Student>;

  @Column({
    type: 'enum',
    enum: ClubMemberRole,
    default: ClubMemberRole.MEMBER,
  })
  role: ClubMemberRole;

  @CreateDateColumn({ name: 'joined_at', type: 'timestamptz' })
  joinedAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
