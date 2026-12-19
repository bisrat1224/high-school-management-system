import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role } from '../../config/roles.enum.js';
import type { AuthenticatedUserDTO } from '../auth/dto/authenticated-user.dto.js';
import { StudentGuardian } from '../guardians/student-guardian.entity.js';
import { Notification, NotificationChannel } from './notification.entity.js';

/**
 * Manages absence notifications and scoped recipient lookups (US-06).
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectRepository(Notification)
    private readonly notificationRepo: Repository<Notification>,
    @InjectRepository(StudentGuardian)
    private readonly studentGuardianRepo: Repository<StudentGuardian>,
  ) {}

  /**
   * Enforces ownership so guardians only read their own notifications (admins may inspect).
   */
  findByRecipient(
    recipientId: string,
    currentUser: AuthenticatedUserDTO,
  ): Promise<Notification[]> {
    const roles = new Set<Role>([
      ...(currentUser.role ? [currentUser.role] : []),
      ...(currentUser.roles ?? []),
    ]);
    const isAdmin = roles.has(Role.SCHOOL_ADMINISTRATOR);

    if (!isAdmin && currentUser.id !== recipientId) {
      throw new ForbiddenException(
        'Not authorized to view another user notifications',
      );
    }

    return this.notificationRepo.find({
      where: { recipientId },
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Emits in-app notifications (and logs an email stub) for every verified guardian
   * with notificationsEnabled = true. Returns [] when no eligible contact exists.
   */
  async notifyStudentAbsence(
    studentId: string,
    date: string,
  ): Promise<Notification[]> {
    const eligibleLinks = await this.studentGuardianRepo.find({
      where: {
        studentId,
        isVerified: true,
        notificationsEnabled: true,
      },
      relations: { guardian: true },
    });

    if (eligibleLinks.length === 0) {
      return [];
    }

    const message = `Student absence recorded on ${date}. Please contact the school if you have questions.`;
    const created: Notification[] = [];

    for (const link of eligibleLinks) {
      const recipientId = link.guardian?.userId;
      if (!recipientId) {
        continue;
      }

      const notification = await this.notificationRepo.save(
        this.notificationRepo.create({
          recipientId,
          studentId,
          channel: NotificationChannel.IN_APP,
          message,
          isRead: false,
        }),
      );
      created.push(notification);

      // Email stub per Sprint 1 T-6.2: log IDs only, never personal data
      this.logger.log(
        `Absence notification stub dispatched (studentId=${studentId}, recipientId=${recipientId}, date=${date})`,
      );
    }

    return created;
  }
}
