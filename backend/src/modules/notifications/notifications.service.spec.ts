import { ForbiddenException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Role } from '../../config/roles.enum.js';
import type { StudentGuardian } from '../guardians/student-guardian.entity.js';
import { Notification, NotificationChannel } from './notification.entity.js';
import { NotificationsService } from './notifications.service.js';

describe('NotificationsService', () => {
  let notificationRepo: {
    find: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let sgRepo: {
    find: ReturnType<typeof vi.fn>;
  };
  let service: NotificationsService;

  beforeEach(() => {
    notificationRepo = {
      find: vi.fn(() => Promise.resolve([])),
      create: vi.fn((d: Partial<Notification>) => ({ id: 'n1', ...d })),
      save: vi.fn((e: Notification) => Promise.resolve(e)),
    };
    sgRepo = { find: vi.fn(() => Promise.resolve([])) };

    service = new NotificationsService(
      notificationRepo as unknown as Repository<Notification>,
      sgRepo as unknown as Repository<StudentGuardian>,
    );
  });

  it('blocks a guardian from reading another user notifications', () => {
    expect(() =>
      service.findByRecipient('gu-2', {
        id: 'gu-1',
        isActive: true,
        role: Role.GUARDIAN,
      }),
    ).toThrow(ForbiddenException);
  });

  it('allows a guardian to read their own notifications', async () => {
    await expect(
      service.findByRecipient('gu-1', {
        id: 'gu-1',
        isActive: true,
        role: Role.GUARDIAN,
      }),
    ).resolves.toEqual([]);
  });

  it('returns empty array when student has no verified notifiable guardians', async () => {
    sgRepo.find.mockResolvedValue([]);

    await expect(
      service.notifyStudentAbsence('st1', '2026-12-19'),
    ).resolves.toEqual([]);
    expect(notificationRepo.save).not.toHaveBeenCalled();
  });

  it('creates IN_APP notifications for every eligible verified guardian', async () => {
    sgRepo.find.mockResolvedValue([
      { guardian: { userId: 'gu-1' } },
      { guardian: { userId: 'gu-2' } },
    ]);

    const result = await service.notifyStudentAbsence('st1', '2026-12-19');

    expect(result).toHaveLength(2);
    expect(sgRepo.find).toHaveBeenCalledWith({
      where: {
        studentId: 'st1',
        isVerified: true,
        notificationsEnabled: true,
      },
      relations: { guardian: true },
    });
    expect(result[0]?.channel).toBe(NotificationChannel.IN_APP);
    expect(result[0]?.recipientId).toBe('gu-1');
    expect(result[1]?.recipientId).toBe('gu-2');
  });
});
