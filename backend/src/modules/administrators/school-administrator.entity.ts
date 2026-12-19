import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { AdministratorTitle } from '../../config/administrator-title.enum.js';
import { User } from '../user.entity.js';

@Entity('school_administrators')
export class SchoolAdministrator {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid', unique: true })
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'admin_id', type: 'varchar', length: 30, unique: true })
  adminId: string;

  @Column({
    type: 'enum',
    enum: AdministratorTitle,
    default: AdministratorTitle.VICE_PRINCIPAL,
  })
  title: AdministratorTitle;

  @Column({ name: 'assigned_unit', type: 'varchar', length: 50, nullable: true })
  assignedUnit: string | null;

  @Column({ name: 'office_phone', type: 'varchar', length: 20, nullable: true })
  officePhone: string | null;

  @Column({ name: 'hire_date', type: 'date', nullable: true })
  hireDate: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
