import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../user.entity.js';

@Entity('office_clerks')
export class OfficeClerk {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid', unique: true })
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'clerk_id', type: 'varchar', length: 30, unique: true })
  clerkId: string;

  @Column({ name: 'desk_or_office', type: 'varchar', length: 100, nullable: true })
  deskOrOffice: string | null;

  @Column({ name: 'can_process_transcripts', default: true })
  canProcessTranscripts: boolean;

  @Column({ name: 'hire_date', type: 'date', nullable: true })
  hireDate: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
