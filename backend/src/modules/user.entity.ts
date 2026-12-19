import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Subcity } from '../config/location.enum.js';
import { Role } from '../config/roles.enum.js';
import { Sex } from '../config/sex.enum.js';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({ name: 'username', type: 'varchar', length: 64, unique: true, nullable: true })
  username: string | null;

  @Column({
    name: 'password_hash',
    type: 'varchar',
    length: 255,
    nullable: true,
    select: false,
  })
  passwordHash: string | null;

  @Column({ name: 'first_name', type: 'varchar', length: 50 })
  firstName: string;

  @Column({ name: 'fathers_name', type: 'varchar', length: 50 })
  fathersName: string;

  @Column({ name: 'grand_fathers_name', type: 'varchar', length: 50 })
  grandFathersname: string;

  @Column({
    type: 'enum',
    enum: Role,
    default: Role.STUDENT,
  })
  role: Role;

  @Column({
    name: 'dob',
    type: 'date',
    nullable: false,
  })
  DOB: Date;

  @Column({
    type: 'enum',
    enum: Sex,
  })
  sex: Sex;

  @Column({ name: 'phone_number', type: 'varchar', length: 20, nullable: false })
  phoneNumber: string;

  @Column({ type: 'varchar', length: 255, nullable: true, unique: true })
  email: string | null;

  @Column({
    type: 'enum',
    enum: Subcity,
  })
  subcity: Subcity;

  @Column({ type: 'smallint' })
  woreda: number;

  // There is no DTO for fayda. Make sure to do this before you think it is ready to present to the teacher
  @Column({ name: 'fayda_no', type: 'varchar', length: 20, nullable: true, unique: true })
  faydaNo: string | null;

  // Tracks consecutive failed logins to lock accounts for 15 minutes after 5 attempts (SRS NFR-9.3)
  @Column({ name: 'failed_login_attempts', type: 'smallint', default: 0 })
  failedLoginAttempts: number;

  // Account cannot sign in until this UTC timestamp passes (SRS NFR-9.3)
  @Column({ name: 'locked_until', type: 'timestamptz', nullable: true })
  lockedUntil: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'last_updated', type: 'timestamptz' })
  lastUpdated: Date;
}
