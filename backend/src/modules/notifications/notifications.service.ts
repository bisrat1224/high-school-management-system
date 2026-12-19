import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Notification } from './notification.entity.js';

/**
 * Manages absence and system notifications for guardians and users (US-06).
 */
@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notificationRepo: Repository<Notification>,
  ) {}

  findByRecipient(recipientId: string): Promise<Notification[]> {
    return this.notificationRepo.find({
      where: { recipientId },
      order: { createdAt: 'DESC' },
    });
  }
}
