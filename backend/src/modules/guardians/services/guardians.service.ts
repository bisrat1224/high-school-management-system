import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role } from '../../../config/roles.enum.js';
import { isUniqueViolation } from '../../../utils/postgres-error.util.js';
import type { AuthenticatedUserDTO } from '../../auth/dto/authenticated-user.dto.js';
import { Student } from '../../students/student.entity.js';
import type { LinkGuardianDTO } from '../dto/link-guardian.dto.js';
import { Guardian } from '../guardian.entity.js';
import { StudentGuardian } from '../student-guardian.entity.js';

/**
 * Manages guardian-student verification links and per-link notification preferences (US-06, BR29).
 */
@Injectable()
export class GuardiansService {
  constructor(
    @InjectRepository(Guardian)
    private readonly guardianRepo: Repository<Guardian>,
    @InjectRepository(StudentGuardian)
    private readonly linkRepo: Repository<StudentGuardian>,
    @InjectRepository(Student)
    private readonly studentRepo: Repository<Student>,
  ) {}

  async linkGuardian(dto: LinkGuardianDTO): Promise<StudentGuardian> {
    const student = await this.studentRepo.findOne({
      where: { id: dto.studentId },
    });
    if (!student) {
      throw new NotFoundException(`Student ${dto.studentId} not found`);
    }

    const guardian = await this.guardianRepo.findOne({
      where: { id: dto.guardianId },
    });
    if (!guardian) {
      throw new NotFoundException(`Guardian ${dto.guardianId} not found`);
    }

    try {
      const entity = this.linkRepo.create({
        studentId: dto.studentId,
        guardianId: dto.guardianId,
        relationship: dto.relationship,
        isPrimary: dto.isPrimary ?? false,
        isVerified: false,
        notificationsEnabled: dto.notificationsEnabled ?? true,
      });
      return await this.linkRepo.save(entity);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'This guardian is already linked to the specified student',
        );
      }
      throw error;
    }
  }

  async verifyLink(
    linkId: string,
    verifier: AuthenticatedUserDTO,
  ): Promise<StudentGuardian> {
    const link = await this.linkRepo.findOne({ where: { id: linkId } });
    if (!link) {
      throw new NotFoundException(`Guardian link ${linkId} not found`);
    }

    link.isVerified = true;
    link.verifiedAt = new Date();
    link.verifiedByUserId = verifier.id;
    return this.linkRepo.save(link);
  }

  /**
   * Allows admins, clerks, or the owning guardian to toggle absence notifications.
   */
  async updateNotificationPreference(
    linkId: string,
    notificationsEnabled: boolean,
    currentUser: AuthenticatedUserDTO,
  ): Promise<StudentGuardian> {
    const link = await this.linkRepo.findOne({
      where: { id: linkId },
      relations: { guardian: true },
    });
    if (!link) {
      throw new NotFoundException(`Guardian link ${linkId} not found`);
    }

    const roles = new Set<Role>([
      ...(currentUser.role ? [currentUser.role] : []),
      ...(currentUser.roles ?? []),
    ]);
    const isAdminOrClerk =
      roles.has(Role.SCHOOL_ADMINISTRATOR) || roles.has(Role.OFFICE_CLERK);
    const isOwningGuardian = link.guardian?.userId === currentUser.id;

    if (!isAdminOrClerk && !isOwningGuardian) {
      throw new ForbiddenException(
        'Not authorized to update notification preferences for this link',
      );
    }

    link.notificationsEnabled = notificationsEnabled;
    return this.linkRepo.save(link);
  }

  findLinksForStudent(studentId: string): Promise<StudentGuardian[]> {
    return this.linkRepo.find({
      where: { studentId },
      relations: { guardian: { user: true } },
    });
  }

  async findLinksForCurrentGuardian(
    currentUser: AuthenticatedUserDTO,
  ): Promise<StudentGuardian[]> {
    const guardian = await this.guardianRepo.findOne({
      where: { userId: currentUser.id },
    });
    if (!guardian) {
      return [];
    }
    return this.linkRepo.find({
      where: { guardianId: guardian.id },
      relations: { student: { user: true } },
      order: { isPrimary: 'DESC', createdAt: 'ASC' },
    });
  }
}
