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
import { PreferredContactMethod } from '../../config/preferred-contact-method.enum.js';
import { User } from '../user.entity.js';
import { StudentGuardian } from './student-guardian.entity.js';

@Entity('guardians')
export class Guardian {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid', unique: true })
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'guardian_id', type: 'varchar', length: 30, unique: true })
  guardianId: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  occupation: string | null;

  @Column({ name: 'emergency_phone', type: 'varchar', length: 20, nullable: true })
  emergencyPhone: string | null;

  @Column({
    name: 'preferred_contact_method',
    type: 'enum',
    enum: PreferredContactMethod,
    default: PreferredContactMethod.PORTAL,
  })
  preferredContactMethod: PreferredContactMethod;

  @OneToMany(() => StudentGuardian, (link) => link.guardian)
  studentLinks: Relation<StudentGuardian[]>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
